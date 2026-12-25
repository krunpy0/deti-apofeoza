"use client";
import { createContext, useContext } from "react";
import type { Content, fields } from "../src/content/model";
export const Context = createContext<{ data: Content; now: number } | null>(
  null,
);
export function useContent() {
  const c = useContext(Context);
  if (!c) throw Error("Missing content");
  return c;
}
export function Text({ name }: { name: keyof typeof fields }) {
  return (
    <span data-field={name} style={{ whiteSpace: "pre-line" }}>
      {useContent().data.pages.texts[name]}
    </span>
  );
}
export const Provider=Context.Provider;
