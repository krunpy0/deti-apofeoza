import test from "node:test";
import assert from "node:assert/strict";
import { github, repository } from "../src/admin/git";
import { files } from "../src/server/files";
import { change } from "../src/admin/change";
import sharp from "sharp";
test("GitHub failure, failed build, superseded revision", async (t) => {
  const sha = "a".repeat(40);
  const git = github("test");
  const mock = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 503 }),
  );
  await assert.rejects(git.read(), { status: 502 });
  mock.mock.mockImplementation(async (url: unknown) =>
    Response.json(
      String(url).endsWith("/main")
        ? { sha }
        : { workflow_runs: [{ status: "completed", conclusion: "failure" }] },
    ),
  );
  assert.equal(await git.get(sha), "Ошибка публикации");
  assert.equal(await git.get("b".repeat(40)), "Заменено новой версией");
});
test("write tree with a single parent, reconcile lost response, restore earlier text", async (t) => {
  let sha = "base";
  const docs = files.read();
  const prior = docs.pages.texts["footer.city"];
  let staged = docs.pages;
  let count = 0;
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    const body = JSON.parse(String(init.body || "{}"));
    const path = url.split(repository + "/")[1];
    if (path === "commits/main")
      return Response.json({ sha, commit: { tree: { sha: "tree" } } });
    if (path.startsWith("contents/")) {
      const key = path.split("/")[2].split(".")[0] as keyof typeof docs;
      assert(path.endsWith("?ref=" + sha));
      return Response.json({
        content: Buffer.from(JSON.stringify(docs[key])).toString("base64"),
      });
    }
    if (path === "git/trees") {
      assert.equal(body.base_tree, "tree");
      assert.equal(body.tree[0].path, "content/pages.json");
      staged = JSON.parse(body.tree[0].content);
      return Response.json({ sha: "newtree" });
    }
    if (path === "git/commits") {
      assert.deepEqual(body.parents, [sha]);
      assert.equal(body.tree, "newtree");
      return Response.json({ sha: "new" + ++count });
    }
    assert.equal(path, "git/refs/heads/main");
    assert.equal(body.force, false);
    sha = body.sha;
    docs.pages = staged;
    throw Error("Lost connection");
  });
  for (const city of ["Тест", prior]) {
    const result = await github("").save('"' + sha + '"', "PATCH", "pages", {
      value: { "footer.city": city },
    });
    assert.equal(result.sha, sha);
    assert.equal(docs.pages.texts["footer.city"], city);
  }
  assert.equal(count, 2);
});
test("replace photo with a content-addressed file and server dimensions", async () => {
  const c = files.read();
  const photo = c.media.photos[0];
  const file = (
    await sharp("public/images/keys.jpg").resize(80).webp().toBuffer()
  ).toString("base64");
  const r = await change(c, "PUT", "media/" + photo.id, {
    value: { ...photo, image: { ...photo.image, src: "upload" } },
    file,
  });
  assert.match(r.upload!.path, /^public\/media\/[a-f0-9]{64}\.webp$/);
  assert.equal(r.data.media.photos[0].image.width, 80);
});
