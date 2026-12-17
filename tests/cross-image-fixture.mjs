import { build, stop } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { z } from "zod";

const root = fileURLToPath(new URL("../", import.meta.url));
const require = createRequire(import.meta.url);

function packet(header, bytes) {
  const json = Buffer.from(JSON.stringify(header));
  const size = Buffer.alloc(4);
  size.writeUInt32BE(json.length);
  return Buffer.concat([size, json, bytes]);
}

// Exercise the store's CommonJS wrapper with either generation of the host protocol.
export async function crossImageFixture(t, protocol = {
  UploadedFileAttachmentSchema: z.object({ role: z.literal("image").optional() }),
}) {
  const home = await mkdtemp(join(tmpdir(), "fanframe-send-"));
  const old = process.env.PASEO_HOME;
  process.env.PASEO_HOME = home;
  const cleanup = [];
  t.after(async () => {
    if (old === undefined) delete process.env.PASEO_HOME;
    else process.env.PASEO_HOME = old;
    cleanup.forEach(fn => fn());
    await rm(home, { recursive: true, force: true });
  });
  const handlers = new Map(), sent = [], cards = [];
  const server = { handle(def, fn) { handlers.set(def.name, input => fn(def.input.parse(input), context)); } };
  const context = { paseo: { agents: { ref: () => ({
    send: async (text, options) => { sent.push({ text, ...options }); },
    timeline: { append: async card => { cards.push(card); } },
  }) } } };
  let result;
  try {
    result = await build({
      stdin: { contents: 'export * from "./server/cross-file"; export * from "./server/cross-image";', resolveDir: root },
      platform: "node", format: "cjs", bundle: true, write: false, external: ["@getpaseo/plugin", "zod"],
    });
  } finally { await stop(); }
  const mod = { exports: {} };
  new Function("module", "require", result.outputFiles[0].text)(mod,
    id => id === "@getpaseo/protocol/messages" ? protocol : require(id));
  cleanup.push(mod.exports.registerCrossFileHandlers(server), mod.exports.registerCrossImageHandlers(server));
  const call = (name, input) => handlers.get("fanframe." + name)(input);
  const agentId = "bot-1";
  async function upload(bytes, name = "shot.png", mimeType = "image/png", legacy = false) {
    const meta = { agentId, name, mimeType, width: 1600, height: 1092 };
    if (legacy) return (await call("cross_image.put", packet(meta, bytes))).imageId;
    const { uploadId } = await call("cross_file.begin", { ...meta, size: bytes.length, totalChunks: 1 });
    await call("cross_file.chunk", packet({ uploadId, chunkIndex: 0 }, bytes));
    return (await call("cross_file.finish", { uploadId })).fileId;
  }
  return { sent, cards, home, upload, send: (text, fileIds) => call("cross_file.send", { agentId, text, fileIds }),
    legacySend: imageIds => call("cross_image.send", { agentId, text: "", imageIds }) };
}
