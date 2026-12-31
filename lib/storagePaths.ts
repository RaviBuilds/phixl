// lib/storagePaths.ts
// ----------------------------------------------------------------------------
// Ownership checks for storage object paths. A path coming from the browser is
// untrusted: it must live inside the caller's own folder and must not try to
// climb out of it.
// ----------------------------------------------------------------------------

/** True when `path` is `<userId>/<single file name>` with no traversal. */
export function isOwnedPath(path: unknown, userId: string): path is string {
  if (typeof path !== "string" || path.length > 300) return false;
  if (!path.startsWith(`${userId}/`)) return false;

  const rest = path.slice(userId.length + 1);
  if (!rest || rest.includes("/") || rest.includes("\\")) return false;
  if (rest === "." || rest === ".." || rest.includes("..")) return false;
  return /^[A-Za-z0-9._-]+$/.test(rest);
}

/** Extensions we accept for uploaded originals. */
export function hasImageExtension(path: string): boolean {
  return /\.(jpe?g|png|webp)$/i.test(path);
}
