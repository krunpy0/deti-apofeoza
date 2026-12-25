"use client";

import Image from "next/image";
import { useState } from "react";

const VIDEO_ID = "EDUO0AhPJVY";

export function Cover() {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="video">
      {playing ? (
        <iframe
          src={`https://www.youtube.com/embed/${VIDEO_ID}?autoplay=1&rel=0`}
          title="«Прости». Дети Апофеоза на ЗлатРокФесте 2026"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      ) : (
        <button
          type="button"
          className="video-trigger"
          onClick={() => setPlaying(true)}
          aria-label="Смотреть «Прости» на YouTube"
        >
          <Image
            src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/prosti.jpg`}
            width={1280}
            height={720}
            alt="«Прости». Дети Апофеоза на ЗлатРокФесте 2026"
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
