import { useState } from "react";
import {
  asset,
  image as imageSchema,
  videoDetails,
  type Content,
} from "../content/model";
import { videoLink, videoSource } from "../content/video-source";
import { Actions, Field, Upload } from "./forms";
import { Cover } from "../../app/cover";
import { Gallery } from "../../app/gallery";
type ClipDraft = Pick<
  Content["media"]["videos"][number],
  "id" | "caption" | "title"
> & { url: string; image: Content["media"]["photos"][number]["image"] };
function emptyImage() {
  return { id: crypto.randomUUID(), src: "", width: 1, height: 1, alt: "" };
}
type Props = {
  draft: Content["media"];
  onDraft: (next: Content["media"]) => void;
  dirty: (v: boolean) => void;
};
function extract(s: string) {
  try {
    return videoSource(s);
  } catch {
    return null;
  }
}
export function Media({ draft, onDraft, dirty }: Props) {
  const [photos, switchTab] = useState(false);
  const [item, set] = useState<ClipDraft>();
  const key = photos ? "photos" : "videos";
  const list = draft[key];
  function move(i: number, d: number) {
    const items = [...list];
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
            <button
              className="secondary"
              onClick={() =>
                set({
                  id: crypto.randomUUID(),
                  caption: "",
                  title: "",
                  url: "",
                  image: emptyImage(),
                })
              }
            >
              Добавить {photos ? "фото" : "видео"}
            </button>
          </div>
        </div>
        {!list.length && (
          <p>{photos ? "Фотографий пока нет." : "Видео пока нет."}</p>
        )}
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
                  image: x.image ?? emptyImage(),
                  title: "title" in x ? String(x.title) : "",
                  url: "title" in x ? videoLink(x) : "",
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
  const update = (patch: Partial<ClipDraft>) => {
    set({ ...item, ...patch });
    dirty(true);
  };
  const exists = list.some((x) => x.id === id);
  const source = extract(item.url);
  const clip = source && {
    id,
    caption,
    title,
    ...(image.src ? { image } : {}),
    ...source,
  };
  const valid =
    (!photos || !!image.src) &&
    (photos
      ? videoDetails.shape.caption.safeParse(caption).success
      : !!clip && videoDetails.safeParse({ id, caption, title }).success) &&
    imageSchema.shape.alt.safeParse(image.alt).success;
  return (
    <div className="work">
      <section>
        <h2 className="form-heading">
          {exists ? "Редактирование" : "Новая запись"}
        </h2>
        {!photos && (
          <>
            <Field
              label="Ссылка на видео"
              value={item.url}
              on={(url) => update({ url })}
            />
            {item.url && !source && (
              <p>Вставьте ссылку на ролик VK Видео или YouTube.</p>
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
        {!photos && image.src && (
          <button type="button" onClick={() => update({ image: emptyImage() })}>
            Вернуть превью из видео
          </button>
        )}
        <Upload
          label={
            photos
              ? undefined
              : "Своя обложка (необязательно) · JPG, PNG или WebP"
          }
          on={(next) => update({ image: { ...next, alt: image.alt } })}
        />
        {!photos && image.src && (
          <Field
            label="Описание изображения (необязательно, до 120 символов)"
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
            } else if (clip) {
              onDraft({
                ...draft,
                videos: exists
                  ? draft.videos.map((x) => (x.id === id ? clip : x))
                  : [...draft.videos, clip],
              });
            }
            dirty(false);
            set(undefined);
          }}
        />
      </section>
      <section>
        {photos && !image.src ? (
          <p>Загрузите фото для просмотра.</p>
        ) : !photos && !clip ? (
          <p>Вставьте ссылку, чтобы увидеть превью видео.</p>
        ) : photos ? (
          <Gallery photos={[{ ...image, src: asset(image.src), caption }]} />
        ) : (
          clip && (
            <>
              <h3>Главная</h3>
              <div className="feature">
                <Cover key={item.url} video={clip} />
              </div>
              <h3>Медиа</h3>
              <figure>
                <Cover key={item.url} video={clip} />
                <figcaption>{caption}</figcaption>
              </figure>
            </>
          )
        )}
      </section>
    </div>
  );
}
