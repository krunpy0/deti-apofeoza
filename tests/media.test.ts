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
  const original = c.media.videos.map((video) => video.id);
  const featured = c.media.featuredVideoId;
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
      videos: [id, ...original],
      photos: c.media.photos.map((x) => x.id),
      featuredVideoId: id,
    },
  });
  assert.equal(c.media.videos[0].id, id);
  assert.equal(c.media.featuredVideoId, id);
  await change(c, "PATCH", "media", {
    value: {
      videos: [...original, id],
      photos: c.media.photos.map((x) => x.id),
      featuredVideoId: featured,
    },
  });
  await change(c, "DELETE", "media/" + id, { value: null });
  assert.deepEqual(c.media.videos.map((video) => video.id), original);
});
