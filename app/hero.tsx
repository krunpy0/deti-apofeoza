"use client";

import { Text, useContent } from "./content";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Cover } from "./cover";
import "./hero.css";

function ramp(p: number, start: number, end: number) {
  const t = Math.min(1, Math.max(0, (p - start) / (end - start)));
  return t * t * (3 - 2 * t);
}

export function Hero() {
  const { media } = useContent().data;
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const promo = useRef<HTMLDivElement>(null);
  const aperture = useRef<SVGPathElement>(null);
  const [showBackground, setShowBackground] = useState(false);

  useEffect(() => {
    const root = track.current,
      frame = stage.current,
      post = promo.current,
      hole = aperture.current;
    if (!root || !frame || !post || !hole) return;
    const skip = frame.querySelector("a");
    const image = post.querySelector(".video");
    if (!skip || !image) return;
    const pointer = window.matchMedia("(pointer: fine)");
    let drift = 0;
    const query = new URLSearchParams(location.search);
    const preview = query.has("screenshot") || query.has("p");
    let progress = 0;
    let lastFrame = 0;
    let lastTouchMove = -Infinity;
    let releaseStop: "off" | "armed" | "holding" = "off";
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
        frame.classList.remove("entering");
        setShowBackground(false);
        post.inert = false;
        frame.classList.remove("through");
        skip.inert = false;
        frame.removeAttribute("style");
      }
      render();
    };
    const render = (now = 0) => {
      raf = 0;
      if (!active) return;
      const { width: w, height: h, top } = frame.getBoundingClientRect();
      const distance = root.offsetHeight - h;
      const scrolled = -root.getBoundingClientRect().top;
      const target = Math.min(1, Math.max(0, scrolled / distance));
      // A fast swipe can cross much of the scene between two frames.
      const swipe = !pointer.matches && w <= 767 && now - lastTouchMove < 1200;
      if (swipe && releaseStop === "armed" && scrolled > distance) {
        releaseStop = progress < 0.98 || scrolled - distance > 12 ? "holding" : "off";
      }
      if (swipe && releaseStop === "holding" && scrolled > distance) {
        // Cancel this fling at the last sticky frame. A new gesture can continue.
        lastTouchMove = now;
        window.scrollTo({
          top: window.scrollY - scrolled + distance,
          behavior: "instant",
        });
      }
      const delta = target - progress;
      const elapsed = lastFrame ? Math.min(now - lastFrame, 32) : 16;
      if (now && !preview && swipe && delta > elapsed / 650) {
        // Only fast forward swipes need a speed limit, even past the sticky end.
        progress += elapsed / 650;
        lastFrame = now;
        schedule();
      } else if (
        now &&
        !preview &&
        !swipe &&
        target > 0 &&
        target < 1 &&
        Math.abs(delta) > 0.0002 &&
        Math.abs(delta) < 0.22
      ) {
        progress += delta * (1 - Math.exp(-elapsed / 58));
        lastFrame = now;
        schedule();
      } else {
        progress = target;
        lastFrame = 0;
      }
      const p = progress;
      const box = image.getBoundingClientRect();
      const style = frame.style;
      if (p > 0) frame.classList.remove("entering");
      const dx = drift * (1 - ramp(p, 0, 0.24));
      style.setProperty("--drift", dx + "px");
      const approach = 0.36 * ramp(p, 0, 0.2) + 0.64 * ramp(p, 0.12, 0.54);
      const unfold = ramp(p, 0.13, 0.36);
      const isolate = ramp(p, 0.33, 0.56);
      const flight = ramp(p, 0.51, 0.75);
      const base = Math.max(w, (h * 16) / 9);
      // Position of the original emblem and its lower opening in the 1680×945 plate.
      const initial = Math.min((base * 608) / 946 / 1.25, w * 1.32);
      const travel = ramp(p, 0.32, 0.61);
      const initialY = h / 2 + (base * 29.5) / 1680 + (initial * 114) / 1344;
      const center = initialY + (h / 2 - initialY) * travel;
      const endScale = Math.max(w / 36, h / 60);
      const nearScale =
        (initial / 1344) * (1 + 0.24 * approach + 1.12 * isolate);
      const scale = nearScale * Math.pow(endScale / nearScale, flight);
      hole.setAttribute(
        "transform",
        `translate(${w / 2 + dx} ${center}) scale(${scale})`,
      );
      style.setProperty(
        "--emblem",
        `translate(-50%,-65.079365%) scale(${scale})`,
      );
      style.setProperty("--center", center + "px");
      style.setProperty("--spread", String(approach));
      // The wing tips rise first, then ease back as the camera passes the mark.
      const lift = ramp(p, 0.13, 0.31) - 0.42 * ramp(p, 0.31, 0.48);
      style.setProperty("--lift", String(lift));
      style.setProperty("--unfold", String(unfold));
      style.setProperty("--light", String(unfold * (1 - isolate)));
      style.setProperty("--scene", String(0.7 * (1 - isolate)));
      style.setProperty(
        "--brightness",
        String((0.7 + 0.23 * isolate) * (1 - ramp(p, 0.49, 0.68))),
      );
      style.setProperty("--arrow", String(1 - ramp(p, 0, 0.1)));
      style.setProperty("--window", String(ramp(p, 0.48, 0.65)));
      style.setProperty("--play", String(ramp(p, 0.89, 0.96)));
      style.setProperty("--text", String(ramp(p, 0.91, 0.99)));
      style.setProperty("--more", String(ramp(p, 0.94, 1)));

      // Measure the untransformed link. The same image fills the stage, then
      // settles back into this rectangle without swapping sources.
      const cover = Math.max(w / box.width, h / box.height);
      // Overlap both eases so the poster keeps moving through fullscreen.
      const focus = 1 - ramp(p, 0.61, 0.81);
      const settle = ramp(p, 0.74, 0.92);
      // The singer is 76% across the photo. Start with their position at
      // the aperture and interpolate to a crop that covers the whole stage.
      const closeup = Math.max(cover * 1.14, w / (0.48 * box.width));
      const zoom = cover + (closeup - cover) * focus;
      const overflow = Math.max(0, box.width * cover - w);
      const widePan = Math.min(0.26 * box.width * cover, overflow / 2);
      const pan = widePan + (0.26 * box.width * closeup - widePan) * focus;
      // Top alignment keeps the singer below the menu on ultrawide screens.
      const offsetY =
        (box.height * zoom) / 2 - (box.top - top + box.height / 2);
      const x = -pan * (1 - settle);
      const y = offsetY * (1 - settle);
      style.setProperty(
        "--poster",
        `translate(${x}px,${y}px) scale(${1 + (zoom - 1) * (1 - settle)})`,
      );
      frame.classList.toggle("through", p >= 0.75);
      setShowBackground(p < 0.75);
      post.inert = p < 0.96;

      skip.inert = p >= 0.1;
      if (skip.inert && skip === document.activeElement) skip.blur();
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
    const onTouchStart = (event: TouchEvent) => {
      releaseStop =
        active && !preview && !pointer.matches && event.touches.length === 1 &&
        root.getBoundingClientRect().bottom > frame.offsetHeight + 1
          ? "armed"
          : "off";
      lastTouchMove = -Infinity;
    };
    function onTouchMove(event: TouchEvent) {
      if (!active || preview || pointer.matches || event.touches.length !== 1) return;
      lastTouchMove = performance.now();
    }
    function schedule() {
      if (!raf && active) raf = requestAnimationFrame(render);
    }
    const resize = new ResizeObserver(schedule);
    resize.observe(frame);
    resize.observe(post);
    reduced.addEventListener("change", setup);
    window.addEventListener("pointermove", onPointer);
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("scroll", schedule, { passive: true });
    Promise.all(assets.map((img) => img.decode().catch(() => {}))).then(
      async () => {
        if (disposed) return;
        setup();
        if (active && window.scrollY === 0 && !preview) {
          frame.classList.add("entering");
        }
        if (preview) {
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
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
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
            src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/hero.png`}
            alt=""
            fill
            preload
          />
          <div className="layers">
            {showBackground && (
              <video
                className="hero-background"
                src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/hero-background.mp4`}
                aria-hidden="true"
                autoPlay
                muted
                loop
                playsInline
              />
            )}
            {["wing-left", "wing-right", "statue"].map((layer) => (
              <Image
                key={layer}
                className={layer}
                src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/${layer}.webp`}
                alt=""
                fill
                loading="eager"
              />
            ))}
          </div>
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
            <Cover />
            <div className="intro">
              <p>
                <Text name="hero.intro" />
                <br />
                {media.featuredVideoId ===
                "ae171ed0-5456-4cce-a781-414479688801" ? (
                  <Text name="hero.video" />
                ) : (
                  media.videos.find((v) => v.id === media.featuredVideoId)
                    ?.caption
                )}
              </p>
              <Link href="/media#videos">
                <Text name="hero.more" />
              </Link>
            </div>
          </div>
        </div>
        <Image
          className="mark"
          src={`${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/mark.png`}
          width={1344}
          height={756}
          alt=""
          loading="eager"
        />
      </div>
    </div>
  );
}
