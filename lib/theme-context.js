'use client';

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useLayoutEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { toast } from "@/lib/use-toast";
import {
  THEMES,
  THEME_STORAGE_KEY,
  THEME_PREVIOUS_STORAGE_KEY,
  THEME_SEASONAL_NOTIFIED_KEY,
  THEME_COOKIE_NAME,
  THEME_PREVIOUS_COOKIE_NAME,
  THEME_COOKIE_MAX_AGE,
  DEFAULT_THEME_ID,
  normalizeThemeId,
  getRawThemeById,
  isPermanentThemeId,
  isThemeAvailable,
  getAvailableThemes,
  getSeasonalCycleKey,
  resolveThemeId,
  getThemeById,
  getThemeCssVars,
} from "@/lib/themes";

export { THEMES };

const useIsomorphicLayoutEffect =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function persistCookieValue(name, value) {
  if (typeof document === "undefined" || !value) return;
  try {
    const isSecure =
      typeof window !== "undefined" && window.location?.protocol === "https:";
    document.cookie = `${name}=${encodeURIComponent(
      value
    )}; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax${
      isSecure ? "; Secure" : ""
    }`;
  } catch (err) {
    console.warn(`Gagal menyimpan ${name} ke cookie:`, err);
  }
}

function persistThemeCookie(themeId) {
  persistCookieValue(THEME_COOKIE_NAME, themeId);
}

function persistPreviousPermanentTheme(themeId) {
  if (!isPermanentThemeId(themeId)) return;
  persistCookieValue(THEME_PREVIOUS_COOKIE_NAME, themeId);
  try {
    localStorage.setItem(THEME_PREVIOUS_STORAGE_KEY, themeId);
  } catch {
    // Abaikan jika storage terbatas
  }
}

function readPreviousPermanentTheme() {
  try {
    const prev = normalizeThemeId(localStorage.getItem(THEME_PREVIOUS_STORAGE_KEY));
    if (prev && isPermanentThemeId(prev)) {
      return prev;
    }
  } catch {
    // Abaikan jika storage tidak tersedia
  }
  return DEFAULT_THEME_ID;
}

function syncMetaThemeColor(color) {
  if (typeof document === "undefined" || !color) return;
  try {
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    if (metas.length > 0) {
      metas.forEach((meta) => {
        if (meta.getAttribute("content") !== color) {
          meta.setAttribute("content", color);
        }
      });
    } else if (document.head) {
      const meta = document.createElement("meta");
      meta.setAttribute("name", "theme-color");
      meta.setAttribute("content", color);
      document.head.appendChild(meta);
    }
  } catch {
    // Abaikan jika head belum siap
  }
}

const ThemeContext = createContext({
  theme: DEFAULT_THEME_ID,
  currentTheme: THEMES[0],
  setTheme: () => {},
  isThemeModalOpen: false,
  openThemeModal: () => {},
  closeThemeModal: () => {},
  themes: THEMES.filter((t) => !t.seasonal),
  featuredThemes: [],
  regularThemes: THEMES.filter((t) => !t.seasonal),
  isMounted: false,
});

