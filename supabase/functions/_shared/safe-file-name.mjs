export function safeFileName(value) {
  if (typeof value !== "string") return "";
  const name = value
    .normalize("NFKC")
    .replace(/[\\/]/g, "_")
    .replace(/[\u0000-\u001f\u007f]/g, "_")
    .trim();
  return name.length > 0 && name.length <= 180 && name !== "." && name !== ".." ? name : "";
}
