import { Gallery } from "../gallery";
import { Cover } from "../cover";
export const metadata = { title: "Медиа" };
export default function Media() {
  return (
    <>
      <section className="wrap media" id="prosti">
        <h1>Медиа</h1>
        <figure>
          <Cover />
          <figcaption>«Прости» · ЗлатРокФест 2026</figcaption>
        </figure>
      </section>
      <section className="band">
        <div className="wrap portraits" id="portraits">
          <h2>Портреты</h2>
          <Gallery
            photos={[
              {
                src: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/images/keys.jpg`,
                alt: "Студийный портрет с клавишами",
                width: 720,
                height: 1280,
              },
            ]}
          />
        </div>
      </section>
    </>
  );
}
