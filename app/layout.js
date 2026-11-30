// import { Arvo, Plus_Jakarta_Sans } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import ToastProvider from "@/components/ui/ToastProvider";
import ChunkErrorRecovery from "@/components/ui/ChunkErrorRecovery";
import { ThemeProvider } from "@/lib/theme-context";
import ThemeBackground from "@/components/theme/ThemeBackground";
import ThemeModal from "@/components/theme/ThemeModal";
import {
  DEFAULT_THEME_ID,
  THEME_COOKIE_NAME,
  THEME_PREVIOUS_COOKIE_NAME,
  resolveThemeId,
  getThemeById,
  getThemeCssVars,
  buildThemeInitScript,
} from "@/lib/themes";

const Analytics = () => null;
const IS_PROD = process.env.NODE_ENV === "production";

async function getServerTheme() {
  try {
    const cookieStore = await cookies();
    const rawTheme = cookieStore.get(THEME_COOKIE_NAME)?.value;
    const prevTheme = cookieStore.get(THEME_PREVIOUS_COOKIE_NAME)?.value;
    const resolvedId = resolveThemeId(rawTheme, {
      fallbackId: prevTheme,
      isServer: true,
    });
    return getThemeById(resolvedId, { fallbackId: prevTheme, isServer: true });
  } catch {
    return getThemeById(DEFAULT_THEME_ID, { isServer: true });
  }
}

/*
const arvo = Arvo({
  weight: ["400", "700"],
  subsets: ["latin"],
  variable: "--font-arvo",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});
*/

export const metadata = {
  title: "MyTask — Manajemen Tugas Pintar",
  description: "Aplikasi manajemen tugas modern dengan desain glassmorphism minimalis & performa kilat.",
  manifest: "/manifest.json?v=2",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "64x64", type: "image/x-icon" },
      { url: "/icons/icon.svg", type: "image/svg+xml" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "MyTask",
  },
};

export async function generateViewport() {
  const initialThemeObj = await getServerTheme();
  return {
    width: "device-width",
    initialScale: 1,
    viewportFit: "cover",
    themeColor: initialThemeObj.themeColor,
    interactiveWidget: "resizes-content",
  };
}

export default async function RootLayout({ children }) {
  const initialThemeObj = await getServerTheme();
  const colorScheme = initialThemeObj.isLight ? "light" : "dark";
  const initialThemeVars = getThemeCssVars(initialThemeObj);
  const themeInitScript = buildThemeInitScript();

  return (
    <html
      lang="id"
      data-theme={initialThemeObj.id}
      data-color-scheme={colorScheme}
      className={`${colorScheme} font-sans`}
      style={initialThemeVars}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: themeInitScript,
          }}
        />
      </head>
      <body className="min-h-[100dvh] text-[var(--text-primary)] font-sans antialiased relative bg-[var(--theme-base-bg)]">
        <ChunkErrorRecovery />
        <ThemeProvider initialTheme={initialThemeObj.id}>
          {/* Dynamic Theme Background Canvas with WCAG AA Scrim Mask */}
          <ThemeBackground />

          {/* Page Content */}
          {children}

          {/* Dynamic Island Global Toast Provider */}
          <ToastProvider />

          {/* Fluid Glassmorphism Theme Selector Modal */}
          <ThemeModal />
        </ThemeProvider>

        {/* Service Worker PWA Background Registration (Production Only; Auto-Unregister in Dev/Preview) */}
        <script
          dangerouslySetInnerHTML={{
            __html: IS_PROD
              ? `
                if ('serviceWorker' in navigator) {
                  if (!window.__mytaskSwControllerBound) {
                    window.__mytaskSwControllerBound = true;
                    var refreshing = false;
                    navigator.serviceWorker.addEventListener('controllerchange', function() {
                      if (!refreshing && navigator.onLine) {
                        refreshing = true;
                        window.location.reload();
                      }
                    });
                  }
                  function registerSW() {
                    navigator.serviceWorker.register('/sw.js').then(function(reg) {
                      if (reg) {
                        reg.update().catch(function() {});
                      }
                    }).catch(function() {});
                  }
                  if (document.readyState === 'complete' || document.readyState === 'interactive') {
                    registerSW();
                  } else {
                    window.addEventListener('load', registerSW);
                  }
                }
              `
              : `
                if ('serviceWorker' in navigator) {
                  navigator.serviceWorker.getRegistrations().then(function(regs) {
                    regs.forEach(function(reg) {
                      reg.unregister().catch(function() {});
                    });
                  }).catch(function() {});
                  if ('caches' in window) {
                    caches.keys().then(function(keys) {
                      keys.forEach(function(key) {
                        if (key.indexOf('taskflow-') === 0) {
                          caches.delete(key).catch(function() {});
                        }
                      });
                    }).catch(function() {});
                  }
                }
              `,
          }}
        />
        {/* Vercel Web Analytics */}
        <Analytics />
      </body>
    </html>
  );
}
