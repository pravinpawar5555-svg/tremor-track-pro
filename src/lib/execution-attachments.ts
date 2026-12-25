export const EXECUTION_FILE_PREFIX = "cloud://execution-files/";
export function attachmentPath(value: string) {
  if (!value.startsWith(EXECUTION_FILE_PREFIX)) return null;
  const path = value.slice(EXECUTION_FILE_PREFIX.length);
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(path)
    ? path
    : null;
}
export function attachmentValid(value: string) {
  return !value || /^https?:\/\//i.test(value) || !!attachmentPath(value);
}
export function attachmentFileError(file: { size: number; type: string }) {
  if (!["image/jpeg", "image/png", "image/webp", "application/pdf"].includes(file.type))
    return "Choose a JPEG, PNG, WebP photo or PDF document.";
  if (file.size > 10 * 1024 * 1024) return "Choose a file smaller than 10 MB.";
  return null;
}
