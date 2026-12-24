import { defineConfig } from "wxt";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  hooks: {
    "build:manifestGenerated": (_, manifest) => {
      delete manifest.host_permissions;
    },
  },
  vite: () => ({ plugins: [tailwind()] }),
  manifest: {
    name: "WebSticky",
    description: "Make the internet your personal notebook.",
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
