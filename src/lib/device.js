import "server-only";

// Every browser keeps a random id (utils/device.js) and sends it as the
// X-Device-Id header; media links check it through a cookie instead
// (see services/playService.js), since <video> requests can't send headers.
export const DEVICE_HEADER = "x-device-id";
const VALID = /^[A-Za-z0-9-]{16,64}$/;

// how many browsers/phones one student account may use (the admin can reset them)
export const MAX_DEVICES = Math.max(1, Number(process.env.STUDENT_MAX_DEVICES) || 2);

const valid = (id) => (id && VALID.test(id) ? id : null);

export function deviceIdOf(request) {
  return valid(request.headers.get(DEVICE_HEADER));
}

// "Chrome on Windows", shown to the admin next to each device
export function deviceLabel(userAgent = "") {
  const browser =
    [["Edg/", "Edge"], ["OPR/", "Opera"], ["SamsungBrowser", "Samsung Internet"], ["Firefox/", "Firefox"], ["Chrome/", "Chrome"], ["Safari/", "Safari"]].find(
      ([needle]) => userAgent.includes(needle)
    )?.[1] ?? "Browser";
  const os =
    [["Android", "Android"], ["iPhone", "iPhone"], ["iPad", "iPad"], ["Windows", "Windows"], ["Mac OS", "Mac"], ["Linux", "Linux"]].find(([needle]) =>
      userAgent.includes(needle)
    )?.[1] ?? "unknown system";
  return `${browser} on ${os}`;
}
