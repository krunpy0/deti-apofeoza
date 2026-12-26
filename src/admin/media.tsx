import { useState } from "react";
import { asset, video, type Content } from "../content/model";
import { youtube } from "../content/youtube";
import { Actions, Field, Upload } from "./forms";
import { Cover } from "../../app/cover";
import { Gallery } from "../../app/gallery";
type Clip = Content["media"]["videos"][number];
type Props = {
  draft: Content["media"];
  onDraft: (next: Content["media"]) => void;
  changed: boolean;
  canPublish: boolean;
  onPublish: () => void;
  onReset: () => void;
  dirty: (v: boolean) => void;
};
function extract(s: string) {
  try {
    return youtube(s);
  } catch {
    return "";
  }
}
export function Media({
  draft,
  onDraft,
  changed,
  canPublish,
  onPublish,
  onReset,
  dirty,
}: Props) {
  const [photos, switchTab] = useState(false);
  const [item, set] = useState<Clip>();
  const key = photos ? "photos" : "videos";
  const list = draft[key];
  function move(i: number, d: number) {
    const items = list.slice();
    items.splice(i + d, 0, ...items.splice(i, 1));
    onDraft({ ...draft, [key]: items });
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
          <div className="actions">
            <button disabled={!changed} onClick={onReset}>
              Отменить всё
            </button>
            <button
              className="secondary"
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
            <button
              className="save"
              disabled={!canPublish}
              onClick={onPublish}
            >
              Опубликовать
            </button>
          </div>
        </div>
        {list.map((x, i) => (
          <div key={x.id} className="bar">
            <span>{x.caption}</span>
            {!photos && (
              <button
                aria-pressed={draft.featuredVideoId === x.id}
                onClick={() => onDraft({ ...draft, featuredVideoId: x.id })}
              >
                {draft.featuredVideoId === x.id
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
      </>
    );
  const { id, caption, title } = item;
  const image = photos ? { ...item.image, alt: caption } : item.image;
  const update = (patch: Partial<Clip>) => {
    set({ ...item, ...patch });
    dirty(true);
  };
  const exists = list.some((x) => x.id === id);
  const clip = { ...item, youtube: extract(item.youtube) };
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
          label={photos ? "Подпись к фотографии" : "Подпись"}
          value={caption}
          on={(caption) => update({ caption })}
        />
        <Upload on={(next) => update({ image: { ...next, alt: image.alt } })} />
        {!photos && (
          <Field
            label="Описание изображения"
            value={image.alt}
            on={(alt) => update({ image: { ...image, alt } })}
          />
        )}
        {draft.featuredVideoId === id && (
          <p>Чтобы удалить ролик, сначала сделайте главным другой.</p>
        )}
        <Actions
          valid={valid}
          cancel={() => {
            set(undefined);
            dirty(false);
          }}
          remove={
            exists && draft.featuredVideoId !== id
              ? () => {
                  onDraft({
                    ...draft,
                    [key]: list.filter((x) => x.id !== id),
                  });
                  dirty(false);
                  set(undefined);
                }
              : undefined
          }
          submit={() => {
            if (photos) {
              const nextPhoto = { id, caption, image };
              onDraft({
                ...draft,
                photos: exists
                  ? draft.photos.map((x) => (x.id === id ? nextPhoto : x))
                  : [...draft.photos, nextPhoto],
              });
            } else {
              const nextVideo = {
                id,
                caption,
                title,
                youtube: clip.youtube,
                image,
              };
              onDraft({
                ...draft,
                videos: exists
                  ? draft.videos.map((x) => (x.id === id ? nextVideo : x))
                  : [...draft.videos, nextVideo],
              });
            }
            dirty(false);
            set(undefined);
          }}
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
