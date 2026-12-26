import { useState } from "react";
import type { Show } from "../content/model";
export type Picture = Show["images"][number];
export function Field({
  label,
  value,
  on,
  long = false,
  type = "text",
}: {
  label: string;
  value: string;
  on: (s: string) => void;
  long?: boolean;
  type?: string;
}) {
  return (
    <label>
      {label}
      {long ? (
        <textarea rows={4} value={value} onChange={(e) => on(e.target.value)} />
      ) : (
        <input type={type} value={value} onChange={(e) => on(e.target.value)} />
      )}
    </label>
  );
}
export function Upload({
  on,
  label = "Изображение · JPG, PNG или WebP",
}: {
  on: (i: Picture) => void;
  label?: string;
}) {
  const [error, set] = useState("");
  return (
    <label>
      {label}
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={async (e) => {
          const input = e.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          set("Обработка…");
          try {
            if (
              !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
              file.size > 25000000
            )
              throw Error();
            const bitmap = await createImageBitmap(file);
            const canvas = document.createElement("canvas");
            const scale = Math.min(
              1,
              2000 / Math.max(bitmap.width, bitmap.height),
            );
            canvas.width = Math.max(1, Math.round(bitmap.width * scale));
            canvas.height = Math.max(1, Math.round(bitmap.height * scale));
            const ctx = canvas.getContext("2d", { alpha: false })!;
            ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
            bitmap.close();
            for (const q of [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) {
              const src = canvas.toDataURL("image/webp", q);
              if (
                src.startsWith("data:image/webp;") &&
                atob(src.split(",")[1]).length <= 512000
              ) {
                on({
                  id: crypto.randomUUID(),
                  src,
                  width: canvas.width,
                  height: canvas.height,
                  alt: "",
                });
                input.value = "";
                set("");
                return;
              }
            }
            throw Error();
          } catch {
            input.value = "";
            set(
              "Не удалось обработать файл. Выберите снимок до 25 МБ или уменьшите разрешение.",
            );
          }
        }}
      />
      <span role="status">{error}</span>
    </label>
  );
}
export function encode(i: Picture) {
  return i.src.startsWith("data:") ? { ...i, src: "upload" } : i;
}
export function stage(i: Picture, files: Record<string, string>) {
  if (!i.src.startsWith("data:")) return i;
  files[i.id] = i.src.split(",")[1];
  return { ...i, src: "upload" };
}
export function Actions({
  valid,
  cancel,
  submit,
  remove,
}: {
  valid: boolean;
  cancel: () => void;
  submit: () => void;
  remove?: () => void;
}) {
  return (
    <div className="bar">
      <button onClick={cancel}>Отменить</button>
      {remove && (
        <button
          onClick={() => {
            if (confirm("Удалить запись с сайта?")) remove();
          }}
        >
          Удалить
        </button>
      )}
      <button className="save" disabled={!valid} onClick={submit}>
        Сохранить в черновик
      </button>
    </div>
  );
}
