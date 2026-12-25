import { Text } from "../content";
import { Socials } from "../navigation";
export const metadata = { title: "Контакты" };
export default function Contacts() {
  return (
    <>
      <section id="contact" className="band">
        <div className="wrap">
          <h1>
            <Text name="contacts.title" />
          </h1>
          <h2>
            <Text name="contacts.first" />
            <br />
            <Text name="contacts.second" />
          </h2>
          <p>
            <Text name="contacts.body" />
          </p>
          <Socials labels />
        </div>
      </section>
      <section className="wrap section press">
        <h2>
          <Text name="contacts.about" />
        </h2>
        <p>
          <Text name="contacts.press" />
        </p>
      </section>
    </>
  );
}
