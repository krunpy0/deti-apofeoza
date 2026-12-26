import { Text } from "../content";
import { Booking, Press } from "./details";
export const metadata = { title: "Контакты" };
export default function Contacts() {
  return (
    <>
      <section id="contact" className="band">
        <div className="wrap booking">
          <div>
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
          </div>
          <Booking />
        </div>
      </section>
      <section className="wrap section press">
        <h2>
          <Text name="contacts.about" />
        </h2>
        <Press />
      </section>
    </>
  );
}
