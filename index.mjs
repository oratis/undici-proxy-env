// undici-proxy-env — make Node's built-in fetch honor HTTP(S)_PROXY, and survive
// the response-mangling that local proxies (Clash, some corporate proxies) do.
//
// Node's global `fetch` (undici) does NOT read HTTPS_PROXY / HTTP_PROXY. So an
// SDK that uses fetch under the hood (Anthropic, OpenAI, many others) silently
// fails behind a proxy even when your shell `curl` works. Call
// configureProxyFromEnv() once at startup to bridge that.
//
// Two real-world proxy artifacts are handled:
//  1. Some proxies strip `Content-Encoding: gzip` on CONNECT tunnels but still
//     send gzipped bytes — undici then hands the SDK raw gzip that fails to
//     JSON-parse. We force `Accept-Encoding: identity` outbound to avoid it.
//  2. Some proxies drop the response `Content-Type` header — an SDK then treats
//     a JSON body as text and returns a string instead of a parsed object.
//     `proxyAwareFetch` re-injects `application/json` when the body looks like JSON.
import { ProxyAgent, setGlobalDispatcher } from "undici";

let installed = false;

class IdentityEncodingProxyAgent extends ProxyAgent {
  dispatch(opts, handler) {
    const incoming = opts.headers ?? {};
    const merged = {};
    if (Array.isArray(incoming)) {
      for (let i = 0; i < incoming.length; i += 2) merged[String(incoming[i]).toLowerCase()] = String(incoming[i + 1]);
    } else if (typeof incoming === "object") {
      for (const [k, v] of Object.entries(incoming)) merged[k.toLowerCase()] = Array.isArray(v) ? v.join(", ") : String(v);
    }
    merged["accept-encoding"] = "identity";
    return super.dispatch({ ...opts, headers: merged }, handler);
  }
}

/**
 * Install a global undici ProxyAgent from HTTPS_PROXY/HTTP_PROXY (and lowercase
 * variants). No-op + returns false if none is set. Idempotent. Pass `{ url }` to
 * force a specific proxy, or `{ log }` to get a one-line notice.
 * @returns {boolean} whether a proxy is now in effect.
 */
export function configureProxyFromEnv(opts = {}) {
  const url =
    opts.url ??
    process.env.HTTPS_PROXY ?? process.env.https_proxy ??
    process.env.HTTP_PROXY ?? process.env.http_proxy;
  if (!url) return false;
  if (installed) return true;
  try {
    setGlobalDispatcher(new IdentityEncodingProxyAgent(url));
    installed = true;
    opts.log?.(`[proxy] outbound fetch routed through ${url} (Accept-Encoding=identity)`);
    return true;
  } catch (err) {
    opts.log?.(`[proxy] failed to install ProxyAgent for ${url}: ${(err && err.message) || err}`);
    return false;
  }
}

/** True iff configureProxyFromEnv installed a proxy. */
export function isProxyInstalled() {
  return installed;
}

/**
 * A `fetch` drop-in that repairs a missing response Content-Type (a Clash CONNECT
 * artifact) so SDKs parse JSON instead of returning a string. Safe when no proxy
 * is installed — it passes through untouched. Pass it as an SDK's `fetch` option.
 * @type {typeof fetch}
 */
export const proxyAwareFetch = async (input, init) => {
  const r = await fetch(input, init);
  if (!installed) return r;
  if (r.headers.get("content-type")) return r;
  const text = await r.text();
  const looksJson = text.trimStart().startsWith("{") || text.trimStart().startsWith("[");
  const headers = new Headers(r.headers);
  if (looksJson) headers.set("content-type", "application/json");
  return new Response(text, { status: r.status, statusText: r.statusText, headers });
};
