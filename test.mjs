import { test } from "node:test";
import assert from "node:assert/strict";
import { configureProxyFromEnv, isProxyInstalled, proxyAwareFetch } from "./index.mjs";

test("no proxy env → no-op, returns false", () => {
  const saved = { ...process.env };
  for (const k of ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"]) delete process.env[k];
  assert.equal(configureProxyFromEnv(), false);
  assert.equal(isProxyInstalled(), false);
  Object.assign(process.env, saved);
});

test("proxyAwareFetch passes through when no proxy is installed", async () => {
  const r = await proxyAwareFetch("data:application/json,%7B%22ok%22%3Atrue%7D");
  assert.equal((await r.json()).ok, true);
});

test("exports are functions", () => {
  assert.equal(typeof configureProxyFromEnv, "function");
  assert.equal(typeof isProxyInstalled, "function");
  assert.equal(typeof proxyAwareFetch, "function");
});
