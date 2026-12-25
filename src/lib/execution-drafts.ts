/** Device storage is untrusted and may contain an older or interrupted draft. */
export function parseRecordDraft<T>(candidate: unknown, example: T, checkIdentity = true): T | null {
  if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return null;
  if (!example || typeof example !== "object" || Array.isArray(example)) return null;
  const record = candidate as Record<string, unknown>;
  const template = example as Record<string, unknown>;
  if (checkIdentity && "id" in template && record["id"] !== template["id"]) return null;
  for (const [key, expected] of Object.entries(example)) {
    if (!(key in record)) return null;
    const actual = record[key];
    if (expected === null) {
      if (actual !== null && typeof actual !== "string") return null;
    } else if (Array.isArray(expected)) {
      if (!Array.isArray(actual)) return null;
    } else if (typeof actual !== typeof expected) return null;
  }
  return candidate as T;
}