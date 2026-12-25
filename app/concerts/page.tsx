import Link from "next/link";
import { EventPoster } from "../event";
import { Gallery } from "../gallery";
export const metadata = { title: "Концерты" };
export default function Concerts() {
  return (
    <>
      <EventPoster full />
      <section className="wrap section">
        <h2>Прошедшие выступления</h2>
        <div className="archive">
          <span>2026</span>
          <p>Златоуст · ЗлатРокФест</p>
          <Link href="/media#prosti">Обложка «Прости» →</Link>
        </div>
        <details>
          <summary>Златоуст · ДК «Победа» · афиша 28 ноября</summary>
          <Gallery
            photos={[
              {
                src: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/pobeda.jpg`,
                alt: "Афиша выступления в ДК «Победа», Златоуст",
                width: 1280,
                height: 1280,
              },
            ]}
          />
        </details>
      </section>
    </>
  );
}
