import { youtube } from "./youtube";

const vkEmbedPattern =
  /^https:\/\/vkvideo\.ru\/video_ext\.php\?oid=-?\d+&id=\d+(?:&hash=[\w-]+)?$/;

export function vkEmbedUrl(link: string) {
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return null;
  }
  if (
    url.protocol === "https:" &&
    !url.username &&
    !url.password &&
    [
      "vkvideo.ru",
      "www.vkvideo.ru",
      "m.vkvideo.ru",
      "vk.ru",
      "www.vk.ru",
      "m.vk.ru",
      "vk.com",
      "www.vk.com",
      "m.vk.com",
    ].includes(url.host)
  ) {
    // VK opens shared videos over a feed or profile and stores the target in z.
    const overlay = url.searchParams.get("z") ?? "";
    const watch =
      /^(?:video|clip)(-?\d+)_(\d+)(?:[/?#]|$)/.exec(overlay) ??
      /^\/(?:video|clip)(-?\d+)_(\d+)\/?$/.exec(url.pathname);
    const embed = url.pathname === "/video_ext.php";
    const owner = embed ? url.searchParams.get("oid") : watch?.[1];
    const id = embed ? url.searchParams.get("id") : watch?.[2];
    const hash = embed ? url.searchParams.get("hash") : null;
    const vk = `https://vkvideo.ru/video_ext.php?oid=${owner}&id=${id}${hash ? "&hash=" + hash : ""}`;
    if (vkEmbedPattern.test(vk)) return vk;
  }
  return null;
}

export function videoSource(link: string) {
  const vk = vkEmbedUrl(link);
  return vk ? { vk } : { youtube: youtube(link) };
}

export function videoPoster(video: {
  image?: { src: string; width: number; height: number; alt: string };
  youtube?: string;
}) {
  if (video.image) return video.image;
  if (!video.youtube) return undefined;
  return {
    src: "https://i.ytimg.com/vi/" + video.youtube + "/hqdefault.jpg",
    width: 480,
    height: 360,
    alt: "",
  };
}

export function videoLink(source: { vk: string } | { youtube: string }) {
  return "vk" in source ? source.vk : "https://youtu.be/" + source.youtube;
}
