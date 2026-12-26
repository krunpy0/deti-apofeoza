import test from "node:test";
import assert from "node:assert/strict";
import { files } from "../src/server/files";
import { change } from "../src/admin/change";
import { past } from "../src/content/model";
test("create, update and delete concert with explicit end", async () => {
  const c = files.read();
  const originalEvents = [...c.events.events];
  const value = {
    id: crypto.randomUUID(),
    title: "Вечер",
    start: "2026-12-26T19:00+05:00",
    end: "2026-12-27T01:00+05:00",
    zone: "Asia/Yekaterinburg",
    city: "Миасс",
    address: "Центр",
    venue: "Зал",
    short: "Тест",
    description: "Тест",
    images: [],
    links: [],
  };
  const path = "events/" + value.id;
  await change(c, "POST", "events", { value });
  assert(!past(value, new Date("2026-12-26T19:59Z")));
  assert(past(value, new Date("2026-12-26T20:00Z")));
  await change(c, "PUT", path, { value: { ...value, title: "Зима" } });
  assert.equal(c.events.events.at(-1)?.title, "Зима");
  await change(c, "DELETE", path, { value: null });
  assert.deepEqual(c.events.events, originalEvents);
  await assert.rejects(
    change(c, "POST", "events", {
      value: { ...value, start: "2026-02-30T19:00+05:00" },
    }),
  );
});

test("archive accepts a year or a matching date and a media video", async () => {
  const c = files.read();
  const value = {
    id: crypto.randomUUID(),
    title: "Фестиваль",
    year: 2025,
    city: "Миасс",
    videoId: c.media.videos[0].id,
    images: [],
  };
  await change(c, "POST", "events", { value });
  const path = "events/" + value.id;
  const dated = { ...value, date: "2025-05-01", description: "Выступление" };
  await change(c, "PUT", path, { value: dated });
  assert.deepEqual(c.events.events.at(-1), dated);
  await assert.rejects(
    change(c, "PUT", path, { value: { ...dated, year: 2024 } }),
  );
});

test("event image alt is optional", async () => {
  const c = files.read();
  const base = c.events.events.find((e) => e.images.length > 0)!;
  const img = base.images[0];
  const { data } = await change(c, "PUT", "events/" + base.id, {
    value: { ...base, images: [{ ...img, alt: "   " }, ...base.images.slice(1)] },
  });
  const updated = data.events.events.find((e) => e.id === base.id)!;
  assert.equal(updated.images[0].alt, "");
  await assert.rejects(
    change(c, "PUT", "events/" + base.id, {
      value: {
        ...base,
        images: [{ ...img, alt: "а".repeat(121) }, ...base.images.slice(1)],
      },
    }),
  );
  await assert.rejects(
    change(c, "PUT", "events/" + base.id, {
      value: {
        ...base,
        images: [{ ...img, alt: "строка 1\nстрока 2" }, ...base.images.slice(1)],
      },
    }),
  );
});
