// Web app manifest: lets phones and desktops install the academy as an app.
// Served at /manifest.webmanifest; Next adds the <link> to every page.
export default function manifest() {
  return {
    id: "/",
    name: "Al-Manhaj | المنهج",
    short_name: "المنهج",
    description: "Courses, lectures, quizzes, timetable and grades in one place.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#131418",
    theme_color: "#0d6770",
    categories: ["education"],
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/maskable", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
