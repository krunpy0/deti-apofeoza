import { Socials } from "../navigation";
export const metadata = { title: "Контакты" };
export default function Contacts() {
  return (
    <>
      <section id="contact" className="band">
        <div className="wrap">
          <h1>Контакты</h1>
          <h2>
            Пригласить
            <br />
            группу
          </h2>
          <p>Напишите, где и когда пройдёт концерт.</p>
          <Socials labels />
        </div>
      </section>
      <section className="wrap section press">
        <h2>О группе</h2>
        <p>«Дети Апофеоза» — группа из Миасса. Играют поп-рок и поп-панк.</p>
      </section>
    </>
  );
}
