import Link from "next/link";
import { EventPoster } from "./event";
import { Hero } from "./hero";
export default function Home() {
  return (
    <>
      <h1 className="sr">Дети Апофеоза</h1>
      <Hero />
      <EventPoster />
      <section className="wrap section about">
        <h2>О группе</h2>
        <p>
          Мы — «Дети Апофеоза» из Миасса. Играем поп-рок и поп-панк. Здесь
          собрали наши выступления и ближайшие даты.
        </p>
        <Link href="/media#portraits">Фотографии →</Link>
        <Link href="/contacts">Связаться с группой →</Link>
      </section>
    </>
  );
}
