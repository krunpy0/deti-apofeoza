"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Text, useContent } from "./content";
import { Gallery } from "./gallery";
import {
  festival,
  original,
  past,
  asset,
  type Show,
} from "../src/content/model";
export function Pictures({ show }: { show: Show }) {
  return show.images.length ? (
    <Gallery photos={show.images.map((i) => ({ ...i, src: asset(i.src) }))} />
  ) : null;
}
export function Poster({ show: e, full }: { show: Show; full: boolean }) {
  if (!("start" in e)) return <Pictures show={e} />;
  const d = new Date(e.start);
  return (
    <article id={"event-" + e.id}>
      <div className="bill">
        <div>
          {Number(e.start.slice(8, 10))}{" "}
          <span>
            {
              d
                .toLocaleDateString("ru", {
                  day: "numeric",
                  month: "long",
                  timeZone: e.zone,
                })
                .split(" ")[1]
            }
          </span>
        </div>
        <div className="venue">
          <h2>{e.venue}</h2>
          <p>
            {e.city}, {e.address}
          </p>
        </div>
        <div>{e.start.slice(11, 16)}</div>
      </div>
      <p className="details">
        {e.title} · {e.short}
      </p>
      {full ? (
        <>
          <p style={{ whiteSpace: "pre-line" }}>{e.description}</p>
          {e.links.map((url, i) => (
            <p key={i}>
              <a href={url}>{url}</a>
            </p>
          ))}
          <Pictures show={e} />
        </>
      ) : (
        <div className="event-links">
          <Link href={"/concerts#event-" + e.id}>
            <Text name="events.more" />
          </Link>
          <Link href="/concerts">
            <Text name="events.all" />
          </Link>
        </div>
      )}
    </article>
  );
}
export function EventPoster({ full = false }) {
  const { data, now } = useContent();
  const [time, set] = useState(now);
  useEffect(() => {
    const refresh = () => set(Date.now());
    refresh();
    document.addEventListener("visibilitychange", refresh);
    const timer = setInterval(refresh, 30000);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const sorted = [...data.events.events].sort(
    (a, b) =>
      ("start" in a ? Date.parse(a.start) : Date.UTC(a.year, 0)) -
      ("start" in b ? Date.parse(b.start) : Date.UTC(b.year, 0)),
  );
  const upcoming = sorted.filter((e) => !past(e, new Date(time)));
  const has = data.media.videos.some((v) => v.id === original);
  const H = full ? "h1" : "h2";
  return (
    <>
      <section className="event band" id="concert">
        <div className="wrap">
          <H>
            <Text name="events.title" />
          </H>
          {upcoming.length ? (
            upcoming
              .slice(0, full ? undefined : 1)
              .map((e) => <Poster key={e.id} show={e} full={full} />)
          ) : (
            <p>
              <Text name="events.empty" />
            </p>
          )}
        </div>
      </section>
      {full && (
        <section className="wrap section">
          <h2>
            <Text name="events.archive" />
          </h2>
          {sorted
            .filter((e) => past(e, new Date(time)))
            .reverse()
            .map((e) => (
              <details
                key={e.id}
                id={"start" in e ? undefined : "event-" + e.id}
                open={e.id === festival}
              >
                <summary>
                  {"year" in e ? e.year : e.start.slice(0, 10)} · {e.title}
                </summary>
                {e.id === festival && (
                  <Link href={has ? "/media#prosti" : "/media#videos"}>
                    {has ? "Обложка «Прости» →" : "Все видео →"}
                  </Link>
                )}
                <Poster show={e} full />
              </details>
            ))}
        </section>
      )}
    </>
  );
}
