import { defineConfig } from "wxt";
export default defineConfig({
  hooks: {
    "build:manifestGenerated": (_, manifest) => {
      delete manifest.host_permissions;
    },
  },
  manifest: {
    name: "WebSticky",
    description:
      "Attach sticky notes and highlights to web pages, organize them locally and set reminders to revisit what matters.",
    minimum_chrome_version: "125",
    content_security_policy: {
      extension_pages:
        "default-src 'self'; script-src 'self'; object-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'",
    },
    permissions: [
      "activeTab",
      "storage",
      "scripting",
      "sidePanel",
      "contextMenus",
      "alarms",
      "notifications",
    ],
    optional_host_permissions: ["https://*/*", "http://*/*"],
    commands: Object.fromEntries(
      ["new", "toggle", "attach", "library"].map((name, i) => [
        name,
        {
          description: "WebSticky " + name,
          suggested_key: { default: "Alt+Shift+" + "NYUL"[i] },
        },
      ]),
    ),
  },
});
