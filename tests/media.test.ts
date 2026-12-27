import test from "node:test";
import assert from "node:assert/strict";
import { files } from "../src/server/files";
import { change } from "../src/admin/change";
import { youtube } from "../src/content/youtube";
import {
  videoSource,
  videoLink,
  videoPoster,
} from "../src/content/video-source";

test("publish automatic covers without uploading files", async () => {
  const c = files.read();
  const common = { title: "Видео", caption: "Концерт" };
  const videos = [
    { ...common, id: crypto.randomUUID(), youtube: "EDUO0AhPJVY" },
    { ...common, id: crypto.randomUUID(), vk: "https://vk.com/clip-123_456" },
  ];
  const result = await change(c, "PUT", "all", {
    value: { media: { ...c.media, videos: [...videos, ...c.media.videos] } },
  });
  const [yt, vk] = result.data.media.videos;
  assert.deepEqual(result.uploads, []);
  assert.equal(
    videoPoster(yt)?.src,
    "https://i.ytimg.com/vi/EDUO0AhPJVY/hqdefault.jpg",
  );
  assert.equal(videoPoster(vk), undefined);
  assert.ok("vk" in vk && vk.vk.endsWith("video_ext.php?oid=-123&id=456"));
  const image = c.media.photos[0].image;
  assert.equal(videoPoster({ ...yt, image }), image);
});

test("shared VK videos and clips survive editing and reopening", () => {
  for (const url of [
    "https://vk.com/feed?z=video-123_456%2Fwall-123_789",
    "https://m.vk.ru/group?z=clip-123_456%2Fabc",
    "https://vk.com/clip-123_456?c=1",
    "https://vkvideo.ru/video-123_456?list=abc&t=10s",
    "https://vk.com/video-123_777?z=video-123_456",
  ]) {
    const source = videoSource(url);
    assert.deepEqual(source, {
      vk: "https://vkvideo.ru/video_ext.php?oid=-123&id=456",
    });
    assert.deepEqual(videoSource(videoLink(source)), source);
  }
  assert.throws(() => videoSource("https://vk.com/feed?z=video-123_456xyz"));
  assert.throws(() => videoSource("https://example.org/?z=clip-123_456"));
});

test("shared YouTube videos, shorts and streams use the same player", () => {
  for (const path of ["shorts/", "live/", "embed/", "watch?v="]) {
    const suffix = path.includes("?") ? "&si=test" : "?si=test";
    assert.deepEqual(
      videoSource("https://www.youtube.com/" + path + "EDUO0AhPJVY" + suffix),
      {
        youtube: "EDUO0AhPJVY",
      },
    );
  }
});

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
      caption: v.caption,
      url: "https://youtu.be/EDUO0AhPJVY",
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
  assert.deepEqual(
    c.media.videos.map((video) => video.id),
    original,
  );
});

test("VK video links work in media edits and keep the embed hash", async () => {
  const content = files.read();
  const original = content.media.videos[0];
  const { id, title, caption, image } = original;
  await change(content, "PUT", "media/" + id, {
    value: {
      id,
      title,
      caption,
      image,
      url: "https://vkvideo.ru/video-123_456",
    },
  });
  assert.deepEqual(content.media.videos[0], {
    id,
    title,
    caption,
    image,
    vk: "https://vkvideo.ru/video_ext.php?oid=-123&id=456",
  });
  await change(content, "PUT", "media/" + id, {
    value: {
      id,
      title,
      caption,
      image,
      url: "https://vk.com/video_ext.php?oid=-123&id=456&hash=abc123&hd=2",
    },
  });
  assert.deepEqual(content.media.videos[0], {
    id,
    title,
    caption,
    image,
    vk: "https://vkvideo.ru/video_ext.php?oid=-123&id=456&hash=abc123",
  });
  await assert.rejects(
    change(content, "PUT", "media/" + id, {
      value: {
        id,
        title,
        caption,
        image,
        url: "https://vkvideo.ru.example.org/video-123_456",
      },
    }),
  );
});
