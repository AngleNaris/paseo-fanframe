// The store bundle runs with the host's require. The development SDK also
// supports older daemons whose uploaded_file schema silently strips role.
declare function require(id: string): {
  UploadedFileAttachmentSchema: { safeParse(input: unknown): { data?: { role?: string } } };
};

export function supportsNativeImages(): boolean {
  try {
    const protocol = "@getpaseo/protocol/messages";
    const { UploadedFileAttachmentSchema } = require(protocol);
    return UploadedFileAttachmentSchema.safeParse({
      type: "uploaded_file", role: "image", id: "probe", fileName: "image.png",
      mimeType: "image/png", size: 1, path: "image.png",
    }).data?.role === "image";
  } catch {
    return false;
  }
}

interface UploadFs {
  mkdir(path: string, options: { recursive?: boolean; mode: number }): Promise<void>;
  writeFile(path: string, data: Uint8Array, options: { mode: number; flag: string }): Promise<void>;
  unlink(path: string): Promise<void>;
  rmdir(path: string): Promise<void>;
}

// Paseo reads role=image only from its uploads root. Use a fresh upload for
// each send so pruning FanFrame's short-lived cache cannot break history.
export interface NativeImageSource {
  read: () => Promise<Uint8Array>;
  mimeType: string;
  name: string;
}

export async function stageNativeImages(images: NativeImageSource[]) {
  const [fs, path, os, proc, crypto] = await Promise.all([
    import("node:fs/promises" as string) as Promise<UploadFs>,
    import("node:path" as string) as Promise<{ join(...parts: string[]): string }>,
    import("node:os" as string) as Promise<{ homedir(): string }>,
    import("node:process" as string) as Promise<{ env: Record<string, string | undefined> }>,
    import("node:crypto" as string) as Promise<{ randomUUID(): string }>,
  ]);
  const home = proc.env.PASEO_HOME?.trim() || path.join(os.homedir(), ".paseo");
  const root = path.join(home, "uploads");
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  const staged: { dir: string; file: string }[] = [];
  const attachments = [];
  try {
    for (const { read, mimeType, name } of images) {
      const bytes = await read();
      const id = "upload_" + crypto.randomUUID();
      const dir = path.join(root, id);
      const ext = mimeType.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "bin";
      const file = path.join(dir, "image." + ext);
      await fs.mkdir(dir, { mode: 0o700 });
      staged.push({ dir, file });
      await fs.writeFile(file, bytes, { mode: 0o600, flag: "wx" });
      attachments.push({
        type: "uploaded_file" as const, role: "image" as const, id,
        fileName: name.split(/[\\/]/).pop() || "image." + ext, mimeType, size: bytes.byteLength, path: file,
      });
    }
    return attachments;
  } catch (error) {
    for (const { file, dir } of staged) {
      await fs.unlink(file).catch(() => undefined);
      await fs.rmdir(dir).catch(() => undefined);
    }
    throw error;
  }
}
