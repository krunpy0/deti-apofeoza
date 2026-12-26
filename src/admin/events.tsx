import { useState } from "react";
import { event, past, type Content, type Show } from "../content/model";
import { Poster } from "../../app/event";
import { Field, Upload, encode, Actions } from "./forms";
type Props = {
  draft: Content["events"];
  onDraft: (next: Content["events"]) => void;
  changed: boolean;
  canPublish: boolean;
  onPublish: () => void;
  onReset: () => void;
  dirty: (v: boolean) => void;
};
export function Events({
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
                set({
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
                })
              }
            >
              Добавить концерт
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
          <Field
            label="Год"
            type="number"
            value={String(e.year)}
            on={(y) => update({ ...e, year: Number(y) })}
          />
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
        {e.images.map((i, j) => (
          <div key={i.id}>
            <Field
              label={"Описание фото " + (j + 1)}
              value={i.alt}
              on={(alt) =>
                update({
                  ...e,
                  images: e.images.map((x) => (x === i ? { ...i, alt } : x)),
                })
              }
            />
            <button
              onClick={() =>
                update({ ...e, images: e.images.filter((x) => x !== i) })
              }
            >
              Убрать фото
            </button>
          </div>
        ))}
        {e.images.length < 10 && (
          <Upload on={(i) => update({ ...e, images: [...e.images, i] })} />
        )}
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
          (past(e, now) ? [true] : [false, true]).map((full) => (
            <div key={String(full)}>
              <h3>{full ? "Концерты" : "Главная"}</h3>
              <div className="event band">
                <Poster show={e} full={full} />
              </div>
            </div>
          ))
        ) : (
          <p>Здесь появится предпросмотр афиши.</p>
        )}
      </section>
    </div>
  );
}
