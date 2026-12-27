"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Media } from "../../src/admin/media";
import { Events } from "../../src/admin/events";
import { Context } from "../content";
import { fields, schema, asset, type Content } from "../../src/content/model";
import { github, repository } from "../../src/admin/git";
import { explain, type Snapshot, type Save } from "../../src/admin/api";
import { stage } from "../../src/admin/forms";
import { Brand } from "../navigation";
import "./style.css";
const routes = ["/", "/concerts/", "/media/", "/contacts/"];
const contactInputs = [
  ["contacts.manager", "Контактное лицо", "Имя или роль"],
  ["contacts.phone", "Телефон", "От 7 до 15 цифр"],
  ["contacts.email", "Почта", "name@example.com"],
  ["contacts.vk", "ВКонтакте", "https://vk.com/…"],
  ["contacts.telegram", "Telegram", "https://t.me/…"],
  ["contacts.youtube", "YouTube", "https://youtube.com/…"],
] as const;
const tokenKey = repository + ":admin-token";

const publicationKey = repository + ":publication";
function remember(token?: string) {
  try {
    if (token) sessionStorage.setItem(tokenKey, token);
    else sessionStorage.removeItem(tokenKey);
    return true;
  } catch {
    return false;
  }
}

type Field = keyof typeof fields;
export default function Admin() {
  const path = usePathname();
  const [tab, select] = useState(path.includes("media") ? "Медиа" : "Страницы");
  const [snap, set] = useState<Snapshot>();
  const [git, connect] = useState<ReturnType<typeof github>>();
  const [message, report] = useState("");
  const [busy, lock] = useState(false);
  const [editing, setEditing] = useState(false);
  const [publication, track] = useState("");
  const [status, show] = useState("");
  const [page, go] = useState("/");
  const [mobile, narrow] = useState(false);
  const [edit, mode] = useState(true);
  const [draft, update] = useState<Partial<Record<Field, string>>>({});
  const [eventsDraft, setEventsDraft] = useState<Content["events"]>();
  const [mediaDraft, setMediaDraft] = useState<Content["media"]>();
  const frame = useRef<HTMLIFrameElement>(null);
  const pagesChanged = Object.keys(draft).length > 0;
  const eventsChanged = !!eventsDraft && eventsDraft !== snap?.data.events;
  const mediaChanged = !!mediaDraft && mediaDraft !== snap?.data.media;
  const hasDrafts = pagesChanged || eventsChanged || mediaChanged;
  const changed = editing || hasDrafts;
  const pagesValid =
    !snap ||
    schema.shape.pages.shape.texts.safeParse({
      ...snap.data.pages.texts,
      ...draft,
    }).success;
  const canPublish = hasDrafts && pagesValid;
  async function login(token: string) {
    if (!token || window.top !== window.self) return;
    lock(true);
    report("");
    try {
      const client = github(token);
      const snapshot = await client.read();
      set(snapshot);
      connect(client);
      try {
        const previous = sessionStorage.getItem(publicationKey);
        if (previous && /^[a-f0-9]{40}$/.test(previous)) track(previous);
      } catch {
        // Storage is optional.
      }
      if (!remember(token))
        report(
          "Хранилище вкладки недоступно. После обновления потребуется войти снова.",
        );
    } catch (error) {
      remember();
      report(explain(error));
    } finally {
      lock(false);
    }
  }
  useEffect(() => {
    let token;
    try {
      token = sessionStorage.getItem(tokenKey);
    } catch {
      return;
    }
    if (!token) return;
    const timer = window.setTimeout(() => void login(token), 0);
    return () => window.clearTimeout(timer);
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
    if (!git || !publication) return;
    let live = true;
    let pending = false;
    const poll = async () => {
      if (document.hidden || pending || !live) return;
      pending = true;
      try {
        const result = await git.get(publication);
        if (!live) return;
        show(result);
        if (
          [
            "Ошибка публикации",
            "Публикация отменена",
            "Изменения опубликованы на сайте",
            "Заменено новой версией",
          ].includes(result)
        ) {
          clearInterval(timer);
          try {
            sessionStorage.removeItem(publicationKey);
          } catch {
            /* Storage is optional. */
          }
        }
      } catch {
        if (live)
          show("Сохранено в Git · статус недоступен, повторяем проверку");
      } finally {
        pending = false;
      }
    };
    const timer = setInterval(poll, 6000);
    void poll();
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [publication, git]);
  useEffect(() => {
    if (!snap) return;
    const texts = { ...snap.data.pages.texts, ...draft };
    const preview: Content = {
      pages: { schemaVersion: 1, texts },
      events: eventsDraft ?? snap.data.events,
      media: mediaDraft ?? snap.data.media,
    };
    function send() {
      frame.current?.contentWindow?.postMessage(
        {
          cms: true,
          edit,
          data: preview,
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
      if (typeof e.data?.navigate === "string") {
        const target = routes.find((route) => asset(route) === e.data.navigate);
        if (target) go(target);
        return;
      }
      const key: Field = e.data?.field;
      const value = e.data?.value;
      if (!edit || !Object.hasOwn(fields, key) || typeof value !== "string")
        return;
      update((prev) => {
        const next = { ...prev, [key]: value };
        if (value === snap?.data.pages.texts[key]) delete next[key];
        return next;
      });
    }
    send();
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [snap, draft, eventsDraft, mediaDraft, edit, tab, page]);
  function reset() {
    update({});
    setEventsDraft(undefined);
    setMediaDraft(undefined);
    setEditing(false);
  }
  function publishAll() {
    if (!snap || !canPublish) return;
    const files: Record<string, string> = {};
    const value: Record<string, unknown> = {};
    if (pagesChanged) value.pages = draft;
    if (eventsChanged && eventsDraft) {
      value.events = {
        ...eventsDraft,
        events: eventsDraft.events.map((show) => ({
          ...show,
          images: show.images.map((img) => stage(img, files)),
        })),
      };
    }
    if (mediaChanged && mediaDraft) {
      value.media = {
        ...mediaDraft,
        videos: mediaDraft.videos.map((v) => ({
          ...v,
          image: v.image && stage(v.image, files),
        })),
        photos: mediaDraft.photos.map((p) => ({
          ...p,
          image: stage(p.image, files),
        })),
      };
    }
    void save(
      "PUT",
      "all",
      value,
      Object.keys(files).length ? files : undefined,
    );
  }
  const save: Save = async (method, path, value, file) => {
    if (!git || !snap || busy) return;
    lock(true);
    track("");
    show("");
    report("");
    try {
      const next = await git.save(
        '"' + snap.sha + '"',
        method,
        path,
        typeof file === "string"
          ? { value, file }
          : file
            ? { value, files: file }
            : { value },
      );
      set(next);
      reset();
      track(next.sha);
      show("Сохранено в Git · ждём запуска GitHub Actions");
      try {
        sessionStorage.setItem(publicationKey, next.sha);
      } catch {
        /* Keep polling in memory. */
      }
    } catch (e) {
      report(explain(e));
    } finally {
      lock(false);
    }
  };
  if (!git)
    return (
      <div className="cms login">
        <div className="mast">
          <div className="wrap bar">
            <Brand />
          </div>
        </div>
        <div className="wrap entrance">
          <form
            autoComplete="off"
            onSubmit={(e) => {
              e.preventDefault();
              if (busy) return;
              const form = e.currentTarget;
              const token = form.querySelector("input")?.value.trim();
              form.reset();
              if (token) void login(token);
            }}
          >
            <h1>Редактор сайта</h1>
            <p>
              Войдите, чтобы изменить текст, обновить афишу или добавить
              фотографии.
            </p>
            <label>
              Токен GitHub
              <input
                type="password"
                autoComplete="off"
                required
                disabled={busy}
              />
            </label>
            <small>
              Репозиторий {repository}. Токен сохранится до выхода или закрытия
              вкладки. Нужны права Contents на чтение и запись, Actions на
              чтение.
            </small>
            <button className="save" disabled={busy}>
              {busy ? "Подключение…" : "Войти"}
            </button>
            <div role="status">{message}</div>
          </form>
          <div
            className="sculpture"
            aria-hidden="true"
            style={{
              backgroundImage: `url("${asset("/images/statue.webp")}")`,
            }}
          />
        </div>
      </div>
    );
  return (
    <div className="cms">
      <div className="mast">
        <div className="wrap bar">
          <Brand />
          <span className="editor-name">Редактор сайта</span>
          <nav aria-label="Разделы редактора">
            {["Страницы", "Афиша", "Медиа"].map((t) => (
              <button
                key={t}
                aria-pressed={tab === t}
                disabled={busy}
                onClick={() => {
                  if (
                    t !== tab &&
                    (!editing ||
                      confirm("Сбросить несохранённые изменения в форме?"))
                  ) {
                    setEditing(false);
                    select(t);
                    history.replaceState(
                      null,
                      "",
                      asset(t === "Медиа" ? "/admin/media/" : "/admin/"),
                    );
                  }
                }}
              >
                {t}
              </button>
            ))}
          </nav>
          <button
            disabled={busy}
            onClick={() => {
              if (
                !changed ||
                confirm("Выйти и сбросить несохранённые изменения?")
              ) {
                remember();
                connect(undefined);
                set(undefined);
                reset();
                go("/");
                mode(true);
                narrow(false);
                select("Страницы");
                history.replaceState(null, "", asset("/admin/"));
                track("");
                show("");
                report("");
              }
            }}
          >
            Выйти
          </button>
        </div>
      </div>
      <div className={tab === "Страницы" ? "desk pages" : "wrap desk"}>
        <div className="workspace-heading">
          <div>
            <h1>
              {tab === "Страницы"
                ? "Тексты сайта"
                : tab === "Афиша"
                  ? "Афиша концертов"
                  : "Видео и фотографии"}
            </h1>
            <p>
              {tab === "Страницы"
                ? edit
                  ? "Нажмите на текст прямо на странице и начните печатать. Esc отменяет текущую правку."
                  : "Так посетители увидят страницу после публикации."
                : tab === "Афиша"
                  ? "Выберите концерт или добавьте выступление в афишу."
                  : "Добавляйте материалы и меняйте порядок их показа на сайте."}
            </p>
          </div>
          <div className="publish-panel">
            <small role="status">
              {editing
                ? "Сохраните правки в форме"
                : !pagesValid
                  ? "Проверьте поля на страницах"
                  : hasDrafts
                    ? "Есть неопубликованные изменения"
                    : "Нет новых изменений"}
            </small>
            {hasDrafts && (
              <button
                disabled={busy || editing}
                onClick={() => {
                  if (
                    confirm(
                      "Отменить неопубликованные изменения во всех разделах?",
                    )
                  )
                    reset();
                }}
              >
                Отменить всё
              </button>
            )}
            <button
              className="save"
              disabled={busy || editing || !canPublish}
              onClick={publishAll}
            >
              {busy ? "Публикация…" : "Опубликовать"}
            </button>
          </div>
        </div>
        <div role="status">
          {status && publication && (
            <>
              {status} ·{" "}
              <a
                href={
                  "https://github.com/" +
                  repository +
                  "/commit/" +
                  publication +
                  "/checks"
                }
                target="_blank"
                rel="noreferrer"
              >
                GitHub Actions ↗
              </a>
            </>
          )}{" "}
          {message}{" "}
          {message && (
            <a href={asset("/admin/")} target="_blank" rel="noreferrer">
              Открыть редактор заново
            </a>
          )}
        </div>
        {snap && (
          <Context.Provider
            value={{
              data: {
                pages: {
                  schemaVersion: 1,
                  texts: { ...snap.data.pages.texts, ...draft },
                },
                events: eventsDraft ?? snap.data.events,
                media: mediaDraft ?? snap.data.media,
              },
              now: 0,
            }}
          >
            <fieldset key={snap.sha + tab} disabled={busy}>
              {tab === "Страницы" && (
                <>
                  <div className="editor-tools">
                    <label>
                      Страница
                      <select
                        aria-label="Страница"
                        value={page}
                        onChange={(e) => {
                          go(e.target.value);
                        }}
                      >
                        {routes.map((p, i) => (
                          <option key={p} value={p}>
                            {["Главная", "Концерты", "Медиа", "Контакты"][i]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Режим
                      <select
                        aria-label="Режим"
                        value={edit ? "edit" : "view"}
                        onChange={(e) => mode(e.target.value === "edit")}
                      >
                        <option value="edit">Редактирование</option>
                        <option value="view">Просмотр</option>
                      </select>
                    </label>
                    <label>
                      Экран
                      <select
                        aria-label="Экран"
                        value={mobile ? "phone" : "full"}
                        onChange={(e) => narrow(e.target.value === "phone")}
                      >
                        <option value="full">Во всю ширину</option>
                        <option value="phone">Телефон</option>
                      </select>
                    </label>
                  </div>
                  {edit && page === "/contacts/" && (
                    <details className="contact-settings">
                      <summary>Контактные данные и соцсети</summary>
                      <small>
                        Пустые поля скрыты. Ссылки на соцсети меняются на всём
                        сайте.
                      </small>
                      <div>
                        {contactInputs.map(([key, label, hint]) => {
                          const value =
                            draft[key] ?? snap.data.pages.texts[key];
                          const invalid = !fields[key].safeParse(value).success;
                          return (
                            <label key={key}>
                              {label}
                              <input
                                value={value}
                                placeholder={hint}
                                aria-invalid={invalid}
                                onChange={(event) => {
                                  const text = event.target.value.trimStart();
                                  update((prev) => {
                                    const next = { ...prev, [key]: text };
                                    if (text === snap.data.pages.texts[key])
                                      delete next[key];
                                    return next;
                                  });
                                }}
                              />
                              {invalid && (
                                <small>Проверьте формат — {hint}</small>
                              )}
                            </label>
                          );
                        })}
                      </div>
                    </details>
                  )}
                  <iframe
                    ref={frame}
                    title="Страница сайта"
                    src={asset(page)}
                    style={{ width: mobile ? 390 : "100%" }}
                  />
                </>
              )}
              {tab === "Афиша" && (
                <Events
                  videos={(mediaDraft ?? snap.data.media).videos}
                  draft={eventsDraft ?? snap.data.events}
                  onDraft={setEventsDraft}
                  dirty={setEditing}
                />
              )}
              {tab === "Медиа" && (
                <Media
                  draft={mediaDraft ?? snap.data.media}
                  onDraft={setMediaDraft}
                  dirty={setEditing}
                />
              )}
            </fieldset>
          </Context.Provider>
        )}
      </div>
    </div>
  );
}
