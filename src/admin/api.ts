import type { Content } from "../content/model";
export type Snapshot = { data: Content; sha: string };
export type Save = (
  method: string,
  path: string,
  value: unknown,
  file?: string,
) => Promise<void>;
export type Panel = { data: Content; save: Save; dirty: (v: boolean) => void };
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch("/api/v1/" + path, {
    ...init,
    redirect: "manual",
    cache: "no-store",
  });
  if (res.status === 409)
    throw Error(
      "Версия изменилась. Сравните с сайтом в новой вкладке перед повтором.",
    );
  if (res.status === 429)
    throw Error("Слишком много запросов. Повторите через минуту.");
  if (
    !res.status ||
    [401, 403].includes(res.status) ||
    res.headers.get("content-type")?.includes("text/html")
  )
    throw Error("Войдите заново в соседней вкладке.");
  if (!res.ok)
    throw Error(
      res.status === 400
        ? "Проверьте поля и изображение."
        : "Не удалось подтвердить сохранение. Проверьте версию в соседней вкладке.",
    );
  return res.json();
}
