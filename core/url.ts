const tracking = /^(utm_|gclid$|fbclid$|msclkid$)/i;
const sensitive =
  /token|secret|password|(?:^|[_-])auth(?:entication|orization)?$|session|^code$|api[._-]?key|signature|^pass(word)?$|^jwt$|^otp$|^access_key$/i;
export function clean(raw: string, fragment = true) {
  const u = new URL(raw);
  if (!["http:", "https:", "chrome-extension:"].includes(u.protocol))
    throw Error("Unsupported page");
  u.username = u.password = "";
  for (const key of [...u.searchParams.keys()])
    if (tracking.test(key) || sensitive.test(key)) u.searchParams.delete(key);
  if (!fragment || privateFragment(u.hash)) u.hash = "";
  u.pathname = u.pathname.replace(/\/+$/, "");
  return u.href;
}
function privateFragment(value: string) {
  try {
    return /token|password|secret|code=|auth=|session|signature|api[._-]?key|jwt=/i.test(
      decodeURIComponent(value),
    );
  } catch {
    return true;
  }
}
export function webPage(raw: string) {
  try {
    const u = new URL(raw);
    return (
      /^https?:$/.test(u.protocol) &&
      !u.username &&
      !u.password &&
      u.hostname !== "chromewebstore.google.com" &&
      !(
        u.hostname === "chrome.google.com" && u.pathname.startsWith("/webstore")
      ) &&
      !/\.pdf\/?$/i.test(u.pathname)
    );
  } catch {
    return false;
  }
}
export function sensitivePage(raw: string) {
  try {
    const u = new URL(raw);
    return !!(
      u.username ||
      u.password ||
      privateFragment(u.hash) ||
      [...u.searchParams.keys()].some((k) => sensitive.test(k)) ||
      /(^|\/)(signin|sign-in|login|checkout|payments?|reset-password|oauth2?|banking)(\/|$)/i.test(
        decodeURIComponent(u.pathname),
      )
    );
  } catch {
    return true;
  }
}
export function safeLink(raw: string) {
  try {
    const u = new URL(raw);
    return (
      /^https?:\/\//i.test(raw) &&
      !u.username &&
      !u.password &&
      !privateFragment(u.hash) &&
      ![...u.searchParams.keys()].some((k) => sensitive.test(k))
    );
  } catch {
    return false;
  }
}
