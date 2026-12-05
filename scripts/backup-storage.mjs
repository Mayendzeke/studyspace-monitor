import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const base = String(process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "");
const output = path.resolve(process.env.STORAGE_BACKUP_DIR ?? "storage-backup");
if (!/^https:\/\//.test(base) || key.length < 20) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for a storage backup.");
}
const headers = { apikey: key, Authorization: "Bearer " + key };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(url, init = {}, attempt = 1) {
  const response = await fetch(url, { ...init, headers: { ...headers, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(120000) });
  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    await sleep(1000 * attempt);
    return request(url, init, attempt + 1);
  }
  if (!response.ok) throw new Error("Storage API returned HTTP " + response.status + ".");
  return response;
}
function safePath(bucket, objectPath) {
  const segments = [bucket, ...objectPath.split("/")];
  if (segments.some(segment => !segment || segment === "." || segment === ".." || segment.includes("\\") || segment.includes("\0"))) {
    throw new Error("Storage returned an unsafe object path.");
  }
  const destination = path.resolve(output, ...segments);
  if (!destination.startsWith(output + path.sep)) throw new Error("Storage object path escaped the backup directory.");
  return destination;
}
const bucketsResponse = await request(base + "/storage/v1/bucket");
const buckets = await bucketsResponse.json();
if (!Array.isArray(buckets)) throw new Error("Storage bucket inventory was not an array.");
await mkdir(output, { recursive: true });
const manifest = { project_ref: "tibcoottzstnqkfpwabk", created_at: new Date().toISOString(), buckets: [], object_count: 0 };
let queue = [];
async function downloadObject(bucket, objectPath, metadata) {
  const encodedPath = objectPath.split("/").map(encodeURIComponent).join("/");
  const response = await request(base + "/storage/v1/object/" + encodeURIComponent(bucket) + "/" + encodedPath);
  const destination = safePath(bucket, objectPath);
  await mkdir(path.dirname(destination), { recursive: true });
  const bytes = new Uint8Array(await response.arrayBuffer());
  await writeFile(destination, bytes);
  manifest.object_count++;
  manifest.buckets.find(item => item.name === bucket)?.objects.push({
    path: objectPath, bytes: bytes.byteLength, content_type: metadata?.mimetype ?? metadata?.contentType ?? null, metadata: metadata ?? null,
  });
}
async function walk(bucket, prefix = "") {
  let offset = 0;
  while (true) {
    const response = await request(base + "/storage/v1/object/list/" + encodeURIComponent(bucket), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 100, offset, sortBy: { column: "name", order: "asc" } }),
    });
    const items = await response.json();
    if (!Array.isArray(items)) throw new Error("Storage object listing was not an array.");
    for (const item of items) {
      const name = String(item.name ?? "");
      if (!name || name.includes("/") || name === "." || name === "..") continue;
      if (item.id == null && item.metadata == null) {
        await walk(bucket, prefix + name + "/");
      } else {
        const objectPath = prefix + name;
        queue.push(() => downloadObject(bucket, objectPath, item.metadata));
        if (queue.length >= 4) {
          const batch = queue;
          queue = [];
          await Promise.all(batch.map(task => task()));
        }
      }
    }
    offset += items.length;
    if (items.length < 100) break;
  }
}
for (const bucket of buckets) {
  const name = String(bucket.name ?? "");
  if (!name) continue;
  manifest.buckets.push({ name, public: bucket.public === true, file_size_limit: bucket.file_size_limit ?? null, allowed_mime_types: bucket.allowed_mime_types ?? null, objects: [] });
  await walk(name);
}
if (queue.length) await Promise.all(queue.map(task => task()));
await writeFile(path.join(output, "storage-manifest.json"), JSON.stringify(manifest, null, 2) + "\n");
console.log("Storage backup complete: " + manifest.buckets.length + " bucket(s), " + manifest.object_count + " object(s).");
