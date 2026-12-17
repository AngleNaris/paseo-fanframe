import assert from "node:assert/strict";
import test from "node:test";
import { readFile, readdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";
import { crossImageFixture } from "./cross-image-fixture.mjs";

const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAFAAI/ScLttAAAAABJRU5ErkJggg==", "base64");

test("FanFrame sends native image attachments once, leaving only non-images in plugin cards", async t => {
  const f = await crossImageFixture(t);
  const image = await f.upload(png, "../shot.png");
  const image2 = await f.upload(png, "second.png");
  const file = await f.upload(Buffer.from("hello"), "memo.txt", "text/plain");
  const legacy = await f.upload(png, "older.png", "image/png", true);
  assert.deepEqual(await f.send(" 配图 ", [image, image2]), { ok: true });
  assert.deepEqual(await f.legacySend([legacy]), { ok: true });
  assert.equal(f.cards.length, 0);
  assert.deepEqual(await f.send("", [file, image]), { ok: true });
  assert.deepEqual(f.sent.map(m => m.text), ["配图", "[图片]", "[附件]"]);
  assert.deepEqual(f.sent.map(m => m.attachments.length), [2, 1, 2]);
  assert.equal(f.sent[0].attachments[0].fileName, "shot.png");
  const images = f.sent.flatMap(m => m.attachments).filter(a => a.role === "image");
  assert.equal(new Set(images.map(a => a.id)).size, 4);
  for (const a of images) {
    assert.equal(a.type, "uploaded_file");
    assert.equal(a.path, join(f.home, "uploads", a.id, "image.png"));
    assert.equal(a.size, png.length);
    assert.deepEqual(await readFile(a.path), png);
  }
  assert.ok(f.sent.every(m => !m.images));
  assert.deepEqual(f.cards.map(c => c.data.files.map(f => f.fileId)), [[file]]);
  assert.equal(f.sent[2].attachments[1].id, file);
  assert.equal((await f.send("", ["file_missing_12345678"])).ok, false);
  assert.equal(f.sent.length, 3);
});

test("missing image in a batch leaves no partial upload or phantom card", async t => {
  const f = await crossImageFixture(t);
  const first = await f.upload(png);
  const second = await f.upload(png);
  await unlink(join(f.home, "plugin-data", "paseo-fanframe", "shared-files", second, "shot.png"));
  assert.equal((await f.send("", [first, second])).ok, false);
  assert.deepEqual(await readdir(join(f.home, "uploads")), []);
  assert.deepEqual(f.sent, []);
  assert.deepEqual(f.cards, []);
});

test("older host stripping role keeps inline model input and the original preview", async t => {
  const f = await crossImageFixture(t, { UploadedFileAttachmentSchema: z.object({ id: z.string() }) });
  const id = await f.upload(png);
  assert.deepEqual(await f.send("", [id]), { ok: true });
  assert.deepEqual(f.sent, [{ text: "[图片]", images: [{ data: png.toString("base64"), mimeType: "image/png" }] }]);
  assert.equal(f.cards[0].data.files[0].fileId, id);
});
