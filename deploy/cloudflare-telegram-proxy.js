/**
 * Cloudflare Worker — Telegram Bot API reverse proxy
 *
 * Purpose: Avoid Hugging Face Space / AWS outbound blocks & TLS hangs to api.telegram.org.
 * Deploy:
 *   1. Go to https://dash.cloudflare.com -> Workers & Pages -> Create -> Create Worker
 *   2. Paste this entire file and click Deploy
 *   3. Copy the worker URL (e.g. https://tg-proxy.<your-subdomain>.workers.dev)
 *   4. Set TELEGRAM_API_URL to that URL in your Hugging Face Space Secrets
 *
 * Optional security hardening:
 *   Set an environment variable ALLOWED_BOT_PREFIX (e.g. "/bot123456:") in Cloudflare Worker
 *   settings so only your bot token can use this proxy.
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // Health check endpoint
    if (url.pathname === "/" || url.pathname === "/health") {
      return new Response("Telegram proxy OK", { status: 200 });
    }

    // Only allow Telegram Bot API paths (/bot<token>/... or /file/bot<token>/...)
    const isTelegramPath =
      url.pathname.startsWith("/bot") || url.pathname.startsWith("/file/bot");
    if (!isTelegramPath) {
      return new Response("Not Found", { status: 404 });
    }

    // Optional restriction to a single bot token prefix
    if (env && env.ALLOWED_BOT_PREFIX) {
      const normalized = url.pathname.replace(/^\/file/, "");
      if (!normalized.startsWith(env.ALLOWED_BOT_PREFIX)) {
        return new Response("Forbidden", { status: 403 });
      }
    }

    const targetUrl = `https://api.telegram.org${url.pathname}${url.search}`;
    const headers = new Headers(request.headers);
    headers.set("Host", "api.telegram.org");

    const init = {
      method: request.method,
      headers,
      redirect: "follow",
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
    }

    return fetch(targetUrl, init);
  },
};
