import { Provider } from "./content";
import { files } from "../src/server/files";
import type { Metadata } from "next";
import "@fontsource-variable/montserrat";
import "@fontsource-variable/roboto";
import "./globals.css";
import { Header, Footer } from "./navigation";

const built = Date.now(); export const metadata: Metadata = {
  title: { default: "Дети Апофеоза", template: "%s | Дети Апофеоза" },
  description:
    "Поп-рок и поп-панк из Миасса. Концерты, фотографии и контакты группы «Дети Апофеоза».",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>
        <Provider value={{ data: files.read(), now: built }}>
          <Header />
          <main>{children}</main>
          <Footer />
        </Provider>
      </body>
    </html>
  );
}