export function ThemeProvider({ children, initialTheme = DEFAULT_THEME_ID }) {
  const safeInitialTheme = resolveThemeId(initialTheme, { isServer: typeof window === "undefined" });
  const [theme, setThemeState] = useState(safeInitialTheme);
  const [availableThemes, setAvailableThemes] = useState(() =>
    getAvailableThemes({ isServer: typeof window === "undefined" })
  );
  const [isThemeModalOpen, setIsThemeModalOpen] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const pendingExpiryNoticeRef = useRef(null);

  // Apply unified theme tokens & dynamic mobile status bar color to root HTML element
  const applyThemeTokens = useCallback((themeId) => {
    if (typeof document === "undefined") return;
    const themeObj = getThemeById(themeId, { isServer: false });
    const root = document.documentElement;
    const colorScheme = themeObj.isLight ? "light" : "dark";

    root.setAttribute("data-theme", themeObj.id);
    root.setAttribute("data-color-scheme", colorScheme);
    if (themeObj.isLight) {
      root.classList.remove("dark");
      root.classList.add("light");
    } else {
      root.classList.remove("light");
      root.classList.add("dark");
    }

    const cssVars = getThemeCssVars(themeObj);
    for (const [prop, val] of Object.entries(cssVars)) {
      root.style.setProperty(prop, val);
    }

    syncMetaThemeColor(themeObj.themeColor);
  }, []);

  // Pre-paint sync: evaluasi tema lokal, jadwal event musiman, dan auto-fallback ke tema sebelumnya
  useIsomorphicLayoutEffect(() => {
    const clientAvailable = getAvailableThemes({ isServer: false });
    setAvailableThemes(clientAvailable);

    const prevPermanent = readPreviousPermanentTheme();
    let resolved = resolveThemeId(safeInitialTheme, {
      fallbackId: prevPermanent,
      isServer: false,
    });

    try {
      const rawStored = localStorage.getItem(THEME_STORAGE_KEY);
      const normalizedStored = normalizeThemeId(rawStored);
      if ((rawStored === "gradient-ascii" || rawStored === "soft-aurora") && normalizedStored) {
        localStorage.setItem(THEME_STORAGE_KEY, normalizedStored);
      }

      const domTheme = normalizeThemeId(
        document.documentElement.getAttribute("data-theme")
      );

      if (normalizedStored) {
        const storedObj = getRawThemeById(normalizedStored);
        if (storedObj && isThemeAvailable(storedObj, { isServer: false })) {
          resolved = normalizedStored;
        } else if (storedObj && storedObj.seasonal) {
          // Tema musiman telah berakhir -> kembali ke tema permanen sebelumnya
          resolved = prevPermanent;
          localStorage.setItem(THEME_STORAGE_KEY, resolved);

          const cycleKey = getSeasonalCycleKey(storedObj, { isServer: false });
          const alreadyNotified = localStorage.getItem(THEME_SEASONAL_NOTIFIED_KEY);
          if (cycleKey && alreadyNotified !== cycleKey) {
            const fallbackObj = getThemeById(resolved, { isServer: false });
            pendingExpiryNoticeRef.current = {
              cycleKey,
              expiredName: storedObj.name,
              fallbackName: fallbackObj.name,
            };
          }
        }
      } else if (domTheme && isThemeAvailable(domTheme, { isServer: false })) {
        resolved = domTheme;
        localStorage.setItem(THEME_STORAGE_KEY, domTheme);
      } else {
        localStorage.setItem(THEME_STORAGE_KEY, resolved);
      }

      if (isPermanentThemeId(resolved)) {
        persistPreviousPermanentTheme(resolved);
      }
    } catch {
      const domTheme = normalizeThemeId(
        document.documentElement.getAttribute("data-theme")
      );
      if (domTheme && isThemeAvailable(domTheme, { isServer: false })) {
        resolved = domTheme;
      }
    }

    setThemeState((prev) => (prev === resolved ? prev : resolved));
    applyThemeTokens(resolved);
    persistThemeCookie(resolved);
    setIsMounted(true);
  }, [applyThemeTokens, safeInitialTheme]);

  // Tampilkan 1x toast ramah setelah hidrasi selesai apabila tema musiman baru saja berakhir
  useEffect(() => {
    if (!isMounted || !pendingExpiryNoticeRef.current) return;
    const notice = pendingExpiryNoticeRef.current;
    pendingExpiryNoticeRef.current = null;

    try {
      localStorage.setItem(THEME_SEASONAL_NOTIFIED_KEY, notice.cycleKey);
    } catch {
      // Abaikan jika localStorage tidak bisa ditulis
    }

    toast.info(
      `Periode event "${notice.expiredName}" telah berakhir. Tema dikembalikan ke "${notice.fallbackName}". Sampai jumpa Natal berikutnya.`
    );
  }, [isMounted]);

  // Multi-tab theme sync via storage event listener
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === THEME_STORAGE_KEY && e.newValue) {
        const nextTheme = normalizeThemeId(e.newValue);
        if (nextTheme && isThemeAvailable(nextTheme, { isServer: false })) {
          setThemeState(nextTheme);
          applyThemeTokens(nextTheme);
          persistThemeCookie(nextTheme);
          if (isPermanentThemeId(nextTheme)) {
            persistPreviousPermanentTheme(nextTheme);
          }
        }
      }
    };

    window.addEventListener("storage", handleStorageChange);
    return () => window.removeEventListener("storage", handleStorageChange);
  }, [applyThemeTokens]);

  const setTheme = useCallback(
    (newThemeId, showToastNotification = true) => {
      const normalizedId = normalizeThemeId(newThemeId);
      if (!normalizedId || !isThemeAvailable(normalizedId, { isServer: false })) {
        return;
      }
      const targetTheme = getThemeById(normalizedId, { isServer: false });

      // Prevent redundant work and toast notification if theme is already active
      if (targetTheme.id === theme) return;

      // Simpan tema permanen terakhir sebelum berpindah ke tema musiman
      if (targetTheme.seasonal && isPermanentThemeId(theme)) {
        persistPreviousPermanentTheme(theme);
      } else if (!targetTheme.seasonal) {
        persistPreviousPermanentTheme(targetTheme.id);
      }

      setThemeState(targetTheme.id);
      applyThemeTokens(targetTheme.id);
      persistThemeCookie(targetTheme.id);

      try {
        localStorage.setItem(THEME_STORAGE_KEY, targetTheme.id);
      } catch (err) {
        console.warn("Gagal menyimpan tema ke localStorage:", err);
      }

      if (showToastNotification) {
        toast.success(`Tema "${targetTheme.name}" aktif`);
      }
    },
    [theme, applyThemeTokens]
  );

  const openThemeModal = useCallback(() => setIsThemeModalOpen(true), []);
  const closeThemeModal = useCallback(() => setIsThemeModalOpen(false), []);

  const currentTheme = getThemeById(theme, { isServer: false });

  const { featuredThemes, regularThemes } = useMemo(() => {
    const featured = [];
    const regular = [];
    for (const item of availableThemes) {
      if (item.seasonal?.featured) {
        featured.push(item);
      } else {
        regular.push(item);
      }
    }
    return { featuredThemes: featured, regularThemes: regular };
  }, [availableThemes]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        currentTheme,
        setTheme,
        isThemeModalOpen,
        openThemeModal,
        closeThemeModal,
        themes: availableThemes,
        featuredThemes,
        regularThemes,
        isMounted,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}


