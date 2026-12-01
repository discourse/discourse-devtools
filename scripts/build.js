import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const { version } = JSON.parse(await readFile(`${root}package.json`, "utf8"));
// Chrome and Firefox both require 1-4 dot-separated integers, each at most
// 65535 and without leading zeros, so 2026.12.1 is valid and 2026.12.01 is not.
const parts = version.split(".");
if (parts.length > 4 || parts.some(part => !/^(0|[1-9]\d*)$/.test(part) || Number(part) > 65535)) {
  console.error(`Invalid extension version ${JSON.stringify(version)}: use YYYY.M.D (no leading zeros), optionally .N for a same-day release.`);
  process.exit(1);
}
for (const target of ["chrome", "firefox"]) {
  const output = `${root}dist/${target}`;
  await mkdir(output, { recursive: true });
  await cp(`${root}src`, output, { recursive: true });
  const manifest = {
    manifest_version: 3,
    name: "Discourse DevTools",
    version,
    description: "Inspect Discourse client settings and page context from Developer Tools.",
    devtools_page: "devtools.html",
    permissions: ["clipboardWrite"],
  };
  if (target === "firefox") {
    manifest.browser_specific_settings = {
      gecko: {
        id: "discourse-devtools@discourse.org",
        strict_min_version: "142.0",
        data_collection_permissions: { required: ["none"] },
      },
    };
  }
  await writeFile(`${output}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Built ${output}`);
}
