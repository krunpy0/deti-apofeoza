import test from "node:test";
import assert from "node:assert/strict";
import { files } from "../src/server/files";
import { schema, past } from "../src/content/model";
test("content and local midnight", () => {
  const c = files.read();
  c.media.photos[0].id = c.media.featuredVideoId;
  assert.equal(schema.safeParse(c).success, false);
  const e = {
    id: crypto.randomUUID(),
    title: "Тест",
    images: [],
    zone: "Asia/Yekaterinburg",
    start: "2026-12-26T21:00+05:00",
    city: "Миасс",
    venue: "Зал",
    address: "Центр",
    short: "Тест",
    description: "Тест",
    links: [],
  };
  assert(!past(e, new Date("2026-12-26T18:59Z")));
  assert(past(e, new Date("2026-12-26T19:00Z")));
});
