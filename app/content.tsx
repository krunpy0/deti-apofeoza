"use client";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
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
export function Text({
  name,
  editable = true,
}: {
  name: keyof typeof fields;
  editable?: boolean;
}) {
  const { data, edit } = useContent();
  const text = data.pages.texts[name];
  const ref = useRef<HTMLSpanElement>(null);
  const original = useRef(text);
  // Let the browser manage the selection while typing.
  useLayoutEffect(() => {
    const el = ref.current;
    if (edit && el && document.activeElement !== el && el.textContent !== text)
      el.textContent = text;
  }, [edit, text]);

  function send(value: string) {
    parent.postMessage({ field: name, value }, location.origin);
  }

  if (!edit || !editable)
    return (
      <span key="view" data-field={name} style={{ whiteSpace: "pre-line" }}>
        {text}
      </span>
    );
  return (
    <span
      key="edit"
      ref={ref}
      data-field={name}
      contentEditable="plaintext-only"
      style={{ whiteSpace: "pre-wrap" }}
      onFocus={(e) => {
        original.current = e.currentTarget.textContent;
      }}
      onInput={(e) => send(e.currentTarget.textContent)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Escape") {
          e.preventDefault();
          e.currentTarget.textContent = original.current;
          send(original.current);
          e.currentTarget.blur();
        } else if (
          e.key === "Enter" &&
          !["home.body", "contacts.body", "contacts.press"].includes(name)
        ) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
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
    if (!preview) return;
    const editing = preview.edit;
    function click(e: MouseEvent | KeyboardEvent) {
      if (e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " ")
        return;
      if (!(e.target instanceof Element)) return;
      const link = e.target.closest<HTMLAnchorElement>("nav a, a.brand");
      if (
        link &&
        link.origin === location.origin &&
        link.pathname !== location.pathname
      ) {
        if (e instanceof KeyboardEvent && e.key !== "Enter") return;
        e.preventDefault();
        e.stopPropagation();
        parent.postMessage({ navigate: link.pathname }, location.origin);
        return;
      }
      if (!editing) return;
      const el = e.target.closest<HTMLElement>("[data-field]");
      if (el && e instanceof KeyboardEvent) return;
      if (el || e.target.closest("a")) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    if (editing) document.body.classList.add("editing");
    document.addEventListener("click", click, true);
    document.addEventListener("keydown", click, true);
    return () => {
      document.body.classList.remove("editing");
      document.removeEventListener("click", click, true);
      document.removeEventListener("keydown", click, true);
    };
  }, [preview]);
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
