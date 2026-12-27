"use client";

import { videoPoster } from "../../src/content/video-source";
import Image from "next/image";
import Link from "next/link";
import { Text, useContent } from "../content";
import { Socials } from "../navigation";
import { asset } from "../../src/content/model";

export function Booking() {
  const {
    data: {
      pages: { texts },
    },
  } = useContent();
  const phone = texts["contacts.phone"];
  const email = texts["contacts.email"];
  return (
    <div className="direct">
      {texts["contacts.manager"] && (
        <strong>{texts["contacts.manager"]}</strong>
      )}
      {phone && <a href={"tel:" + phone.replace(/[^+0-9]/g, "")}>{phone}</a>}
      {email && <a href={"mailto:" + email}>{email}</a>}
      <Socials labels />
    </div>
  );
}

export function Press() {
  const {
    data: { media },
  } = useContent();
  const video = media.videos.find((v) => v.id === media.featuredVideoId);
  const cover = video && videoPoster(video);
  return (
    <div className="press-info">
      <p>
        <Text name="contacts.press" />
      </p>
      {cover && (
        <Image
          src={asset(cover.src)}
          width={cover.width}
          height={cover.height}
          alt={cover.alt}
        />
      )}
      <div className="channels">
        <Link href="/media">Фото и видео →</Link>
        <Link href="/concerts">Афиша →</Link>
      </div>
    </div>
  );
}
