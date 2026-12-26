import Image from "next/image";
import { ArchiveCard } from "../../app/archive";
import { useState } from "react";
import { asset, event, past, type Content, type Show } from "../content/model";
import { Poster } from "../../app/event";
import { Field, Upload, encode, Actions } from "./forms";
type Props = {
  videos: Content["media"]["videos"];
  draft: Content["events"];
  onDraft: (next: Content["events"]) => void;
  changed: boolean;
  canPublish: boolean;
  onPublish: () => void;
  onReset: () => void;
  dirty: (v: boolean) => void;
};
export function Events({
  videos,
  draft,
  onDraft,
  changed,
  canPublish,
  onPublish,
  onReset,
  dirty,
}: Props) {
  const [archive, toggle] = useState(false);
  const [e, set] = useState<Show>();
  const [now] = useState(() => new Date());
  const all = draft.events;
  if (!e)
    return (
      <>
        <div className="bar">
          {["Предстоящие", "Прошедшие"].map((v, i) => (
            <button
              key={v}
              aria-pressed={archive === !!i}
              onClick={() => toggle(!!i)}
            >
              {v}
            </button>
          ))}
          <div className="actions">
            <button disabled={!changed} onClick={onReset}>
              Отменить всё
            </button>
            <button
              className="secondary"
              onClick={() =>
                set(
                  archive
                    ? {
                        id: crypto.randomUUID(),
                        title: "",
                        year: now.getFullYear(),
                        images: [],
                      }
                    : {
                        id: crypto.randomUUID(),
                        title: "",
                        start: "",
                        zone: "Asia/Yekaterinburg",
                        city: "Миасс",
                        venue: "",
                        address: "",
                        short: "",
                        description: "",
                        links: [],
                        images: [],
                      },
                )
              }
            >
              {archive ? "Добавить выступление" : "Добавить концерт"}
            </button>
            <button className="save" disabled={!canPublish} onClick={onPublish}>
              Опубликовать
            </button>
          </div>
        </div>
        {!all.some((x) => past(x, now) === archive) && (
          <p>В этом разделе пока нет концертов.</p>
        )}
        {all
          .filter((x) => past(x, now) === archive)
          .map((x) => (
            <div className="bar" key={x.id}>
              {"year" in x ? x.year : x.start.slice(0, 16).replace("T", " ")} ·{" "}
              {x.title}
              <button onClick={() => set(x)}>Изменить</button>
            </div>
          ))}
      </>
    );
  const exists = all.some((x) => x.id === e.id);
  const update = (v: Show) => {
    dirty(true);
    set(v);
  };
  const value = { ...e, images: e.images.map(encode) };
  const valid =
    event.safeParse({ ...value, images: [] }).success &&
    e.images.every((i) => i.alt.trim() && i.alt.length <= 120);
  return (
    <div className="work">
      <section>
        <Field
          label="Название"
          value={e.title}
          on={(title) => update({ ...e, title })}
        />
        {"year" in e ? (
          <>
            {" "}
            <Field
              label="Год"
              type="number"
              value={String(e.year)}
              on={(y) => update({ ...e, year: Number(y), date: undefined })}
            />
            <Field
              label="Точная дата · если известна"
              type="date"
              value={e.date ?? ""}
              on={(date) =>
                update({
                  ...e,
                  date: date || undefined,
                  year: date ? Number(date.slice(0, 4)) : e.year,
                })
              }
            />
            {(
              [
                ["city", "Город"],
                ["venue", "Площадка"],
                ["description", "Описание"],
              ] as const
            ).map(([key, label]) => (
              <Field
                key={key}
                label={label}
                long={key === "description"}
                value={e[key] ?? ""}
                on={(v) => update({ ...e, [key]: v || undefined })}
              />
            ))}{" "}
          </>
        ) : (
          <>
            {(
              [
                ["start", "Начало · 2026-12-31T19:00+05:00"],
                ["end", "Окончание · необязательно"],
                ["zone", "Часовой пояс"],
                ["city", "Город"],
                ["venue", "Площадка"],
                ["address", "Адрес"],
                ["short", "Кратко"],
                ["description", "Полное описание"],
              ] as const
            ).map(([k, label]) => (
              <Field
                key={k}
                label={label}
                long={k === "description"}
                value={e[k] ?? ""}
                on={(s) =>
                  update({ ...e, [k]: k === "end" && !s ? undefined : s })
                }
              />
            ))}
            <Field
              label="HTTPS-ссылки, по одной в строке"
              long
              value={e.links.join("\n")}
              on={(s) => update({ ...e, links: s ? s.split("\n") : [] })}
            />
          </>
        )}
        <label>
          Видео из «Медиа»
          <select
            value={e.videoId ?? ""}
            onChange={(ev) =>
              update({ ...e, videoId: ev.target.value || undefined })
            }
          >
            <option value="">Без видео</option>
            {videos.map((v) => (
              <option key={v.id} value={v.id}>
                {v.caption}
              </option>
            ))}
          </select>
        </label>
        <section className="concert-photos" aria-label="Фотографии концерта">
          <h3>Фотографии концерта</h3>
          {e.images.length === 0 && (
            <p>
              {videos.find((v) => v.id === e.videoId)?.image
                ? "В архиве обложкой служит изображение из выбранного видео. Загрузите фото, чтобы заменить его."
                : "Первое добавленное фото станет обложкой концерта в архиве."}
            </p>
          )}
          {e.images.map((i, j) => (
            <div key={i.id} className="concert-photo">
              <Image
                src={asset(i.src)}
                alt={i.alt}
                width={i.width}
                height={i.height}
              />
              <strong>
                {j === 0 ? "Обложка концерта в архиве" : "Фото " + (j + 1)}
              </strong>
              <Field
                label="Что изображено на фото? (обязательно, до 120 символов)"
                value={i.alt}
                on={(alt) =>
                  update({
                    ...e,
                    images: e.images.map((x) => (x === i ? { ...i, alt } : x)),
                  })
                }
              />
              <div className="photo-actions">
                {j > 0 && (
                  <button
                    onClick={() =>
                      update({
                        ...e,
                        images: [i, ...e.images.filter((x) => x !== i)],
                      })
                    }
                  >
                    Сделать обложкой
                  </button>
                )}
                <button
                  onClick={() =>
                    update({ ...e, images: e.images.filter((x) => x !== i) })
                  }
                >
                  Убрать из концерта
                </button>
              </div>
            </div>
          ))}
          {e.images.length < 10 && (
            <Upload
              label="Добавить фото · JPG, PNG или WebP до 25 МБ"
              on={(i) => update({ ...e, images: [...e.images, i] })}
            />
          )}
        </section>
        {!valid && (
          <p>Заполните поля, проверьте даты со смещением и описания фото.</p>
        )}
        <Actions
          valid={valid}
          cancel={() => {
            set(undefined);
            dirty(false);
          }}
          remove={
            exists
              ? () => {
                  onDraft({
                    ...draft,
                    events: draft.events.filter((x) => x.id !== e.id),
                  });
                  dirty(false);
                  set(undefined);
                }
              : undefined
          }
          submit={() => {
            onDraft({
              ...draft,
              events: exists
                ? draft.events.map((x) => (x.id === e.id ? e : x))
                : [...draft.events, e],
            });
            dirty(false);
            set(undefined);
          }}
        />
      </section>
      <section>
        {"year" in e || (Number.isFinite(Date.parse(e.start)) && valid) ? (
          past(e, now) ? (
            <>
              <h3>Прошедшие выступления</h3>
              <ArchiveCard show={e} videos={videos} />
            </>
          ) : (
            [false, true].map((full) => (
              <div key={String(full)}>
                <h3>{full ? "Концерты" : "Главная"}</h3>
                <div className="event band">
                  <Poster show={e} full={full} />
                </div>
              </div>
            ))
          )
        ) : (
          <p>Здесь появится предпросмотр афиши.</p>
        )}
      </section>
    </div>
  );
}
