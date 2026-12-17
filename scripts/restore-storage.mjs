import { readFile } from "node:fs/promises";
import path from "node:path";

const expectedProjectRef = "ndzdyjlufxlnkdktgntr";
const base = String(process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY ?? "");
const root = path.resolve(process.env.STORAGE_RESTORE_DIR ?? "storage-restore/storage");

let url;
try {
  url = new URL(base);
} catch {
  throw new Error("SUPABASE_URL must be the HTTPS URL of the isolated restore-test project.");
}
if (url.protocol !== "https:" || url.hostname !== expectedProjectRef + ".supabase.co") {
  throw new Error("Refusing Storage restore: SUPABASE_URL must be the isolated Study Space Restore Test project.");
}
if (key.length < 20) {
  throw new Error("SUPABASE_SERVICE_ROLE_KEY is required. Use only the restore-test project's server-side key.");
}

const headers = { apikey: key, Authorization: "Bearer " + key };
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function request(url, init = {}, attempt = 1) {
  const response = await fetch(url, {
    ...init,
    headers: { ...headers, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(120000),
  });
  if ((response.status === 429 || response.status >= 500) && attempt < 4) {
    await sleep(1000 * attempt);
    return request(url, init, attempt + 1);
  }
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 400);
    throw new Error("Storage API returned HTTP " + response.status + ": " + detail);
  }
  if (response.status === 204) return null;
  const type = response.headers.get("content-type") ?? "";
  return type.includes("application/json") ? response.json() : response;
}

function safeObjectPath(bucket, objectPath) {
  if (typeof objectPath !== "string" || !objectPath) throw new Error("Manifest contains an empty object path.");
  const segments = objectPath.split("/");
  if (segments.some(segment => !segment || segment === "." || segment === ".." || segment.includes("\\") || segment.includes("\0"))) {
    throw new Error("Manifest contains an unsafe object path.");
  }
  const destination = path.resolve(root, bucket, ...segments);
  if (!destination.startsWith(root + path.sep)) throw new Error("Object path escaped the restore directory.");
  return destination;
}

function sameArray(a, b) {
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

async function ensureBuckets(manifest) {
  const existing = await request(base + "/storage/v1/bucket");
  if (!Array.isArray(existing)) throw new Error("Target bucket inventory was not an array.");
  const byName = new Map(existing.map(bucket => [bucket.name, bucket]));

  for (const bucket of manifest.buckets) {
    const current = byName.get(bucket.name);
    if (!current) {
      const body = { id: bucket.name, name: bucket.name, public: bucket.public === true };
      if (bucket.file_size_limit != null) body.file_size_limit = bucket.file_size_limit;
      if (Array.isArray(bucket.allowed_mime_types)) body.allowed_mime_types = bucket.allowed_mime_types;
      await request(base + "/storage/v1/bucket", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      console.log("Created bucket: " + bucket.name);
      continue;
    }

    if (
      current.public !== (bucket.public === true) ||
      String(current.file_size_limit ?? "") !== String(bucket.file_size_limit ?? "") ||
      !sameArray(current.allowed_mime_types, bucket.allowed_mime_types)
    ) {
      throw new Error("Existing target bucket settings differ from the backup: " + bucket.name + ". Stop and inspect before continuing.");
    }
  }
}

async function uploadObject(bucket, item) {
  const source = safeObjectPath(bucket.name, item.path);
  const bytes = await readFile(source);
  if (item.bytes != null && bytes.byteLength !== item.bytes) {
    throw new Error("Local object size does not match the manifest: " + bucket.name + "/" + item.path);
  }
  const objectUrl = base + "/storage/v1/object/" +
    encodeURIComponent(bucket.name) + "/" +
    item.path.split("/").map(encodeURIComponent).join("/");
  await request(objectUrl, {
    method: "POST",
    headers: {
      "Content-Type": item.content_type ?? item.metadata?.mimetype ?? "application/octet-stream",
      "Cache-Control": String(item.metadata?.cacheControl ?? "3600"),
      "x-upsert": "true",
    },
    body: bytes,
  });
}

async function countObjects(bucket, prefix = "") {
  let count = 0;
  let offset = 0;
  while (true) {
    const items = await request(base + "/storage/v1/object/list/" + encodeURIComponent(bucket), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: "name", order: "asc" } }),
    });
    if (!Array.isArray(items)) throw new Error("Storage listing was not an array for bucket " + bucket + ".");
    for (const item of items) {
      const name = String(item.name ?? "");
      if (!name) continue;
      if (item.id == null && item.metadata == null) {
        count += await countObjects(bucket, prefix + name + "/");
      } else {
        count++;
      }
    }
    offset += items.length;
    if (items.length < 1000) break;
  }
  return count;
}

const manifestPath = path.join(root, "storage-manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
if (!Array.isArray(manifest.buckets)) throw new Error("Storage manifest has no bucket inventory.");
const expectedObjects = manifest.buckets.reduce((sum, bucket) => sum + (bucket.objects?.length ?? 0), 0);
if (Number(manifest.object_count) !== expectedObjects) {
  throw new Error("Storage manifest object_count does not match its per-bucket object lists.");
}

await ensureBuckets(manifest);

let uploaded = 0;
for (const bucket of manifest.buckets) {
  const objects = bucket.objects ?? [];
  for (let start = 0; start < objects.length; start += 4) {
    const batch = objects.slice(start, start + 4);
    await Promise.all(batch.map(item => uploadObject(bucket, item)));
    uploaded += batch.length;
  }
  console.log("Uploaded " + objects.length + " object(s) to " + bucket.name + ".");
}

let verified = 0;
for (const bucket of manifest.buckets) {
  const actual = await countObjects(bucket.name);
  const expected = bucket.objects?.length ?? 0;
  if (actual !== expected) {
    throw new Error("Storage verification failed for " + bucket.name + ": expected " + expected + ", found " + actual + ".");
  }
  verified += actual;
}

if (uploaded !== expectedObjects || verified !== expectedObjects) {
  throw new Error("Storage restore totals do not match the backup manifest.");
}
console.log("Storage restore verified: " + manifest.buckets.length + " bucket(s), " + verified + " object(s).");
