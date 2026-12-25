"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Media } from "../../src/admin/media";
import { Events } from "../../src/admin/events";
import { Context } from "../content";
import { fields, schema } from "../../src/content/model";
import { api, type Snapshot, type Save } from "../../src/admin/api";
import "./style.css";
type Field = keyof typeof fields;
export default function Admin() {
  const path = usePathname();
  const [tab, select] = useState(path.includes("media") ? "Медиа" : "Страницы");
  const [snap, set] = useState<Snapshot>();
  const [email, identify] = useState("");
  const [message, report] = useState("Загрузка…");
  const [busy, lock] = useState(false);
  const [pending, dirty] = useState(false);
  const [publication, track] = useState("");
  const [status, show] = useState("");
  const [page, go] = useState("/");
  const [mobile, narrow] = useState(false);
  const [edit, mode] = useState(true);
  const [draft, update] = useState<Partial<Record<Field, string>>>({});
  const [field, focus] = useState<{ key: Field; old: string }>();
  const frame = useRef<HTMLIFrameElement>(null);
  const changed = pending || Object.keys(draft).length > 0;
  useEffect(() => {
    api<{ email: string }>("session")
      .then((s) => {
        identify(s.email);
        return api<Snapshot>("content");
      })
      .then((s) => {
        set({ ...s, data: schema.parse(s.data) });
        report("");
      })
      .catch((e) => report(e.message));
  }, []);
  useEffect(() => {
    if (!changed) return;
    function warn(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);
  useEffect(() => {
    if (!publication) return;
    let live = true;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      try {
        const r = await api<{ status: string }>("publications/" + publication);
        if (live) {
          show(r.status);
          if (!["Сборка", "Сохранено в Git"].includes(r.status))
            clearInterval(timer);
        }
      } catch {
        show("Статус временно недоступен");
      }
    }, 6000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [publication]);
  useEffect(() => {
    if (!snap) return;
    const texts = { ...snap.data.pages.texts, ...draft };
    function send() {
      frame.current?.contentWindow?.postMessage(
        {
          cms: true,
          edit,
          data: { ...snap?.data, pages: { schemaVersion: 1, texts } },
        },
        location.origin,
      );
    }
    function receive(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        !frame.current ||
        e.source !== frame.current.contentWindow
      )
        return;
      if (e.data?.ready) send();
      const key: Field = e.data?.field;
      if (edit && Object.hasOwn(fields, key)) focus({ key, old: texts[key] });
    }
    send();
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [snap, draft, edit, tab, page]);
  function reset() {
    update({});
    focus(undefined);
    dirty(false);
  }
  const save: Save = async (method, path, value, file) => {
    if (!snap || busy) return;
    lock(true);
    track("");
    show("");
    report("");
    try {
      const next = await api<Snapshot>(path, {
        method,
        headers: {
          "If-Match": '"' + snap.sha + '"',
          "Content-Type": "application/json",
          "X-CMS-Request": "1",
        },
        body: JSON.stringify({ value, file }),
      });
      set({ ...next, data: schema.parse(next.data) });
      reset();
      track(next.sha);
      show("Сохранено в Git");
    } catch (e) {
      report(e instanceof Error ? e.message : "Ошибка сети");
    } finally {
      lock(false);
    }
  };
  function change(key: Field, text: string) {
    const next = { ...draft, [key]: text };
    if (text === snap?.data.pages.texts[key]) delete next[key];
    update(next);
  }
  return (
    <div className="cms">
      <div className="bar">
        <strong>Дети Апофеоза</strong>
        {["Страницы", "Афиша", "Медиа"].map((t) => (
          <button
            key={t}
            aria-pressed={tab === t}
            disabled={busy}
            onClick={() => {
              if (
                t !== tab &&
                (!changed || confirm("Сбросить несохранённые изменения?"))
              ) {
                reset();
                select(t);
                history.replaceState(
                  null,
                  "",
                  t === "Медиа" ? "/admin/media/" : "/admin/",
                );
              }
            }}
          >
            {t}
          </button>
        ))}
        <small>{email}</small>
        <a
          href="/cdn-cgi/access/logout"
          onClick={(e) => {
            if (!confirm("Выйти из всех приложений Cloudflare Access команды?"))
              e.preventDefault();
          }}
        >
          Выйти
        </a>
      </div>
      <div role="status">
        {status} {message}{" "}
        {message && (
          <a href="/admin/" target="_blank" rel="noreferrer">
            Открыть редактор заново
          </a>
        )}
      </div>
      {snap && (
        <Context.Provider value={{ data: snap.data, now: 0 }}>
          <fieldset key={snap.sha + tab} disabled={busy}>
            {tab === "Страницы" && (
              <>
                <div className="bar">
                  <select
                    aria-label="Страница"
                    value={page}
                    onChange={(e) => {
                      go(e.target.value);
                      focus(undefined);
                    }}
                  >
                    {["/", "/concerts/", "/media/", "/contacts/"].map(
                      (p, i) => (
                        <option key={p} value={p}>
                          {["Главная", "Концерты", "Медиа", "Контакты"][i]}
                        </option>
                      ),
                    )}
                  </select>
                  <button aria-pressed={mobile} onClick={() => narrow(!mobile)}>
                    Телефон
                  </button>
                  <button
                    aria-pressed={!edit}
                    onClick={() => {
                      mode(!edit);
                      focus(undefined);
                    }}
                  >
                    Просмотр
                  </button>
                  <button disabled={!changed} onClick={reset}>
                    Отменить всё
                  </button>
                  <button
                    className="save"
                    disabled={
                      !changed ||
                      !schema.shape.pages.shape.texts.safeParse({
                        ...snap.data.pages.texts,
                        ...draft,
                      }).success
                    }
                    onClick={() => save("PATCH", "pages", draft)}
                  >
                    Сохранить и опубликовать
                  </button>
                </div>
                {field ? (
                  <div className="bar">
                    <textarea
                      aria-label="Текст страницы"
                      key={field.key}
                      autoFocus
                      rows={2}
                      value={
                        draft[field.key] ?? snap.data.pages.texts[field.key]
                      }
                      onChange={(e) => change(field.key, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") {
                          change(field.key, field.old);
                          focus(undefined);
                        }
                      }}
                    />
                    <button onClick={() => focus(undefined)}>Готово</button>
                    {!fields[field.key].safeParse(draft[field.key] ?? field.old)
                      .success && (
                      <span>Проверьте длину и переносы строки</span>
                    )}
                  </div>
                ) : (
                  edit && (
                    <small>
                      Выберите текст на странице. Esc отменяет текущую правку.
                    </small>
                  )
                )}
                <iframe
                  ref={frame}
                  title="Страница сайта"
                  src={page}
                  style={{ width: mobile ? 390 : "100%" }}
                />
              </>
            )}
            {tab === "Афиша" && (
              <Events data={snap.data} dirty={dirty} save={save} />
            )}
            {tab === "Медиа" && (
              <Media data={snap.data} dirty={dirty} save={save} />
            )}
          </fieldset>
        </Context.Provider>
      )}
    </div>
  );
}
