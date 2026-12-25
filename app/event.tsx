import Link from "next/link";
import { Gallery } from "./gallery";

export function EventPoster({ full = false }: { full?: boolean }) {
  const Heading = full ? "h1" : "h2";
  return (
    <section className="event band" id="concert">
      <div className="wrap">
        <Heading>Концерты</Heading>
        <p className="sample">Пример афиши · дата не подтверждена</p>
        <div className="bill">
          <div>
            27 <span>декабря</span>
          </div>
          <div className="venue">
            <h2>Библиотека-филиал № 4</h2>
            <p>Миасс, ул. Циолковского, 10</p>
          </div>
          <div>13:00</div>
        </div>
        <p className="details">
          Литературно-музыкальный микс · Паша и Макс · 100 ₽
        </p>
        {full ? (
          <>
            <p>
              🤍 Привет, любимые! В этот раз играем в библиотеке. Ждём вас в
              13:00.
            </p>
            <Gallery
              photos={[
                {
                  src: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/pavel.jpg`,
                  alt: "Павел Ененко. В кругу друзей",
                  width: 1000,
                  height: 1000,
                },
                {
                  src: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/max.jpg`,
                  alt: "Макс Рязанов. В кругу друзей",
                  width: 1000,
                  height: 1000,
                },
              ]}
            />
          </>
        ) : (
          <div className="event-links">
            <Link href="/concerts#concert">Подробнее</Link>
            <Link href="/concerts">Вся афиша →</Link>
          </div>
        )}
      </div>
    </section>
  );
}
