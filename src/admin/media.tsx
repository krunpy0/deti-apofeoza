import { useState } from "react";
import type { Panel } from "./api";
import { asset, video, type Content } from "../content/model";
import { youtube } from "../content/youtube";
import { Actions, Field, Upload, encode } from "./forms";
import { Cover } from "../../app/cover";
import { Gallery } from "../../app/gallery";
type Clip = Content["media"]["videos"][number];
function extract(s: string) {
  try {
    return youtube(s);
  } catch {
    return "";
  }
}
export function Media({ data, save, dirty }: Panel) {
  const m = data.media;
  const [photos, switchTab] = useState(false);
  const [item, set] = useState<Clip>();
  const [order, reorder] = useState(m);
  const key = photos ? "photos" : "videos";
  const list = order[key];
  const changed = order !== m;
  function reset() {
    set(undefined);
    reorder(m);
    dirty(false);
  }
  function arrange(next: typeof m) {
    dirty(true);
    reorder(next);
  }
  function move(i: number, d: number) {
    const items = list.slice();
    items.splice(i + d, 0, ...items.splice(i, 1));
    arrange({ ...order, [key]: items });
  }
  if (!item)
    return (
      <>
        <div className="bar">
          {["Видео", "Фотографии"].map((t, i) => (
            <button
              key={t}
              aria-pressed={photos === !!i}
              onClick={() => switchTab(!!i)}
            >
              {t}
            </button>
          ))}
          <button
            disabled={changed}
            className="save"
            onClick={() =>
              set({
                id: crypto.randomUUID(),
                caption: "",
                title: "",
                youtube: "",
                image: {
                  id: crypto.randomUUID(),
                  src: "",
                  width: 1,
                  height: 1,
                  alt: "",
                },
              })
            }
          >
            Добавить {photos ? "фото" : "видео"}
          </button>
        </div>
        {list.map((x, i) => (
          <div key={x.id} className="bar">
            <span>{x.caption}</span>
            {!photos && (
              <button
                aria-pressed={order.featuredVideoId === x.id}
                onClick={() => arrange({ ...order, featuredVideoId: x.id })}
              >
                {order.featuredVideoId === x.id
                  ? "На главной"
                  : "Сделать главным"}
              </button>
            )}
            <button disabled={!i} onClick={() => move(i, -1)}>
              Выше
            </button>
            <button disabled={i === list.length - 1} onClick={() => move(i, 1)}>
              Ниже
            </button>
            <button
              disabled={changed}
              onClick={() =>
                set({
                  ...x,
                  title: "title" in x ? String(x.title) : "",
                  youtube:
                    "youtube" in x ? "https://youtu.be/" + x.youtube : "",
                })
              }
            >
              Изменить
            </button>
          </div>
        ))}
        {changed && (
          <Actions
            valid
            cancel={reset}
            submit={() =>
              save("PATCH", "media", {
                videos: order.videos.map((x) => x.id),
                photos: order.photos.map((x) => x.id),
                featuredVideoId: order.featuredVideoId,
              })
            }
          />
        )}
      </>
    );
  const { image, id, caption, title } = item;
  const update = (patch: Partial<Clip>) => {
    set({ ...item, ...patch });
    dirty(true);
  };
  const exists = list.some((x) => x.id === id);
  const path = "media/" + id;
  const clip = { ...item, youtube: extract(item.youtube) };
  const input = { image: encode(image), caption, id };
  const valid =
    !!image.src &&
    (photos
      ? video.shape.caption.safeParse(caption).success
      : video
          .omit({ image: true })
          .safeParse({ id, caption, title, youtube: clip.youtube }).success) &&
    image.alt.trim().length > 0 &&
    image.alt.length <= 120;
  return (
    <div className="work">
      <section>
        {!photos && (
          <>
            <Field
              label="Ссылка YouTube"
              value={item.youtube}
              on={(youtube) => update({ youtube })}
            />
            {item.youtube && !clip.youtube && (
              <p>Вставьте ссылку youtube.com/watch?v=… или youtu.be/…</p>
            )}
            <Field
              label="Название"
              value={title}
              on={(title) => update({ title })}
            />
          </>
        )}
        <Field
          label="Подпись"
          value={caption}
          on={(caption) => update({ caption })}
        />
        <Upload on={(next) => update({ image: { ...next, alt: image.alt } })} />
        <Field
          label="Описание изображения"
          value={image.alt}
          on={(alt) => update({ image: { ...image, alt } })}
        />
        {m.featuredVideoId === id && (
          <p>Чтобы удалить ролик, сначала опубликуйте другой на главной.</p>
        )}
        <Actions
          valid={valid}
          cancel={reset}
          remove={
            exists && m.featuredVideoId !== id
              ? () => save("DELETE", path, null)
              : undefined
          }
          submit={() =>
            save(
              exists ? "PUT" : "POST",
              exists ? path : "media",
              photos ? input : { ...input, title, url: item.youtube },
              image.src.startsWith("data:")
                ? image.src.split(",")[1]
                : undefined,
            )
          }
        />
      </section>
      <section>
        {!image.src ? (
          <p>Загрузите {photos ? "фото" : "обложку"} для просмотра.</p>
        ) : photos ? (
          <Gallery photos={[{ ...image, src: asset(image.src), caption }]} />
        ) : (
          clip.youtube && (
            <>
              <h3>Главная</h3>
              <div className="feature">
                <Cover key={clip.youtube} video={clip} />
              </div>
              <h3>Медиа</h3>
              <figure>
                <Cover key={clip.youtube} video={clip} />
                <figcaption>{caption}</figcaption>
              </figure>
            </>
          )
        )}
      </section>
    </div>
  );
}
