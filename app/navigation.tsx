"use client";

import { Text, useContent } from "./content";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

const routes = [
  ["/", "nav.home"],
  ["/concerts", "nav.events"],
  ["/media", "nav.media"],
  ["/contacts", "nav.contacts"],
] as const;
const networks = [
  ["vk", "ВКонтакте", "contacts.vk"],
  ["telegram", "Telegram", "contacts.telegram"],
  ["youtube", "YouTube", "contacts.youtube"],
] as const;

export function Socials({ labels = false }: { labels?: boolean }) {
  const { data } = useContent();
  const links = networks.filter(([, , key]) =>
    data.pages.texts[key].toLowerCase().startsWith("https://"),
  );
  if (!links.length) return null;
  return (
    <div className={labels ? "channels" : "icons"}>
      {links.map(([icon, name, key]) => (
        <a
          key={icon}
          href={data.pages.texts[key]}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={name}
        >
          <Image
            loading="eager"
            src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/${icon}.svg`}
            alt=""
            width={30}
            height={30}
          />
          {labels && name}
        </a>
      ))}
    </div>
  );
}

export function Brand() {
  return (
    <Link className="brand" href="/">
      <Image
        src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/word.png`}
        alt="Дети Апофеоза"
        width={180}
        height={35}
        loading="eager"
      />
    </Link>
  );
}

function Menu({ path }: { path: string }) {
  const current = path.replace(/\/$/, "") || "/";
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
      onClick={(e) => {
        if (e.target instanceof Element && e.target.closest("a"))
          setOpen(false);
      }}
    >
      <Brand />
      <button
        ref={toggle}
        className="toggle"
        aria-label={open ? "Закрыть меню" : "Открыть меню"}
        aria-expanded={open}
        aria-controls="menu"
        onClick={() => setOpen(!open)}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
          <path
            stroke="currentColor"
            strokeWidth="2"
            d={open ? "M4 4L20 20M4 20L20 4" : "M1 6H23M1 12H23M1 18H23"}
          />
        </svg>
      </button>
      <div id="menu" data-open={open}>
        <nav aria-label="Основное меню">
          {routes.map(([url, label]) => (
            <Link
              href={url}
              key={url}
              aria-current={current === url ? "page" : undefined}
            >
              <Text name={label} editable={current === url} />
            </Link>
          ))}
        </nav>
        <Socials />
      </div>
    </header>
  );
}

export function Header() {
  const path = usePathname();
  return <Menu key={path} path={path} />;
}
export function Footer() {
  const path = usePathname();
  return (
    <footer>
      <div className="wrap">
        <div>
          <Brand />
          <Text name="footer.city" />
        </div>
        {path !== "/" && (
          <Link href={path === "/contacts" ? "#contact" : "/contacts"}>
            <Text name="footer.invite" />
          </Link>
        )}
        <Socials />
      </div>
    </footer>
  );
}
