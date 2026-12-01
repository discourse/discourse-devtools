import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const root = fileURLToPath(new URL("../src/", import.meta.url));
const server = createServer(async (request, response) => {
  const name = request.url.slice(1);
  if (!/^[a-z.-]+$/.test(name)) { response.writeHead(404).end(); return; }
  try {
    const content = await readFile(`${root}${name}`);
    response.setHeader("Content-Type", name.endsWith(".js") ? "text/javascript" : name.endsWith(".css") ? "text/css" : "text/html");
    response.end(content);
  } catch { response.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  for (const mode of ["chrome", "firefox"]) {
    const page = await browser.newPage();
    await page.addInitScript(mode => {
      const services = {
        "service:site-settings": { title: '<img src=x onerror="window.injected=true">', allow_uploads: true, themeSiteSettingOverrides: { allow_uploads: true }, chat_enabled: false },
        "service:current-user": { username: "private-name", id: 91234, admin: true },
        "service:router": { currentRouteName: "discovery.latest", currentRoute: { params: {} } },
        "service:site": { mobileView: false },
      };
      window.Discourse = { lookup: name => services[name] };
      Object.defineProperty(navigator, "clipboard", { value: { writeText: async text => { window.copiedText = text; } } });
      const network = { onNavigated: { addListener: callback => { window.navigatePanel = callback; } } };
      const inspect = expression => (0, eval)(expression);
      if (mode === "firefox") window.browser = { devtools: { network, inspectedWindow: { eval: async expression => [inspect(expression), undefined] } } };
      else window.chrome = { runtime: {}, devtools: { network, inspectedWindow: { eval: (expression, callback) => callback(inspect(expression)) } } };
    }, mode);
    await page.goto(`http://127.0.0.1:${server.address().port}/panel.html`);
    await page.locator("main").waitFor({ state: "visible" });
    assert.equal(await page.locator("#settings tr").count(), 3);
    assert.equal(await page.locator("#settings img").count(), 0);
    await page.locator("#query").fill("allow");
    assert.equal(await page.locator("#settings tr").count(), 1);
    await page.locator("#settings button").click();
    assert.equal(await page.evaluate(() => window.copiedText), "allow_uploads: true");
    await page.locator("#query").fill("");
    await page.locator("#source").selectOption("Theme override");
    assert.equal(await page.locator("#settings tr").count(), 1);
    await page.locator("#copy").click();
    const summary = await page.evaluate(() => window.copiedText);
    assert.ok(!summary.includes("private-name"));
    assert.ok(!summary.includes("91234"));
    assert.ok(!summary.includes("onerror"));
    await page.evaluate(() => { delete window.Discourse; window.navigatePanel(); });
    await page.locator("main").waitFor({ state: "hidden" });
    assert.equal(await page.locator("#copy").isDisabled(), true);
    console.log(`${mode} API adapter: render, search, filter, copy, escaping and navigation passed`);
    await page.close();
  }
} finally {
  await browser?.close();
  server.close();
}
