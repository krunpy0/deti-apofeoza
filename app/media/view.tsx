"use client";
import { Gallery } from "../gallery";
import { Cover } from "../cover";
import { Text, useContent } from "../content";
import { original, asset } from "../../src/content/model";
export default function Media() {
  const { videos, photos } = useContent().data.media;
  return (
    <>
      <section className="wrap media" id="videos">
        <h1>
          <Text name="media.title" />
        </h1>
        {videos.map((v) => (
          <figure key={v.id} id={v.id === original ? "prosti" : v.id}>
            <Cover video={v} />
            <figcaption>{v.caption}</figcaption>
          </figure>
        ))}
      </section>
      <section className="band">
        <div className="wrap portraits" id="portraits">
          <h2>
            <Text name="media.photos" />
          </h2>
          {!!photos.length && (
            <Gallery
              photos={photos.map(({ image, caption }) => ({
                ...image,
                caption,
                src: asset(image.src),
              }))}
            />
          )}
        </div>
      </section>
    </>
  );
}
