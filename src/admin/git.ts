import { asset, schema } from "../content/model";
import { check, change } from "./change";
export const repository =
  process.env.NEXT_PUBLIC_GITHUB_REPOSITORY || "krunpy0/deti-apofeoza";
export function github(token: string) {
  async function api(path: string, body?: object, method = "POST") {
    const res = await fetch(
      "https://api.github.com/repos/" + repository + "/" + path,
      {
        cache: "no-store",
        redirect: "error",
        credentials: "omit",
        method: body ? method : "GET",
        headers: {
          Authorization: "Bearer " + token,

          "Content-Type": "application/json",
        },
        body: body ? JSON.stringify(body) : undefined,
      },
    );
    if (!res.ok) {
      if (res.status === 401) throw Error("Токен недействителен или истёк.");
      if (
        res.status === 429 ||
        res.headers.get("x-ratelimit-remaining") === "0"
      )
        throw Error("Лимит запросов GitHub исчерпан. Повторите позже.");
      if ([403, 404].includes(res.status))
        throw Error(
          "Проверьте доступ токена к репозиторию и права на запись в main.",
        );
      check(
        res.status !== 409 && !(res.status === 422 && method === "PATCH"),
        409,
      );
      check(false, 502);
    }
    return res.json();
  }
  async function head() {
    return api("commits/main");
  }
  async function read(match?: string) {
    const { sha, commit } = await head();
    if (match !== undefined) check(match === '"' + sha + '"', 409);
    const docs = await Promise.all(
      ["pages", "media", "events"].map(async (k) => {
        const { content } = await api(
          "contents/content/" + k + ".json?ref=" + sha,
        );
        return [
          k,
          JSON.parse(
            new TextDecoder().decode(
              Uint8Array.from(atob(content), (x) => x.charCodeAt(0)),
            ),
          ),
        ];
      }),
    );
    return {
      sha,
      tree: commit.tree.sha,
      data: schema.parse(Object.fromEntries(docs)),
    };
  }
  async function save(
    revision: string,
    method: string,
    path: string,
    input: unknown,
  ) {
    const current = await read(revision);
    const { data, sections, uploads } = await change(
      current.data,
      method,
      path,
      input,
    );
    const entry = { mode: "100644", type: "blob" };
    const tree: object[] = sections.map((section) => ({
      ...entry,
      path: "content/" + section + ".json",
      content: JSON.stringify(data[section], null, 2) + "\n",
    }));
    for (const upload of uploads) {
      const blob = await api("git/blobs", {
        content: upload.content,
        encoding: "base64",
      });
      tree.push({ ...entry, path: upload.path, sha: blob.sha });
    }
    const root = await api("git/trees", { base_tree: current.tree, tree });
    const { sha } = await api("git/commits", {
      message: "CMS: " + sections.join(", "),
      tree: root.sha,
      parents: [current.sha],
    });
    try {
      await api("git/refs/heads/main", { sha, force: false }, "PATCH");
    } catch (error) {
      if ((await head()).sha !== sha) throw error;
    }
    return { sha, data };
  }
  async function get(id: string) {
    check(/^[a-f0-9]{40}$/.test(id));
    if ((await head()).sha !== id) return "Заменено новой версией";
    const run = (
      await api(
        "actions/workflows/pages.yml/runs?event=push&branch=main&head_sha=" +
          id,
      )
    ).workflow_runs[0];
    if (!run) return "Сохранено в Git · ждём запуска GitHub Actions";
    if (run.status === "completed") {
      if (run.conclusion === "cancelled") return "Публикация отменена";
      if (run.conclusion !== "success") return "Ошибка публикации";
      const response = await fetch(asset("/revision.txt") + "?v=" + id, {
        cache: "no-store",
        credentials: "omit",
      });
      if (!response.ok && response.status !== 404) throw Error();
      return response.ok && (await response.text()).trim() === id
        ? "Изменения опубликованы на сайте"
        : "GitHub Pages обновлён · проверяем версию сайта";
    }
    if (run.status !== "in_progress") return "В очереди GitHub Actions";
    const { jobs } = await api("actions/runs/" + run.id + "/jobs");
    const deploy = jobs.find((job: { name: string }) => job.name === "deploy");
    if (deploy)
      return deploy.status === "waiting"
        ? "Ожидаем подтверждения публикации"
        : "Публикуем на GitHub Pages";
    const build = jobs.find((job: { name: string }) => job.name === "build");
    const step = build?.steps?.find(
      (item: { status: string }) => item.status === "in_progress",
    );
    switch (step?.name) {
      case "Run npm ci":
        return "Устанавливаем зависимости";
      case "Run npm run validate":
        return "Проверяем содержимое сайта";
      case "Run npm test":
      case "Run npm run lint":
        return "Запускаем проверки";
      case "Run node tests/export.mjs":
        return "Проверяем готовый сайт";
      case "Run actions/upload-pages-artifact@v3":
        return "Загружаем сборку";
      default:
        return "Собираем сайт";
    }
  }
  return { read, save, get };
}
