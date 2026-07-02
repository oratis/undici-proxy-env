export interface ConfigureProxyOptions {
  /** Force a specific proxy URL instead of reading the environment. */
  url?: string;
  /** Called with a one-line notice when a proxy is installed (or fails to). */
  log?: (message: string) => void;
}

/**
 * Install a global undici ProxyAgent from HTTPS_PROXY / HTTP_PROXY (and lowercase
 * variants), forcing `Accept-Encoding: identity` on outbound requests. No-op and
 * returns `false` if no proxy is configured. Idempotent.
 * @returns whether a proxy is now in effect.
 */
export function configureProxyFromEnv(opts?: ConfigureProxyOptions): boolean;

/** True iff configureProxyFromEnv installed a proxy. */
export function isProxyInstalled(): boolean;

/**
 * A `fetch` drop-in that re-injects a missing `application/json` response
 * Content-Type (a Clash CONNECT-tunnel artifact) so SDKs parse JSON instead of
 * returning a string. Pass-through when no proxy is installed.
 */
export const proxyAwareFetch: typeof fetch;
