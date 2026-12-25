import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "/deti-apofeoza";
for (const p of ["", "media", "concerts", "contacts", "admin", "admin/media"]) {
  const html = readFileSync("out/" + p + "/index.html", "utf8");
  for (const m of html.matchAll(
    /<(?:a|img|script|link) [^>]*?\b(?:href|src)="(\/[^"]*)"[^>]*>/g,
  )) {
    if (m[0].includes('rel="preconnect"')) continue;
    const u = new URL(m[1], "https://cms.test");
    assert(u.pathname.startsWith(base + "/"), m[1]);
    const f = "out" + u.pathname.slice(base.length);
    assert(existsSync(f), f);
    if (u.hash)
      assert(
        readFileSync(f + "/index.html", "utf8").includes(
          'id="' + u.hash.slice(1) + '"',
        ),
        u.hash,
      );
  }
}
