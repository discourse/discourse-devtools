// This function is serialized and evaluated in the inspected page, without module bindings.
export function collect() {
  const capturedAt = new Date().toISOString();
  if (typeof globalThis.Discourse?.lookup !== "function") {
    return { available: false, capturedAt, reason: "Discourse.lookup is unavailable. Open a Discourse page and wait for it to finish loading." };
  }
  const unavailable = [];
  function lookup(name) {
    try { return Discourse.lookup(`service:${name}`) ?? null; }
    catch { unavailable.push(name); return null; }
  }
  const sensitive = /password|secret|token|credential|api_?key|private_?key|email/i;
  function plain(value, depth = 0) {
    if (value === null || typeof value === "boolean" || typeof value === "number") return value;
    if (typeof value === "string") return value.slice(0, 8000);
    if (depth >= 3) return "[nested value]";
    if (Array.isArray(value)) return value.slice(0, 100).map(item => plain(item, depth + 1));
    if (value && typeof value === "object") {
      const result = Object.create(null);
      for (const key of Object.keys(value).slice(0, 100)) {
        try {
          if (typeof value[key] !== "function") result[key] = sensitive.test(key) ? "[redacted]" : plain(value[key], depth + 1);
        } catch { result[key] = "[unavailable]"; }
      }
      return result;
    }
    return "[unavailable]";
  }
  function pick(object, keys) {
    const result = {};
    if (!object) return result;
    for (const key of keys) {
      try { if (object[key] !== undefined) result[key] = plain(object[key]); }
      catch { result[key] = "[unavailable]"; }
    }
    return result;
  }
  const settingsService = lookup("site-settings");
  const user = lookup("current-user");
  const site = lookup("site");
  const router = lookup("router");
  const chat = settingsService?.chat_enabled ? lookup("chat-state-manager") : null;
  const chatRouter = chat ? lookup("chat-drawer-router") : null;
  const themeOverrides = settingsService?.themeSiteSettingOverrides || {};
  const upcoming = settingsService?.currentUserUpcomingChanges || {};
  const settings = [];
  for (const name of Object.keys(settingsService || {}).sort().slice(0, 5000)) {
    if (!/^[a-z][a-z0-9_]*$/.test(name)) continue;
    try {
      const value = settingsService[name];
      if (typeof value === "function") continue;
      settings.push({
        name,
        value: sensitive.test(name) ? "[redacted]" : plain(value),
        source: Object.hasOwn(upcoming, name) ? "Upcoming change" : Object.hasOwn(themeOverrides, name) ? "Theme override" : "Client setting",
        type: Array.isArray(value) ? "array" : typeof value,
      });
    } catch { settings.push({ name, value: "[unavailable]", source: "Client setting", type: "unknown" }); }
  }
  const context = {
    page: { origin: location.origin, path: location.pathname, ...pick(router, ["currentRouteName"]), params: plain(router?.currentRoute?.params || {}) },
    user: pick(user, ["id", "username", "admin", "moderator", "trust_level", "can_create_topic", "can_send_private_messages", "can_review", "can_create_category"]),
    site: pick(site, ["mobileView", "desktopView", "readOnly"]),
    theme: { ids: document.querySelector('meta[name="discourse_theme_id"]')?.content || null },
    browser: { language: navigator.language, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, width: innerWidth, height: innerHeight, pixelRatio: devicePixelRatio },
    chat: chat ? { ...pick(chat, ["isDrawerActive", "isDrawerExpanded", "isFullPageActive"]), ...pick(chatRouter, ["currentRouteName", "activeChannelId"]) } : null,
  };
  return { available: true, capturedAt, settings, context, unavailable };
}
export const expression = `(${collect.toString()})()`;
