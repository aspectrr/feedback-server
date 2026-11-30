import { Elysia, t } from "elysia";
import { cors } from "@elysiajs/cors";
import { httpRoutes } from "./http";
import { mcpHandler } from "./mcp";
import { oauthRoutes } from "./oauth";
import { feedbackAccess } from "./access";
import { getAccessToken, getToken, isTokenExpired } from "./db";

const ADMIN_KEY = process.env.ADMIN_KEY;
if (!ADMIN_KEY) {
  console.error("ADMIN_KEY must be set");
  process.exit(1);
}

const app = new Elysia()
  // Browser clients (feedback widget on hosted sites) call /token + /feedback
  // cross-origin. Admin routes stay key-gated; CORS doesn't change that.
  .use(cors())
  .use(httpRoutes())
  .use(oauthRoutes())
  // MCP endpoint. Connection auth, in order of preference:
  //   1. OAuth bearer token (pi/Claude do discovery + consent + auto-refresh)
  //   2. Admin key
  //   3. One-time feedback code from POST /token — valid until its 10-min TTL,
  //      because an MCP session needs several requests. Writes stay gated by
  //      single-use codes inside the tools.
  // ASPTR-236: the connection credential decides read access. Owner (OAuth or
  // admin key) may list feedback/screenshots; a public intake code may only
  // submit — it is forwarded as x-feedback-access: intake and the read tools
  // refuse it. Codes are unguessable but publicly mintable, so they must not
  // open every source's feedback history.
  // No /mcp rate limit: MCP's opening burst would trip 10/min; unguessable
  // credentials are the gate.
  .all("/mcp", async ({ request, set }) => {
    const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)/i)?.[1] ?? null;
    const apiKey = request.headers.get("x-api-key") ?? null;
    const codeRow = bearer ? getToken(bearer) : null;
    const authed =
      apiKey === ADMIN_KEY ||
      (codeRow !== null && !isTokenExpired(codeRow.created_at)) ||
      (bearer !== null && (await getAccessToken(bearer)));
    if (!authed) {
      set.status = 401;
      const o = new URL(request.url).origin;
      set.headers["www-authenticate"] = `Bearer resource_metadata="${o}/.well-known/oauth-protected-resource/mcp"`;
      return {
        error: "unauthorized",
        hint:
          `OAuth: connect with any MCP client and approve in the browser (one time; owner access — read + submit). ` +
          `Manual fallback: curl -X POST ${o}/token → {"token":"…"}, then send "Authorization: Bearer <code>" ` +
          `(submit-only: reads need the OAuth/admin owner connection). ` +
          "Codes last 10 minutes and are single-use for writes; reads never consume one.",
      };
    }
    const level = await feedbackAccess({ bearer, apiKey, adminKey: ADMIN_KEY, tokenExists: getAccessToken });
    const forward = new Request(request, { headers: new Headers([...request.headers, ["x-feedback-access", level]]) });
    return mcpHandler.fetch(forward);
  })
  .onError(({ code, set }) => {
    if (code === "VALIDATION") {
      set.status = 422;
      return { error: "invalid request body" };
    }
  })
  .listen(Number(process.env.PORT ?? 3000));

console.log(`feedback server listening on ${app.server?.url}`);
