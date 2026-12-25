import { chromium } from "playwright";
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  process.env.CHROME ? { executablePath: process.env.CHROME } : {},
);
try {
  const data = Object.fromEntries(
    ["pages", "events", "media"].map((k) => [
      k,
      JSON.parse(readFileSync("content/" + k + ".json", "utf8")),
    ]),
  );
  const p = await browser.newPage();
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.route("**/*", (r) => {
    const u = new URL(r.request().url());
    if (u.hostname !== "cms.test") return r.abort();
    const path = u.pathname;
    if (path.startsWith("/api/"))
      return r.fulfill({
        json: path.endsWith("session")
          ? { email: "test@example.org" }
          : { data, sha: "abc" },
      });
    const f = "out" + path + (path.endsWith("/") ? "index.html" : "");
    return existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404 });
  });
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 850 });
    for (const n of [0, 0.2, 0.45, 0.65, 0.85, 1]) {
      await p.goto("https://cms.test/?screenshot=1&p=" + n);
      await p.waitForSelector("#screenshot-ready");
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (process.env.SHOTS)
        await p.screenshot({
          path: process.env.SHOTS + "/" + width + "-" + n + ".png",
        });
    }
    await p.goto("https://cms.test/admin/");
    const frame = p.frameLocator("iframe").first();
    await p.getByLabel("Страница", { exact: true }).selectOption("/contacts/");
    const text = frame.locator('[data-field="contacts.body"]');
    await frame.locator("body.editing").waitFor();
    await text.click();
    const input = p.getByLabel("Текст страницы");
    await input.fill("Новый текст");
    await frame.getByText("Новый текст").waitFor();
    await input.press("Escape");
    await frame.getByText(data.pages.texts["contacts.body"]).waitFor();
    if (process.env.SHOTS)
      await p.screenshot({
        path: process.env.SHOTS + "/" + width + "-cms.png",
      });
    await p.getByRole("button", { name: "Афиша", exact: true }).click();
    await p.getByText("Добавить концерт").click();
    await p.getByLabel("Название").waitFor();
    await p.getByRole("button", { name: "Медиа", exact: true }).click();
    await p.getByText("На главной").waitFor();
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await p.getByRole("button", { name: "Фотографии", exact: true }).click();
    await p.getByRole("button", { name: "Изменить", exact: true }).click();
    await p.locator("input[type=file]").setInputFiles("public/images/max.jpg");
    await p.locator('.gallery img[src^="data:"]').waitFor();
    await p.locator(".gallery button").click();
    await p.locator("dialog[open]").waitFor();
    await p.keyboard.press("Escape");
    await p.locator("dialog[open]").waitFor({ state: "hidden" });
    await p.getByRole("button", { name: "Отменить", exact: true }).click();
    console.log(width, "OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
