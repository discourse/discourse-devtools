import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
const { version } = JSON.parse(await readFile(`${root}package.json`, "utf8"));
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
        id: "discourse-devtools@extensions.local",
        strict_min_version: "142.0",
        data_collection_permissions: { required: ["none"] },
      },
    };
  }
  await writeFile(`${output}/manifest.json`, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Built ${output}`);
}
