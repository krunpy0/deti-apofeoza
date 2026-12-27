"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import { asset, type Content, type Show } from "../src/content/model";
import { Gallery } from "./gallery";
import { videoPoster } from "../src/content/video-source";
import { Cover } from "./cover";

type Videos = Content["media"]["videos"];
export function showDate(e: Show) {
  return "start" in e ? e.start : (e.date ?? String(e.year));
}
export function Archive({ shows, videos }: { shows: Show[]; videos: Videos }) {
  const groups = new Map<string, Show[]>();
  for (const e of shows) {
    const year = showDate(e).slice(0, 4);
    if (!groups.has(year)) groups.set(year, []);
    groups.get(year)?.push(e);
  }
  return Array.from(groups, ([year, items]) => (
    <div key={year}>
      <h3 className="archive-year">{year}</h3>
      <div className="archive-grid">
        {items.map((e) => (
          <ArchiveCard key={e.id} show={e} videos={videos} />
        ))}
      </div>
    </div>
  ));
}
export function ArchiveCard({
  show: e,
  videos,
}: {
  show: Show;
  videos: Videos;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const video = videos.find((v) => v.id === e.videoId);
  const cover = e.images[0] ?? (video && videoPoster(video));
  const date = showDate(e).slice(0, 10);
  const label =
    date.length === 10
      ? new Date(date).toLocaleDateString("ru", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })
      : date;
  const meta = [label, e.city].filter(Boolean).join(" · ");
  return (
    <article id={"event-" + e.id}>
      <button
        type="button"
        className="archive-card"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        {cover && (
          <Image
            src={asset(cover.src)}
            width={cover.width}
            height={cover.height}
            alt=""
          />
        )}
        <span>{meta}</span>
        <strong>{e.title}</strong>
        <span aria-hidden="true">↗</span>
      </button>
      <dialog
        ref={dialog}
        className="archive-view"
        aria-label={e.title}
        onClose={(event) => {
          if (event.target === event.currentTarget) setOpen(false);
        }}
      >
        <button
          className="close"
          aria-label="Закрыть"
          onClick={() => dialog.current?.close()}
        >
          ×
        </button>
        {open && (
          <div className="archive-body">
            <p>{meta}</p>
            <h2>{e.title}</h2>
            {e.venue && e.venue !== e.title && <p>{e.venue}</p>}
            {"start" in e && (
              <p>
                {e.address} · {e.short}
              </p>
            )}
            {e.description && (
              <p style={{ whiteSpace: "pre-line" }}>{e.description}</p>
            )}
            {video && <Cover key={video.id} video={video} />}
            {!!e.images.length && (
              <Gallery
                photos={e.images.map((i) => ({ ...i, src: asset(i.src) }))}
              />
            )}
            {"start" in e &&
              e.links.map((url, i) => (
                <p key={i}>
                  <a href={url}>{url}</a>
                </p>
              ))}
          </div>
        )}
      </dialog>
    </article>
  );
}
