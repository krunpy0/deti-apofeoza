import type { Content } from "../content/model";
export type Snapshot = { data: Content; sha: string };
export type Save = (
  method: string,
  path: string,
  value: unknown,
  file?: string | Record<string, string>,
) => Promise<void>;
export type Panel = { data: Content; save: Save; dirty: (v: boolean) => void };

export function explain(error: unknown) {
  if (error instanceof Response && error.status === 409)
    return "Версия изменилась. Откройте редактор в новой вкладке и перенесите правки.";
  if (
    (error instanceof Response && error.status === 400) ||
    (error instanceof Error && error.name === "ZodError")
  )
    return "Проверьте поля и изображение.";
  if (error instanceof Error && error.constructor === Error)
    return error.message;
  return "Ошибка связи с GitHub. Перед повтором проверьте версию в репозитории.";
}
