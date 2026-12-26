"use client";

import Image from "next/image";
import { useRef, useState } from "react";

type Photo = {
  caption?: string;
  src: string;
  alt: string;
  width: number;
  height: number;
};
export function Gallery({ photos }: { photos: readonly Photo[] }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const start = useRef(0);
  const [selected, setSelected] = useState(0);
  const current = photos[selected];
  function move(step: number) {
    setSelected((i) => (i + step + photos.length) % photos.length);
  }
  function close() {
    if (history.state?.photoViewer) history.back();
    else dialog.current?.close();
  }
  function show(i: number) {
    setSelected(i);
    history.pushState(
      { ...history.state, photoViewer: true },
      "",
      location.href,
    );
    window.addEventListener("popstate", () => dialog.current?.close(), {
      once: true,
    });
    dialog.current?.showModal();
  }
  return (
    <>
      <div className="gallery">
        {photos.map((photo, i) => (
          <button
            key={photo.src}
            aria-label={photo.alt ? `Увеличить: ${photo.alt}` : "Увеличить фото"}
            onClick={() => show(i)}
          >
            <Image
              src={photo.src}
              width={photo.width}
              height={photo.height}
              alt={photo.alt}
            />
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label="Просмотр фотографий"
        onCancel={(e) => {
          e.preventDefault();
          close();
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
        onTouchStart={(e) => (start.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          const dx = e.changedTouches[0].clientX - start.current;
          if (Math.abs(dx) > 50) move(dx < 0 ? 1 : -1);
        }}
      >
        <button className="close" onClick={close} aria-label="Закрыть">
          ×
        </button>
        <Image
          src={current.src}
          width={current.width}
          height={current.height}
          alt={current.alt}
        />
        <div className="caption">
          {photos.length > 1 && (
            <button aria-label="Назад" onClick={() => move(-1)}>
              ←
            </button>
          )}
          <p>
            {(current.caption || current.alt) && (
              <>
                {current.caption || current.alt}
                <br />
              </>
            )}
            {selected + 1} / {photos.length}
          </p>
          {photos.length > 1 && (
            <button aria-label="Вперёд" onClick={() => move(1)}>
              →
            </button>
          )}
        </div>
      </dialog>
    </>
  );
}
