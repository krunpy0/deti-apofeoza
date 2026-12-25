import test from "node:test";
import assert from "node:assert/strict";
import { change, webp } from "../src/admin/change";
import { github } from "../src/admin/git";
import { files } from "../src/server/files";
import sharp from "sharp";
test("reject stale version before writing", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json({ sha: "new" }));
  await assert.rejects(github("").save('"old"', "PATCH", "pages", {}), {
    status: 409,
  });
});
test("reject unknown fields and deletion of featured clip", async () => {
  const c = files.read();
  await assert.rejects(change(c, "PATCH", "pages", { value: { html: "x" } }));
  await assert.rejects(
    change(c, "DELETE", "media/" + c.media.featuredVideoId, { value: null }),
  );
});
test("parse simple and extended webp, reject trailing bytes", async () => {
  const bytes = await sharp("public/images/keys.jpg")
    .resize(100)
    .webp()
    .toBuffer();
  assert.equal((await webp(bytes.toString("base64"))).width, 100);
  await assert.rejects(webp(Buffer.concat([bytes, bytes]).toString("base64")));
  const extended = await sharp("public/images/keys.jpg")
    .resize(100)
    .withIccProfile("srgb")
    .webp()
    .toBuffer();
  assert.equal(extended.subarray(12, 16).toString(), "VP8X");
  assert.equal((await webp(extended.toString("base64"))).width, 100);
  await assert.rejects(
    webp(Buffer.concat([extended, Buffer.from([0])]).toString("base64")),
  );
});
