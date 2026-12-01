import test from "node:test";
import assert from "node:assert/strict";
import { evaluate } from "../src/bridge.js";

test("Firefox resolves its result/error tuple", async () => {
  const scope = { browser: { devtools: { inspectedWindow: { eval: async () => [{ available: true }, undefined] } } } };
  assert.deepEqual(await evaluate("fixed expression", scope), { available: true });
  scope.browser.devtools.inspectedWindow.eval = async () => [null, { isException: true, value: "Page error" }];
  await assert.rejects(evaluate("fixed expression", scope), /Page error/);
});

test("Chrome resolves callbacks and rejects runtime failures", async () => {
  const scope = { chrome: { runtime: {}, devtools: { inspectedWindow: { eval: (_, callback) => callback({ available: true }) } } } };
  assert.deepEqual(await evaluate("fixed expression", scope), { available: true });
  scope.chrome.runtime.lastError = { message: "Tab closed" };
  await assert.rejects(evaluate("fixed expression", scope), /Tab closed/);
});
