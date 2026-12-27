import { z } from "zod";
import { schema, images, fields, type Content } from "../content/model";
import { videoSource } from "../content/video-source";
export function check(valid: unknown, status = 400): asserts valid {
  if (!valid) throw new Response(null, { status });
}
function vp8(b: Uint8Array, v: DataView, offset: number, size: number) {
  check(
    size >= 10 &&
      !(b[offset] & 1) &&
      b[offset + 3] === 157 &&
      b[offset + 4] === 1 &&
      b[offset + 5] === 42,
  );
  return {
    width: v.getUint16(offset + 6, true) & 16383,
    height: v.getUint16(offset + 8, true) & 16383,
  };
}
function vp8l(b: Uint8Array, v: DataView, offset: number, size: number) {
  check(size >= 5 && b[offset] === 47 && !(b[offset + 4] & 224));
  const n = v.getUint32(offset + 1, true);
  return {
    width: 1 + (n & 16383),
    height: 1 + ((n >>> 14) & 16383),
  };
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
  const first = tag(12);
  const size = v.getUint32(16, true);
  let width: number, height: number;
  if (first === "VP8 " || first === "VP8L") {
    check(size + (size % 2) + 20 === b.length);
    ({ width, height } =
      first === "VP8 " ? vp8(b, v, 20, size) : vp8l(b, v, 20, size));
  } else {
    check(
      first === "VP8X" &&
        size === 10 &&
        !(b[20] & 0xc3) &&
        !b[21] &&
        !b[22] &&
        !b[23],
    );
    width = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
    height = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
    let offset = 30;
    let frames = 0;
    while (offset < b.length) {
      check(offset + 8 <= b.length);
      const chunk = tag(offset);
      const chunkSize = v.getUint32(offset + 4, true);
      const dataOffset = offset + 8;
      const next = dataOffset + chunkSize + (chunkSize % 2);
      check(next <= b.length);
      if (chunk === "VP8 " || chunk === "VP8L") {
        const dim =
          chunk === "VP8 "
            ? vp8(b, v, dataOffset, chunkSize)
            : vp8l(b, v, dataOffset, chunkSize);
        check(dim.width === width && dim.height === height);
        frames++;
      } else {
        check(["ICCP", "ALPH", "EXIF", "XMP "].includes(chunk));
      }
      offset = next;
    }
    check(offset === b.length && frames === 1);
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
  const { value, file, files } = z
    .strictObject({
      value: z.unknown(),
      file: z.string().optional(),
      files: z.record(z.uuid(), z.string()).optional(),
    })
    .parse(input);
  const before = images(c);
  const [section, key, extra] = path.split("/");
  check(!extra && ["pages", "events", "media", "all"].includes(section));
  const uploads: { path: string; content: string }[] = [];
  const sections: (keyof Content)[] = [];
  if (method === "PATCH" && !key && !file && !files) {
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
    sections.push(section as keyof Content);
  } else if (method === "PUT" && !key && !file) {
    check(section === "events" || section === "media" || section === "all");
    const cloned = structuredClone(value) as Record<string, unknown>;
    const targets: ("events" | "media")[] =
      section === "all" ? ["events", "media"] : [section];
    const used = new Set<string>();
    const seen = new Set<string>();
    for (const target of targets) {
      const part = section === "all" ? cloned?.[target] : cloned;
      if (part === undefined && section === "all") continue;
      const list: unknown[] =
        target === "events"
          ? part &&
            typeof part === "object" &&
            "events" in part &&
            Array.isArray(part.events)
            ? part.events.flatMap((e) =>
                e &&
                typeof e === "object" &&
                "images" in e &&
                Array.isArray(e.images)
                  ? e.images
                  : [],
              )
            : []
          : part &&
              typeof part === "object" &&
              "videos" in part &&
              "photos" in part &&
              Array.isArray(part.videos) &&
              Array.isArray(part.photos)
            ? [...part.videos, ...part.photos].map((x) =>
                x && typeof x === "object" && "image" in x ? x.image : null,
              )
            : [];
      for (const img of list) {
        if (
          img &&
          typeof img === "object" &&
          "src" in img &&
          img.src === "upload" &&
          "id" in img &&
          typeof img.id === "string"
        ) {
          const content = files?.[img.id];
          check(content);
          used.add(img.id);
          const { hash, width, height } = await webp(content);
          const src =
            "/" +
            (target === "events" ? "posters" : "media") +
            "/" +
            hash +
            ".webp";
          Object.assign(img, { src, width, height });
          const uploadPath = "public" + src;
          if (!seen.has(uploadPath)) {
            seen.add(uploadPath);
            uploads.push({ path: uploadPath, content });
          }
        }
      }
      if (target === "events") c.events = part as Content["events"];
      else c.media = part as Content["media"];
      sections.push(target);
    }
    if (section === "all" && cloned?.pages !== undefined) {
      Object.assign(
        c.pages.texts,
        z.strictObject(fields).partial().parse(cloned.pages),
      );
      sections.push("pages");
    }
    check(sections.length > 0);
    if (files) check(Object.keys(files).every((id) => used.has(id)));
  } else {
    check(section !== "pages" && section !== "all" && !files);
    sections.push(section as keyof Content);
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
            !("youtube" in value) &&
            !("vk" in value),
        );
        Object.assign(value, videoSource(value.url));
        Reflect.deleteProperty(value, "url");
      } else check(!("youtube" in value) && !("vk" in value));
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
        uploads.push({ path: "public" + src, content: file });
      }
      if (method === "POST" && !key) {
        const target: unknown[] =
          section === "events"
            ? c.events.events
            : "youtube" in value || "vk" in value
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
      uploads.some((u) => "public" + i.src === u.path) ||
        before.some(
          (x) =>
            x.src === i.src && x.width === i.width && x.height === i.height,
        ),
    );
  return {
    data,
    upload: uploads[0],
    uploads,
    section: sections[0],
    sections,
  };
}
