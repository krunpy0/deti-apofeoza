import { z } from "zod";
import { schema, images, fields, type Content } from "../src/content/model";
import { youtube } from "../src/content/youtube";
export function check(valid: unknown, status = 400): asserts valid {
  if (!valid) throw new Response(null, { status });
}
export async function webp(base64: string) {
  const b = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const v = new DataView(b.buffer);
  const tag = (i: number) => String.fromCharCode(...b.slice(i, i + 4));
  check(
    b.length >= 30 &&
      b.length <= 512000 &&
      tag(0) === "RIFF" &&
      tag(8) === "WEBP" &&
      v.getUint32(4, true) + 8 === b.length,
  );
  const size = v.getUint32(16, true);
  check(size + (size % 2) + 20 === b.length);
  let width, height;
  if (tag(12) === "VP8 ") {
    check(!(b[20] & 1) && b[23] === 157 && b[24] === 1 && b[25] === 42);
    width = v.getUint16(26, true) & 16383;
    height = v.getUint16(28, true) & 16383;
  } else {
    check(tag(12) === "VP8L" && b[20] === 47 && !(b[24] & 224));
    const n = v.getUint32(21, true);
    width = 1 + (n & 16383);
    height = 1 + ((n >>> 14) & 16383);
  }
  check(width && height && Math.max(width, height) <= 2000);
  const hash = Array.from(
    new Uint8Array(await crypto.subtle.digest("SHA-256", b)),
    (x) => x.toString(16).padStart(2, "0"),
  ).join("");
  return { hash, width, height };
}
const order = z.strictObject({
  videos: z.array(z.uuid()),
  photos: z.array(z.uuid()),
  featuredVideoId: z.uuid(),
});
export async function change(
  c: Content,
  method: string,
  path: string,
  input: unknown,
) {
  const { value, file } = z
    .strictObject({ value: z.unknown(), file: z.string().optional() })
    .parse(input);
  const before = images(c);
  const [section, key, extra] = path.split("/");
  check(!extra && ["pages", "events", "media"].includes(section));
  let upload;
  if (method === "PATCH" && !key && !file) {
    if (section === "pages")
      Object.assign(
        c.pages.texts,
        z.strictObject(fields).partial().parse(value),
      );
    else {
      check(section === "media");
      const data = order.parse(value);
      for (const k of ["videos", "photos"] as const) {
        const list = c.media[k];
        check(
          list.length === data[k].length &&
            list.every((x) => data[k].includes(x.id)),
        );
        list.sort((a, b) => data[k].indexOf(a.id) - data[k].indexOf(b.id));
      }
      c.media.featuredVideoId = data.featuredVideoId;
    }
  } else {
    check(section !== "pages");
    const lists =
      section === "events"
        ? [c.events.events]
        : [c.media.videos, c.media.photos];
    const list = lists.find((l) => l.some((x) => x.id === key));
    if (method === "DELETE") {
      check(list && !file && value === null);
      list.splice(
        list.findIndex((x) => x.id === key),
        1,
      );
    } else {
      check(value && typeof value === "object" && "id" in value);
      if ("url" in value) {
        check(
          section === "media" &&
            typeof value.url === "string" &&
            !("youtube" in value),
        );
        Object.assign(value, { youtube: youtube(value.url) });
        Reflect.deleteProperty(value, "url");
      } else check(!("youtube" in value));
      if (file) {
        const { hash, width, height } = await webp(file);
        const src =
          "/" +
          (section === "events" ? "posters" : "media") +
          "/" +
          hash +
          ".webp";
        const candidates =
          "images" in value
            ? value.images
            : "image" in value
              ? [value.image]
              : [];
        check(
          Array.isArray(candidates) &&
            candidates.filter((i) => i.src === "upload").length === 1,
        );
        Object.assign(
          candidates.find((i) => i.src === "upload"),
          { src, width, height },
        );
        upload = { path: "public" + src, content: file };
      }
      if (method === "POST" && !key) {
        const target: unknown[] =
          section === "events"
            ? c.events.events
            : "youtube" in value
              ? c.media.videos
              : c.media.photos;
        target.push(value);
      } else {
        check(method === "PUT" && list && key === value.id);
        (list as unknown[])[list.findIndex((x) => x.id === key)] = value;
      }
    }
  }
  const data = schema.parse(c);
  for (const i of images(data))
    check(
      "public" + i.src === upload?.path ||
        before.some(
          (x) =>
            x.src === i.src && x.width === i.width && x.height === i.height,
        ),
    );
  return { data, upload, section: section as keyof Content };
}
