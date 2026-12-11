// A random id for this browser, kept in localStorage. Student logins are tied to
// it (a few devices per account), and so are the lecture media links.
const KEY = "device_id";
let memory = null;

function randomId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join("");
}

export function getDeviceId() {
  if (typeof window === "undefined") return null;
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = randomId();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // storage blocked (private mode): same id until the tab closes
    memory ??= randomId();
    return memory;
  }
}
