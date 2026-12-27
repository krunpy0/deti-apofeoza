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
      assert.equal(body.author, undefined);
      assert.equal(body.committer, undefined);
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
test("publish multiple media changes and uploads in one PUT", async () => {
  const c = files.read();
  const imgA = (
    await sharp("public/images/keys.jpg").resize(80).webp().toBuffer()
  ).toString("base64");
  const imgB = (
    await sharp("public/images/max.jpg").resize(90).webp().toBuffer()
  ).toString("base64");
  const id1 = crypto.randomUUID();
  const id2 = crypto.randomUUID();
  const pic1 = crypto.randomUUID();
  const pic2 = crypto.randomUUID();
  const originalPhotos = structuredClone(c.media.photos);
  const next = {
    ...c.media,
    photos: [
      ...c.media.photos,
      {
        id: id1,
        caption: "Портрет 1",
        image: { id: pic1, src: "upload", width: 1, height: 1, alt: "Фото 1" },
      },
      {
        id: id2,
        caption: "Портрет 2",
        image: { id: pic2, src: "upload", width: 1, height: 1, alt: "Фото 2" },
      },
    ],
  };
  const r = await change(c, "PUT", "media", {
    value: next,
    files: { [pic1]: imgA, [pic2]: imgB },
  });
  assert.equal(r.uploads.length, 2);
  const photos = r.data.media.photos;
  assert.deepEqual(photos.slice(0, originalPhotos.length), originalPhotos);
  assert.deepEqual(
    photos
      .slice(originalPhotos.length)
      .map(({ id, image }) => [id, image.width]),
    [
      [id1, 80],
      [id2, 90],
    ],
  );
});
test("publish pages, events and media together in one PUT all", async () => {
  const c = files.read();
  const img = (
    await sharp("public/images/keys.jpg").resize(60).webp().toBuffer()
  ).toString("base64");
  const picId = crypto.randomUUID();
  const r = await change(c, "PUT", "all", {
    value: {
      pages: { "footer.city": "Челябинск" },
      events: c.events,
      media: {
        ...c.media,
        photos: [
          ...c.media.photos,
          {
            id: crypto.randomUUID(),
            caption: "Новое фото",
            image: {
              id: picId,
              src: "upload",
              width: 1,
              height: 1,
              alt: "Фото",
            },
          },
        ],
      },
    },
    files: { [picId]: img },
  });
  assert.deepEqual(r.sections.sort(), ["events", "media", "pages"]);
  assert.equal(r.uploads.length, 1);
  assert.equal(r.data.pages.texts["footer.city"], "Челябинск");
  assert.equal(r.data.media.photos.at(-1)?.image.width, 60);
});

test("Pages waits for the public revision after deployment", async (t) => {
  const sha = "a".repeat(40);
  const git = github("test");
  const runs: object[] = [];
  let jobs: object[] = [];
  let revision = "old";
  t.mock.method(globalThis, "fetch", async (url: string, init: RequestInit) => {
    if (url.endsWith("/main")) return Response.json({ sha });
    if (url.includes("/runs?")) return Response.json({ workflow_runs: runs });
    if (url.endsWith("/jobs")) return Response.json({ jobs });
    assert.ok(url.includes("/revision.txt?"));
    assert.equal(init.headers, undefined);
    return new Response(revision);
  });
  assert.match(await git.get(sha), /ждём запуска/);
  runs.push({ id: 1, status: "queued" });
  assert.match(await git.get(sha), /очереди/);
  runs[0] = { id: 1, status: "in_progress" };
  jobs = [
    { name: "build", steps: [{ name: "Run npm test", status: "in_progress" }] },
  ];
  assert.equal(await git.get(sha), "Запускаем проверки");
  jobs.push({ name: "deploy", status: "in_progress" });
  assert.equal(await git.get(sha), "Публикуем на GitHub Pages");
  runs[0] = { status: "completed", conclusion: "success" };
  assert.match(await git.get(sha), /проверяем версию/);
  revision = sha + "\n";
  assert.equal(await git.get(sha), "Изменения опубликованы на сайте");
});
