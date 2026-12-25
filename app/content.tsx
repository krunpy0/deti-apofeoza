"use client";
import { createContext, useContext, useEffect, useState } from "react";
import type { Content, fields } from "../src/content/model";
export const Context = createContext<{
  data: Content;
  now: number;
  edit?: boolean;
} | null>(null);
export function useContent() {
  const c = useContext(Context);
  if (!c) throw Error("Missing content");
  return c;
}
export function Text({ name }: { name: keyof typeof fields }) {
  return (
    <span
      data-field={name}
      tabIndex={useContent().edit ? 0 : undefined}
      style={{ whiteSpace: "pre-line" }}
    >
      {useContent().data.pages.texts[name]}
    </span>
  );
}
export function Provider({
  value,
  children,
}: {
  value: { data: Content; now: number };
  children: React.ReactNode;
}) {
  const [preview, set] = useState<{ data: Content; edit: boolean }>();
  useEffect(() => {
    if (parent === window) return;
    function receive(e: MessageEvent) {
      if (e.source === parent && e.origin === location.origin && e.data?.cms)
        set(e.data);
    }
    window.addEventListener("message", receive);
    parent.postMessage({ ready: true }, location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);
  useEffect(() => {
    if (!preview?.edit) return;
    function click(e: MouseEvent | KeyboardEvent) {
      if (e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " ")
        return;
      if (!(e.target instanceof Element)) return;
      const el = e.target.closest<HTMLElement>("[data-field]");
      if (el || e.target.closest("a")) {
        e.preventDefault();
        e.stopPropagation();
      }
      if (el) parent.postMessage({ field: el.dataset.field }, location.origin);
    }
    document.body.classList.add("editing");
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", click, true);
    return () => {
      document.body.classList.remove("editing");
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", click, true);
    };
  }, [preview?.edit]);
  return (
    <Context.Provider
      value={{
        ...value,
        data: preview?.data ?? value.data,
        edit: preview?.edit,
      }}
    >
      {children}
    </Context.Provider>
  );
}
