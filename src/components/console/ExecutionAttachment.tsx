import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import {
  attachmentFileError,
  attachmentPath,
  EXECUTION_FILE_PREFIX,
} from "@/lib/execution-attachments";
import { toast } from "sonner";
import { Button } from "./ui";

async function compressPhoto(file: File): Promise<Blob> {
  if (file.type === "application/pdf") return file;
  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.8),
    );
    return result || file;
  } finally {
    image.close();
  }
}
export function ExecutionAttachment({
  value,
  engineer,
  onChange,
  onBusy,
  disabled = false,
}: {
  value: string;
  engineer: string;
  onChange: (v: string) => void;
  onBusy?: (v: boolean) => void;
  disabled?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function upload(file: File) {
    const invalid = attachmentFileError(file);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    onBusy?.(true);
    setError("");
    try {
      const body = await compressPhoto(file);
      const extension =
        body.type === "application/pdf"
          ? "pdf"
          : body.type === "image/jpeg"
            ? "jpg"
            : body.type === "image/png"
              ? "png"
              : "webp";
      const path = `${engineer}/${crypto.randomUUID()}.${extension}`;
      const result = await supabase.storage
        .from("execution-files")
        .upload(path, body, { contentType: body.type, upsert: false });
      if (result.error) throw result.error;
      onChange(EXECUTION_FILE_PREFIX + result.data.path);
      toast.success("Private file uploaded — save your work to link it.");
    } catch {
      setError("Upload failed. Your work remains unsaved; choose the file again when connected.");
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }
  return (
    <div className="grid gap-2 rounded-xl border border-line bg-panel p-3">
      <p className="text-xs text-mute">
        Private photo or PDF, up to 10 MB. Photos are resized for faster upload. Authorized managers
        and the owning engineer can open files.
      </p>
      {!disabled ? (
        <input
          aria-label="Upload Execution photo or document"
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          disabled={busy || !engineer}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void upload(file);
            e.target.value = "";
          }}
        />
      ) : null}
      {busy ? <p role="status">Uploading private attachment…</p> : null}
      {error ? (
        <p role="alert" className="text-sm text-sev-high">
          {error}
        </p>
      ) : null}
      {value ? (
        <Button
          onClick={async () => {
            const path = attachmentPath(value);
            if (!path) {
              if (/^https?:\/\//i.test(value)) window.open(value, "_blank", "noopener,noreferrer");
              return;
            }
            const w = window.open("", "_blank");
            if (w) w.opener = null;
            try {
              const result = await supabase.storage
                .from("execution-files")
                .createSignedUrl(path, 60);
              if (result.error) throw result.error;
              if (w) w.location.href = result.data.signedUrl;
              else window.location.assign(result.data.signedUrl);
            } catch {
              w?.close();
              toast.error("Attachment could not be opened. Check your access and connection.");
            }
          }}
        >
          Open attachment
        </Button>
      ) : null}
    </div>
  );
}
