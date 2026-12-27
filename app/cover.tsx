"use client";

import { videoPoster } from "../src/content/video-source";
import Image from "next/image";
import { useState } from "react";

import { useContent } from "./content";
import { asset, type Content } from "../src/content/model";

export function Cover({
  video,
}: {
  video?: Content["media"]["videos"][number];
}) {
  const { media } = useContent().data;
  const v =
    video ??
    media.videos.find((x) => x.id === media.featuredVideoId) ??
    media.videos[0];
  const poster = videoPoster(v);
  const [playing, setPlaying] = useState(false);

  return (
    <div className="video">
      {playing || !poster ? (
        <iframe
          src={
            "vk" in v
              ? v.vk + (playing ? "&autoplay=1" : "&autoplay=0")
              : `https://www.youtube.com/embed/${v.youtube}?autoplay=1&rel=0`
          }
          loading={playing ? "eager" : "lazy"}
          title={v.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          className="video-trigger"
          onClick={() => setPlaying(true)}
          aria-label={"Смотреть " + v.title}
        >
          <Image
            src={asset(poster.src)}
            width={poster.width}
            height={poster.height}
            alt={poster.alt}
            loading="eager"
          />
          <span className="play" aria-hidden="true">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5.14v14l11-7-11-7z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
