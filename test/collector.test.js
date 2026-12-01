import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { expression } from "../src/collect.js";
import { summary } from "../src/summary.js";

function inspect(services = {}) {
  return JSON.parse(JSON.stringify(vm.runInNewContext(expression, {
    Discourse: { lookup(name) { if (!(name in services)) throw new Error("missing"); return services[name]; } },
    location: { origin: "https://forum.example.com", pathname: "/t/private-topic/123" },
    document: { querySelector: () => ({ content: "5,6" }) },
    navigator: { language: "en-US" }, innerWidth: 1200, innerHeight: 800, devicePixelRatio: 2,
  })));
}

test("unsupported pages have an actionable empty state", () => {
  const result = vm.runInNewContext(expression, {});
  assert.equal(result.available, false);
  assert.match(result.reason, /Discourse.lookup/);
});

test("collects effective values and identifies override precedence", () => {
  const result = inspect({ "service:site-settings": {
    title: "A forum", chat_enabled: false, allow_uploads: true,
    themeSiteSettingOverrides: { allow_uploads: false, title: "Theme title" },
    currentUserUpcomingChanges: { allow_uploads: true }, groupSettingArray() {},
  } });
  assert.deepEqual(result.settings.map(({ name, value, source }) => ({ name, value, source })), [
    { name: "allow_uploads", value: true, source: "Upcoming change" },
    { name: "chat_enabled", value: false, source: "Client setting" },
    { name: "title", value: "A forum", source: "Theme override" },
  ]);
});

test("redacts sensitive keys, tolerates getters and bounds circular data", () => {
  const cyclic = {}; cyclic.self = cyclic;
  const settings = { api_key: "secret-123", nested: { password: "hidden", cyclic } };
  Object.defineProperty(settings, "broken", { enumerable: true, get() { throw new Error("failed"); } });
  const result = inspect({ "service:site-settings": settings });
  assert.equal(result.settings.find(setting => setting.name === "api_key").value, "[redacted]");
  assert.equal(result.settings.find(setting => setting.name === "broken").value, "[unavailable]");
  assert.ok(!JSON.stringify(result).includes("secret-123"));
  assert.ok(!JSON.stringify(result).includes("hidden"));
  assert.match(JSON.stringify(result), /nested value/);
});

test("summary excludes identities, paths, IDs, and settings values", () => {
  const result = inspect({
    "service:site-settings": { title: "Confidential value", chat_enabled: true },
    "service:current-user": { username: "private-person", id: 12345, admin: true, email: "person@example.com" },
    "service:router": { currentRouteName: "topic.fromParams", currentRoute: { params: { id: 98765 } } },
    "service:chat-state-manager": { isDrawerActive: true },
    "service:chat-drawer-router": { activeChannelId: 45678, currentRouteName: "chat.channel" },
  });
  const output = summary(result);
  for (const forbidden of ["Confidential value", "private-person", "12345", "98765", "45678", "private-topic", "person@example.com"]) assert.ok(!output.includes(forbidden));
  assert.match(output, /topic.fromParams/);
  assert.match(output, /forum.example.com/);
});
