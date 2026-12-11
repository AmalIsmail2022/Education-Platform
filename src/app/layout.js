import { Suspense } from "react";
import { Cairo, Inter, Reem_Kufi } from "next/font/google";
import "./globals.css";
import "./rtl.css";
import "./teal-theme.css";
import StoreProvider from "@/components/StoreProvider";
import Header from "@/components/header/Header";
import Footer from "@/components/footer/Footer";
import ServiceWorker from "@/components/ServiceWorker";
import Loader from "@/components/loader/Loader";
import { getLang } from "@/i18n/server";
import { translate } from "@/i18n/core";

// Arabic text uses Cairo (see rtl.css); English keeps the site's Segoe UI
const cairo = Cairo({ subsets: ["arabic", "latin"], variable: "--font-cairo", display: "swap" });
// the logo's word «المنهج» (components/logo)
const reemKufi = Reem_Kufi({ subsets: ["arabic"], weight: "700", variable: "--font-logo", display: "swap" });
// English text on the home page (the Edunox theme's font)
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export async function generateMetadata() {
  const lang = await getLang();
  const brand = translate(lang, "brand.name");
  return {
    title: { default: brand, template: `%s | ${brand}` },
    description: translate(lang, "mission.text"),
    applicationName: brand,
    // installed on an iPhone: full screen, dark status bar, short name under the icon
    appleWebApp: { capable: true, title: "المنهج", statusBarStyle: "black-translucent" },
  };
}

// phone browser bar colour follows the page theme; pinch zoom stays allowed
export const viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#292b2c" },
    { media: "(prefers-color-scheme: dark)", color: "#131418" },
  ],
};

// <html> is part of the static shell, so its lang/dir are set from the cookie
// by this script before the first paint (no left-to-right flash for Arabic)
// The same script applies the saved light/dark choice (no theme cookie = follow the device).
// Every visitor gets the home page's teal look: data-brand="teal" is on <html> below (teal-theme.css).
const setDirection = `try{var h=document.documentElement,c=document.cookie,m=c.match(/(?:^|; )lang=(ar|en)/);if(m){h.lang=m[1];h.dir=m[1]==="ar"?"rtl":"ltr";}var t=c.match(/(?:^|; )theme=(light|dark)/);if(t)h.setAttribute("data-theme",t[1]);}catch(e){}`;

// reads the "lang" cookie, so it renders per request inside the Suspense below
async function Providers({ children }) {
  return <StoreProvider lang={await getLang()}>{children}</StoreProvider>;
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" dir="ltr" data-brand="teal" className={`${cairo.variable} ${reemKufi.variable} ${inter.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: setDirection }} />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/npm/bootstrap-icons@1.11.3/font/bootstrap-icons.min.css"
        />
      </head>
      <body>
        {/* Creating the Redux store calls Math.random() and the language comes
            from a cookie, so the app renders per request. Every page loads its
            data in the browser anyway. */}
        <Suspense fallback={<Loader page />}>
          <Providers>
            <Header />
            {children}
            <Footer />
          </Providers>
          <ServiceWorker />
        </Suspense>
      </body>
    </html>
  );
}
