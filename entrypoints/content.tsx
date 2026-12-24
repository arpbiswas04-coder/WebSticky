import { mount } from "../core/Overlay";
export default defineContentScript({
  matches: ["http://*/*", "https://*/*"],
  registration: "runtime",
  main(ctx) {
    if (document.contentType === "text/html") ctx.onInvalidated(mount());
  },
});
