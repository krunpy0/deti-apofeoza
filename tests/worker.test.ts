import test from "node:test";
import assert from "node:assert/strict";
import worker, { route } from "../worker";
import { change, webp } from "../worker/change";
import { github } from "../worker/git";
import { files } from "../src/server/files";
import sharp from "sharp";
const env = {
  ISSUER: "",
  AUD: "",
  EMAILS: "",
  GITHUB_TOKEN: "",
  WRITES: { limit: async () => ({ success: true }) },
};
test("reject unauthenticated and cross-origin writes", async () => {
  const req = new Request("https://site/api/v1/pages", { method: "PATCH" });
  const res = await worker.fetch(req, env);
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("cache-control"), "no-store");
  await assert.rejects(route(req, env, { email: "", sub: "abc" }), {
    status: 403,
  });
});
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
test("parse simple webp, reject trailing bytes", async () => {
  const bytes = await sharp("public/images/keys.jpg")
    .resize(100)
    .webp()
    .toBuffer();
  assert.equal((await webp(bytes.toString("base64"))).width, 100);
  await assert.rejects(webp(Buffer.concat([bytes, bytes]).toString("base64")));
});
import { generateKeyPair, exportJWK, SignJWT } from "jose";
test("Access signature, allowlist, expiration and audience", async (t) => {
  const config = {
    ...env,
    ISSUER: "https://team.example.org",
    AUD: "cms",
    EMAILS: "editor@example.org",
  };
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const key = await exportJWK(publicKey);
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ keys: [{ ...key, kid: "test", alg: "RS256" }] }),
  );
  async function session(email: string, aud = "cms", seconds = 300) {
    const jwt = await new SignJWT({ email })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(config.ISSUER)
      .setAudience(aud)
      .setSubject("user")
      .setExpirationTime(Math.floor(Date.now() / 1000) + seconds)
      .sign(privateKey);
    return (
      await worker.fetch(
        new Request("https://site/api/v1/session", {
          headers: { "Cf-Access-Jwt-Assertion": jwt },
        }),
        config,
      )
    ).status;
  }
  assert.equal(await session(config.EMAILS), 200);
  assert.equal(await session("other@example.org"), 403);
  assert.equal(await session(config.EMAILS, "other"), 401);
  assert.equal(await session(config.EMAILS, "cms", -10), 401);
});
