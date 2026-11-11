const api = globalThis.browser ?? globalThis.chrome;
api.devtools.panels.create("Discourse", "", "panel.html");
