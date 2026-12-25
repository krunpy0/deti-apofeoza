import { createRemoteJWKSet, jwtVerify } from "jose";
import { github } from "./git";
import { check } from "./change";
type Env = {
  ISSUER: string;
  AUD: string;
  EMAILS: string;
  GITHUB_TOKEN: string;
  WRITES: { limit(options: { key: string }): Promise<{ success: boolean }> };
};
let keys: ReturnType<typeof createRemoteJWKSet>;
export async function authenticate(req: Request, env: Env) {
  const token = req.headers.get("Cf-Access-Jwt-Assertion");
  check(token && env.ISSUER && env.AUD && env.EMAILS, 401);
  keys ??= createRemoteJWKSet(new URL(env.ISSUER + "/cdn-cgi/access/certs"));
  const result = await jwtVerify(token, keys, {
    issuer: env.ISSUER,
    audience: env.AUD,
    algorithms: ["RS256"],
    requiredClaims: ["exp", "sub", "email"],
  }).catch(() => null);
  check(result, 401);
  const { email, sub } = result.payload;
  check(
    typeof email === "string" &&
      sub &&
      env.EMAILS.split(",")
        .map((s) => s.trim().toLowerCase())
        .includes(email.toLowerCase()),
    403,
  );
  return { email, sub };
}
export async function route(
  req: Request,
  env: Env,
  user: { email: string; sub: string },
) {
  const url = new URL(req.url);
  check(url.pathname.startsWith("/api/v1/"), 404);
  const path = url.pathname.slice(8);
  const git = github(env.GITHUB_TOKEN);
  if (req.method === "GET") {
    if (path === "session") return { email: user.email };
    if (path === "content") return git.read();
    if (path.startsWith("publications/"))
      return { status: await git.get(path.slice(13)) };
    throw new Response(null, { status: 404 });
  }
  check(
    req.headers.get("Origin") === url.origin &&
      req.headers.get("X-CMS-Request") === "1",
    403,
  );
  check((await env.WRITES.limit({ key: user.sub })).success, 429);
  check(
    req.headers.get("content-type") === "application/json" &&
      Number(req.headers.get("content-length") ?? Infinity) <= 800000,
    413,
  );
  return git.save(
    req.headers.get("if-match") || "",
    req.method,
    path,
    await req.json(),
  );
}
export default {
  async fetch(req: Request, env: Env) {
    const headers = new Headers({ "Cache-Control": "no-store" });
    try {
      const result = await route(req, env, await authenticate(req, env));
      if ("sha" in result) headers.set("ETag", '"' + result.sha + '"');
      return Response.json(result, { headers });
    } catch (e) {
      return Response.json(
        { error: "Запрос не выполнен" },
        {
          status:
            e instanceof Response
              ? e.status
              : e instanceof TypeError
                ? 502
                : 400,
          headers,
        },
      );
    }
  },
};
