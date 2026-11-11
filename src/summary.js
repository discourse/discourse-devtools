export function summary(snapshot) {
  const context = snapshot.context;
  return JSON.stringify({
    capturedAt: snapshot.capturedAt,
    origin: context.page.origin,
    route: context.page.currentRouteName,
    user: { admin: context.user.admin, moderator: context.user.moderator, trust_level: context.user.trust_level },
    site: context.site,
    theme: context.theme,
    browser: context.browser,
    chat: context.chat ? { isDrawerActive: context.chat.isDrawerActive, isDrawerExpanded: context.chat.isDrawerExpanded, isFullPageActive: context.chat.isFullPageActive, currentRouteName: context.chat.currentRouteName } : null,
    settingsCount: snapshot.settings.length,
    overrides: snapshot.settings.filter(setting => setting.source !== "Client setting").map(({ name, source }) => ({ name, source })),
    unavailable: snapshot.unavailable,
  }, null, 2);
}
