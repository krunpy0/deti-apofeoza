export function youtube(value: string) {
  const u = new URL(value);
  const id =
    u.host === "youtu.be"
      ? u.pathname.slice(1)
      : ["www.youtube.com", "youtube.com", "m.youtube.com"].includes(u.host)
        ? u.pathname === "/watch"
          ? u.searchParams.get("v")
          : /^\/(?:shorts|live|embed)\/([\w-]{11})\/?$/.exec(u.pathname)?.[1]
        : null;
  if (
    u.protocol !== "https:" ||
    u.username ||
    u.password ||
    !id ||
    !/^[-\w]{11}$/.test(id)
  )
    throw new Error("Нужна ссылка YouTube или youtu.be");
  return id;
}
