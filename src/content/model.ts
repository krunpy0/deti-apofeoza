import { z } from "zod";
import { vkEmbedUrl } from "./video-source";
const line = z
  .string()
  .trim()
  .min(1)
  .max(120)
  .regex(/^[^\r\n]+$/);
const body = z.string().trim().min(1).max(2000);
const social = z
  .url({ protocol: /^https$/ })
  .max(500)
  .or(z.literal(""));
export const fields = {
  "contacts.manager": line.or(z.literal("")),
  "contacts.phone": z
    .string()
    .regex(/^\+?[\d ()-]+$/)
    .max(32)
    .refine((v) => /^\d{7,15}$/.test(v.replace(/\D/g, "")))
    .or(z.literal("")),
  "contacts.email": z.email().or(z.literal("")),
  "contacts.vk": social,
  "contacts.telegram": social,
  "contacts.youtube": social,
  "home.about": line,
  "home.body": body,
  "home.photos": line,
  "home.contact": line,
  "hero.intro": line,
  "hero.video": line,
  "hero.more": line,
  "contacts.title": line,
  "contacts.first": line,
  "contacts.second": line,
  "contacts.body": body,
  "contacts.about": line,
  "contacts.press": body,
  "media.title": line,
  "media.photos": line,
  "events.title": line,
  "events.empty": line,
  "events.archive": line,
  "events.more": line,
  "events.all": line,
  "footer.city": line,
  "footer.invite": line,
  "nav.home": line,
  "nav.events": line,
  "nav.media": line,
  "nav.contacts": line,
};
export const original = "ae171ed0-5456-4cce-a781-414479688801";
const version = { schemaVersion: z.literal(1) };
const id = z.uuid();
const dimension = z.int().positive().max(2000);
export const image = z.strictObject({
  id,
  src: z
    .string()
    .regex(
      /^\/(images\/(keys|prosti|pobeda)\.jpg|(posters|media)\/[a-f0-9]{64}\.webp)$/,
    ),
  width: dimension,
  height: dimension,
  alt: z
    .string()
    .trim()
    .max(120)
    .regex(/^[^\r\n]*$/),
});
const item = { id, image, caption: line };
const videoDetails = z.strictObject({ id, caption: line, title: line });
export const video = z.union([
  videoDetails.extend({
    image: image.optional(),
    youtube: z.string().regex(/^[\w-]{11}$/),
  }),
  videoDetails.extend({
    image: image.optional(),
    vk: z.string().transform((link, ctx) => {
      const embed = vkEmbedUrl(link);
      if (embed) return embed;
      ctx.issues.push({
        code: "custom",
        input: link,
        message: "Нужна ссылка на ролик VK Видео",
      });
      return z.NEVER;
    }),
  }),
]);
export { videoDetails };
const common = {
  videoId: id.optional(),
  id,
  title: line,
  images: z.array(image).max(10),
};
const date = z.iso
  .datetime({ offset: true, precision: -1 })
  .refine((v) => Number.isFinite(Date.parse(v)));
export function local(date: Date, zone: string) {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  })
    .format(date)
    .replace(" ", "T");
}
export const concert = z
  .strictObject({
    ...common,
    start: date,
    end: date.optional(),
    zone: line,
    city: line,
    venue: line,
    address: line,
    short: line,
    description: body,
    links: z.array(z.url({ protocol: /^https$/ })).max(8),
  })
  .refine((e) => {
    try {
      return (
        (!e.end || Date.parse(e.end) > Date.parse(e.start)) &&
        [e.start, e.end].every(
          (v) => !v || local(new Date(v), e.zone) === v.slice(0, 16),
        )
      );
    } catch {
      return false;
    }
  }, "Проверьте время, смещение и часовой пояс");
export const event = z.union([
  concert,
  z
    .strictObject({
      ...common,
      year: z.int().min(1900).max(2100),
      date: z.iso.date().optional(),
      city: line.optional(),
      venue: line.optional(),
      description: body.optional(),
    })
    .refine((e) => !e.date || Number(e.date.slice(0, 4)) === e.year),
]);
export type Show = z.infer<typeof event>;
export function past(e: Show, now: Date) {
  return (
    !("start" in e) ||
    (e.end
      ? Date.parse(e.end) <= +now
      : local(now, e.zone).slice(0, 10) > e.start.slice(0, 10))
  );
}
export const schema = z
  .strictObject({
    pages: z.strictObject({
      ...version,
      texts: z.strictObject({
        ...fields,
        "contacts.manager": fields["contacts.manager"].default(""),
        "contacts.phone": fields["contacts.phone"].default(""),
        "contacts.email": fields["contacts.email"].default(""),
        "contacts.vk": fields["contacts.vk"].default(
          "https://vk.com/childrenofapotheosis",
        ),
        "contacts.telegram": fields["contacts.telegram"].default(
          "https://t.me/Deti_Apofeoza",
        ),
        "contacts.youtube": fields["contacts.youtube"].default(
          "https://www.youtube.com/@deti_apofeoza",
        ),
      }),
    }),
    events: z.strictObject({ ...version, events: z.array(event) }),
    media: z.strictObject({
      ...version,
      videos: z.array(video),
      photos: z.array(z.strictObject(item)),
      featuredVideoId: id,
    }),
  })
  .refine(
    ({ media }) => media.videos.some((v) => v.id === media.featuredVideoId),
    "Выберите главное видео",
  )
  .refine(({ events, media }) => {
    const ids = [...events.events, ...media.photos, ...media.videos].flatMap(
      (x) => [
        x.id,
        ...("images" in x ? x.images : x.image ? [x.image] : []).map(
          (i) => i.id,
        ),
      ],
    );
    return ids.length === new Set(ids).size;
  }, "Повтор идентификатора");
export type Content = z.infer<typeof schema>;
export function images(c: Content) {
  return [
    ...c.events.events.flatMap((e) => e.images),
    ...[...c.media.photos, ...c.media.videos].flatMap((v) => v.image ?? []),
  ];
}
export function asset(src: string) {
  return src.startsWith("/")
    ? (process.env.NEXT_PUBLIC_BASE_PATH || "") + src
    : src;
}
