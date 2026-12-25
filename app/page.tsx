import { Text } from "./content";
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
        <h2>
          <Text name="home.about" />
        </h2>
        <p>
          <Text name="home.body" />
        </p>
        <Link href="/media#portraits">
          <Text name="home.photos" />
        </Link>
        <Link href="/contacts">
          <Text name="home.contact" />
        </Link>
      </section>
    </>
  );
}
