// Browser-only test fixture. Bundled in memory by tests/anchoring.mjs.
import React from "react";
import { hydrateRoot } from "react-dom/client";
import { createSSRApp, h, ref } from "vue";
import "@angular/compiler";
import { Component, signal } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
const host = document.querySelector("test-app");
const framework = location.search.slice(1);
const row = (key) => ({ id: "slot", "data-item-id": key });
const text = "Open the field journal";
if (framework === "react") {
  function App() {
    const [key, set] = React.useState("alpha");
    window.recycle = set;
    return React.createElement("p", { ...row(key), key }, text);
  }
  hydrateRoot(host, React.createElement(App));
} else if (framework === "vue") {
  const id = ref("alpha");
  window.recycle = (k) => (id.value = k);
  createSSRApp({
    render: () => h("p", { ...row(id.value), key: id.value }, text),
  }).mount(host);
} else {
  class App {
    key = signal("alpha");
  }
  Component({
    selector: "test-app",
    standalone: true,
    template:
      '<p id="slot" [attr.data-item-id]="key()">Open the field journal</p>',
  })(App);
  bootstrapApplication(App).then((app) => {
    window.recycle = (k) => app.components[0].instance.key.set(k);
  });
}
