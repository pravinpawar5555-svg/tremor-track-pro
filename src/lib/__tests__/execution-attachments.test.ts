import { it, expect } from "vitest";
import { attachmentPath, attachmentValid, attachmentFileError } from "../execution-attachments";
import { activityError, blankActivity } from "../execution-field";
it("keeps private storage references, rejects traversal and allows existing attachment links", () => {
  const privateLink = "cloud://execution-files/11111111-1111-4111-8111-111111111111/photo.jpg";
  expect(attachmentPath(privateLink)).toBe("11111111-1111-4111-8111-111111111111/photo.jpg");
  expect(attachmentValid("cloud://execution-files/../other.jpg")).toBe(false);
  expect(attachmentPath("cloud://execution-files/11111111-1111-4111-8111-111111111111/..")).toBeNull();
  expect(attachmentPath("cloud://execution-files/------------------------------------/photo.jpg")).toBeNull();
  expect(attachmentValid("https://example.com/notes.pdf")).toBe(true);
  expect(
    activityError({
      ...blankActivity("2026-12-25", "e1"),
      planned_work: "Install",
      attachments: privateLink,
    }),
  ).toBeNull();
});
it("limits uploads to supported photos/documents and 10 MB", () => {
  expect(attachmentFileError({ size: 1024, type: "image/jpeg" })).toBeNull();
  expect(attachmentFileError({ size: 11 * 1024 * 1024, type: "application/pdf" })).toBe(
    "Choose a file smaller than 10 MB.",
  );
  expect(attachmentFileError({ size: 100, type: "text/html" })).toContain("JPEG");
});
