import test from "node:test";
import assert from "node:assert/strict";
import { files } from "../src/server/files";
import { change } from "../src/admin/change";
import { youtube } from "../src/content/youtube";
test("video URLs, reorder, replace featured clip before deletion", async () => {
  assert.throws(() =>
    youtube("https://youtube.com.example.org/watch?v=EDUO0AhPJVY"),
  );
  const c = files.read(),
    v = c.media.videos[0],
    id = crypto.randomUUID();
  await change(c, "POST", "media", {
    value: {
      id,
      title: v.title,
      image: { ...v.image, id: crypto.randomUUID() },
      caption: v.caption,
      url: "https://youtu.be/" + v.youtube,
    },
  });
  await change(c, "PATCH", "media", {
    value: {
      videos: [id, v.id],
      photos: c.media.photos.map((x) => x.id),
      featuredVideoId: id,
    },
  });
  assert.equal(c.media.videos[0].id, id);
  await change(c, "DELETE", "media/" + v.id, { value: null });
  assert.equal(c.media.videos.length, 1);
});
