"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { Cover } from "./cover";
import "./hero.css";

function ramp(p: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (p - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function Hero() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const promo = useRef<HTMLDivElement>(null);
  const aperture = useRef<SVGPathElement>(null);

  useEffect(() => {
    const root = track.current,
      frame = stage.current,
      post = promo.current,
      hole = aperture.current;
    if (!root || !frame || !post || !hole) return;
    const skip = frame.querySelector("a");
    const image = post.querySelector("img");
    if (!skip || !image) return;
    const pointer = window.matchMedia("(pointer: fine)");
    let drift = 0;
    const query = new URLSearchParams(location.search);
    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce), (max-height: 479px)",
    );
    const assets = Array.from(root.querySelectorAll("img"));
    let raf = 0,
      disposed = false,
      active = false;
    const setup = () => {
      active =
        !reduced.matches &&
        !query.has("reducedMotion") &&
        assets.every((img) => img.complete && img.naturalWidth > 0);
      root.classList.toggle("moving", active);
      if (!active) {
        post.inert = false;
        frame.classList.remove("through");
        skip.inert = false;
        frame.removeAttribute("style");
      }
      render();
    };
    const render = () => {
      raf = 0;
      if (!active) return;
      const { width: w, height: h } = frame.getBoundingClientRect();
      const distance = root.offsetHeight - h;
      const p = Math.min(
        1,
        Math.max(0, -root.getBoundingClientRect().top / distance),
      );
      const style = frame.style;
      const dx = drift * (1 - ramp(p, 0, 0.24));
      style.setProperty("--drift", dx + "px");
      const approach = ramp(p, 0, 0.55);
      const reveal = ramp(p, 0.54, 0.88);
      const base = Math.max(w, (h * 16) / 9);
      // Position of the original emblem and its lower opening in the 1680×945 plate.
      const initial = Math.min((base * 608) / 946 / 1.25, w * 1.32);
      const travel = ramp(p, 0.14, 0.52);
      const y = h / 2 + (base * 29.5) / 1680 + (initial * 114) / 1344;
      const center = y + (h / 2 - y) * travel;
      const endScale = Math.max(w / 36, h / 60);
      const scale =
        (initial / 1344) *
        (1 + 0.85 * approach) *
        Math.pow(
          Math.max(1, endScale / ((initial / 1344) * 1.85)),
          ramp(p, 0.29, 0.68),
        );
      hole.setAttribute(
        "transform",
        `translate(${w / 2 + dx} ${center}) scale(${scale})`,
      );
      style.setProperty(
        "--emblem",
        `translate(-50%,-65.079365%) scale(${scale})`,
      );
      style.setProperty("--center", center + "px");
      style.setProperty("--far", String(1 + 0.18 * approach));
      style.setProperty("--near", String(1 + 0.34 * approach));
      style.setProperty("--arrow", String(1 - ramp(p, 0, 0.2)));
      style.setProperty("--window", String(ramp(p, 0.22, 0.46)));
      style.setProperty("--text", String(ramp(p, 0.85, 1)));

      const zoom = Math.max(w / image.offsetWidth, h / image.offsetHeight, 1.6);
      style.setProperty(
        "--poster",
        `translate(${(0.5 - 0.76) * image.offsetWidth * zoom * (1 - reveal)}px,${(h / 2 - image.offsetTop - image.offsetHeight / 2) * (1 - reveal)}px) scale(${1 + (zoom - 1) * (1 - reveal)})`,
      );
      frame.classList.toggle("through", p >= 0.68);
      post.inert = p < 0.85;

      skip.inert = p >= 0.2;
      if (p >= 0.2 && skip === document.activeElement) skip.blur();
    };
    function onPointer(e: PointerEvent) {
      if (
        !active ||
        !pointer.matches ||
        window.scrollY > innerHeight * 0.3 ||
        query.has("screenshot")
      )
        return;
      drift = (e.clientX / innerWidth - 0.5) * 10;
      schedule();
    }
    function schedule() {
      if (!raf && active) raf = requestAnimationFrame(render);
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(frame);
    resize.observe(post);
    reduced.addEventListener("change", setup);
    window.addEventListener("pointermove", onPointer);
    window.addEventListener("scroll", schedule, { passive: true });
    Promise.all(assets.map((img) => img.decode().catch(() => {}))).then(
      async () => {
        if (disposed) return;
        setup();
        if (query.has("screenshot") || query.has("p")) {
          await document.fonts.ready;
          if (disposed) return;
          const p = Math.min(1, Math.max(0, Number(query.get("p")) || 0));
          if (active)
            window.scrollTo(0, (root.offsetHeight - frame.offsetHeight) * p);
          else if (p >= 0.5) post.scrollIntoView();
          render();
          requestAnimationFrame(() =>
            requestAnimationFrame(() => {
              if (!disposed) document.body.id = "screenshot-ready";
            }),
          );
        }
      },
    );
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      resize.disconnect();
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("scroll", schedule);
      reduced.removeEventListener("change", setup);
      document.body.removeAttribute("id");
    };
  }, []);

  return (
    <div className="track" ref={track}>
      <div className="stage" ref={stage}>
        <div className="opening">
          <Image
            className="static"
            src="/images/hero.png"
            alt=""
            fill
            preload
          />
          <div className="layers">
            <Image
              className="wings"
              src="/images/plate.webp"
              alt=""
              fill
              loading="eager"
            />
            <Image
              className="angel"
              src="/images/plate.webp"
              alt=""
              fill
              loading="eager"
            />
          </div>
          <a
            href="#release"
            className="skip"
            aria-label="К следующему разделу"
            onClick={(e) => {
              if (!track.current?.classList.contains("moving")) return;
              e.preventDefault();
              const root = track.current;
              window.scrollTo({
                top:
                  root.getBoundingClientRect().bottom +
                  window.scrollY -
                  stage.current!.offsetHeight,
                behavior: "instant",
              });
              if (promo.current) {
                promo.current.inert = false;
                promo.current.focus({ preventScroll: true });
              }
            }}
          >
            <svg width="36" height="36" viewBox="0 0 36 36" aria-hidden="true">
              <path
                d="M8 13L18 23L28 13"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              />
            </svg>
          </a>
        </div>
        <svg width="0" height="0" className="mask" aria-hidden="true">
          <defs>
            <clipPath id="opening">
              {/* Outline sampled from the central negative space in logo.png around (672,492). */}
              <path
                ref={aperture}
                d="M0 -76 L5 -72 3 -68 16 -64 3 -60 4 -56 16 -48 20 -32 23 -24 22 -16 26 -4 27 24 15 36 12 44 16 60 14 72 10 84 0 100 -10 84 -14 72 -16 60 -12 44 -15 36 -27 24 -26 -4 -22 -16 -23 -24 -20 -32 -16 -48 -4 -56 -3 -60 -16 -64 -3 -68 -5 -72 Z"
              />
            </clipPath>
          </defs>
        </svg>
        <div className="release" ref={promo} id="release" tabIndex={-1}>
          <div className="feature">
            <Link href="/media#prosti">
              <Cover />
            </Link>
            <div className="intro">
              <p>
                🤍 Йоу, нефоры и нефорята!
                <br />
                Ловите «Прости» со ЗлатРокФеста 2026
              </p>
              <Link href="/media#prosti">Все видео →</Link>
            </div>
          </div>
        </div>
        <Image
          className="mark"
          src="/images/mark.png"
          width={1344}
          height={756}
          alt=""
          loading="eager"
        />
      </div>
    </div>
  );
}
