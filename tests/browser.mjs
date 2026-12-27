import { chromium } from "playwright";
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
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
    if (u.hostname === "api.github.com") {
      const auth = r.request().headers().authorization;
      if (auth !== "Bearer test-token") return r.fulfill({ status: 401 });
      const key = u.pathname.match(/contents\/content\/(\w+)\.json/);
      const sha = "a".repeat(40);
      return r.fulfill({
        json: u.pathname.includes("/actions/") ? { workflow_runs: [] } : key
          ? {
              content: Buffer.from(JSON.stringify(data[key[1]])).toString(
                "base64",
              ),
            }
          : { sha, commit: { tree: { sha } } },
      });
    }
    if (r.request().headers().authorization)
      errors.push("unexpected authorization");
    if (u.hostname !== "cms.test" || !u.pathname.startsWith(base + "/"))
      return r.abort();
    const path = u.pathname.slice(base.length);
    const f = "out" + path + (path.endsWith("/") ? "index.html" : "");
    return existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404 });
  });
  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: 850 });
    await p.goto("https://cms.test" + base + "/concerts/");
    await p.locator(".archive-card:has(img)").first().click();
    const photo = p.locator(".archive-body .gallery button").first();
    await photo.click();
    const viewer = p.locator(".archive-view dialog");
    await viewer.waitFor();
    await p.keyboard.press("Escape");
    await viewer.waitFor({ state: "hidden" });
    await photo.click();
    await viewer.waitFor();
    await viewer.locator(".close").click();
    await viewer.waitFor({ state: "hidden" });
    await p.keyboard.press("Escape");
    await p.locator(".archive-view[open]").waitFor({ state: "detached" });

    await p.goto("https://cms.test" + base + "/");
    await p.waitForSelector(".stage.entering");
    assert.equal(
      await p.locator(".mark").evaluate((el) => getComputedStyle(el).animationName),
      "hero-light",
    );
    await p.evaluate(() => window.scrollTo(0, 80));
    await p.waitForSelector(".moving .stage:not(.entering)");
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.waitForFunction(() => window.scrollY === 0);
    assert.equal(await p.locator(".stage.entering").count(), 0);
    const scrollHero = (fraction) =>
      p.locator(".track").evaluate((track, progress) => {
        const distance = track.offsetHeight - track.querySelector(".stage").offsetHeight;
        window.scrollTo(0, distance * progress);
      }, fraction);
    await scrollHero(1);
    await p.waitForSelector(".through .release:not([inert])");
    await scrollHero(0.55);
    await p.waitForSelector(".stage:not(.through) .release[inert]");
    await p.locator(".mark").waitFor();
    await scrollHero(0);
    await p.locator(".skip:not([inert])").click();
    await p.waitForSelector(".through .release:focus");
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForSelector(".track:not(.moving) .static");
    assert.equal(await p.locator(".release").evaluate((el) => el.inert), false);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    for (const n of [0, 0.15, 0.31, 0.45, 0.55, 0.62, 0.68, 0.75, 0.83, 0.94, 1]) {
      await p.goto("https://cms.test" + base + "/?screenshot=1&p=" + n);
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
    await p.goto("https://cms.test" + base + "/admin/");
    const token = p.getByLabel("Токен GitHub");
    await token.fill("invalid");
    await p.getByText("Войти", { exact: true }).click();
    await p.getByText("Токен недействителен или истёк.").waitFor();
    await token.fill("test-token");
    await p.getByText("Войти", { exact: true }).click();
    await p.locator("iframe").waitFor();
    await p.reload();
    await p.locator("iframe").waitFor();
    assert.equal(await p.locator("iframe").evaluate(el => el.clientWidth), await p.evaluate(() => document.documentElement.clientWidth));
    const frame = p.frameLocator("iframe").first();
    await frame.locator("body.editing").waitFor();
    assert.equal(await p.getByLabel("Страница", { exact: true }).inputValue(), "/");
    await p.getByLabel("Режим", { exact: true }).selectOption("view");
    await frame.locator("body.editing").waitFor({ state: "hidden" });
    await p.getByLabel("Экран", { exact: true }).selectOption("phone");
    assert.equal(await p.locator("iframe").evaluate(el => el.clientWidth), 390);
    await p.getByLabel("Экран", { exact: true }).selectOption("full");
    await p.getByLabel("Режим", { exact: true }).selectOption("edit");
    await frame.locator("body.editing").waitFor();
    await frame.locator(".track").evaluate((track) => {
      if (track.classList.contains("moving"))
        window.scrollTo(0, track.offsetHeight - track.querySelector(".stage").offsetHeight);
    });
    const intro = frame.locator('[data-field="hero.intro"]');
    await intro.click();
    const offset = await intro.evaluate(() => window.getSelection().anchorOffset);
    const before = data.pages.texts["hero.intro"];
    assert(offset > 0 && offset < before.length);
    await p.keyboard.type("XYZ");
    assert.equal(await intro.textContent(), before.slice(0, offset) + "XYZ" + before.slice(offset));
    await p.keyboard.press("Escape");
    assert.equal(await intro.textContent(), before);
    const openMenu = async () => {
      const toggle = frame.locator("header .toggle");
      if (await toggle.isVisible()) await toggle.click();
    };
    await openMenu();
    await frame.locator('nav [data-field="nav.contacts"]').click();
    await frame.locator('[data-field="contacts.body"]').waitFor();
    assert.equal(await p.getByLabel("Страница", { exact: true }).inputValue(), "/contacts/");
    await p.getByText("Контактные данные и соцсети").click();
    await p.getByLabel("Почта", { exact: true }).fill("booking@example.com");
    await frame.locator('a[href="mailto:booking@example.com"]').waitFor();
    await p.getByRole("textbox", { name: "Телефон" }).fill("+7 (900) 123-45-67");
    await frame.locator('a[href="tel:+79001234567"]').waitFor();
    await p.getByRole("textbox", { name: "Telegram" }).fill("javascript:alert(1)");
    assert(await p.getByRole("button", {name:"Опубликовать"}).isDisabled());
    await p.locator(".contact-settings input[aria-invalid=true]").fill("https://t.me/example");
    await frame.locator('.direct a[href="https://t.me/example"]').waitFor();
    assert(await frame.locator("body").evaluate(el => el.scrollWidth <= el.clientWidth));
    await p.getByText("Контактные данные и соцсети").click();
    await openMenu();
    const active = frame.locator('nav [aria-current] [data-field="nav.contacts"]');
    await active.fill("Связь");
    await frame.locator('nav [data-field="nav.home"]').click();
    await frame.locator(".track").waitFor();
    await openMenu();
    await frame.getByText("Связь", { exact: true }).first().click();
    await frame.locator('[data-field="contacts.body"]').waitFor();
    p.once("dialog", dialog => dialog.accept());
    await p.getByText("Отменить всё", { exact: true }).click();
    const text = frame.locator('[data-field="contacts.body"]');
    await frame.locator("body.editing").waitFor();
    await text.click();
    assert(await text.evaluate((el) => document.activeElement === el));
    await p.keyboard.press("Home");
    await p.keyboard.type("abc def");
    assert((await text.textContent()).includes("abc def"));
    await text.fill("Новый текст");
    await frame.getByText("Новый текст").waitFor();
    await text.press("Escape");
    await frame.getByText(data.pages.texts["contacts.body"]).waitFor();
    await text.click();
    await text.fill("Новый текст");
    await p.getByText("Опубликовать", { exact: true }).click();
    await p.getByText(/Сохранено в Git/).waitFor();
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
    await p.locator(".bar").filter({ hasText: data.media.photos[0].caption }).getByRole("button", { name: "Изменить", exact: true }).click();
    await p.locator("input[type=file]").setInputFiles("public/images/max.jpg");
    await p.locator('.gallery img[src^="data:"]').waitFor();
    await p.locator(".gallery button").click();
    await p.locator("dialog[open]").waitFor();
    await p.keyboard.press("Escape");
    await p.locator("dialog[open]").waitFor({ state: "hidden" });
    await p.getByRole("button", { name: "Отменить", exact: true }).click();
    await p.getByText("Выйти", { exact: true }).click();
    await token.waitFor();
    await p.reload();
    await token.waitFor();
    assert.equal(await token.inputValue(), "");
    assert.equal(await p.evaluate(() => Object.values(sessionStorage).includes("test-token")), false);
    console.log(width, "OK");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
