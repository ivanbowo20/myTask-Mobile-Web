/**
 * Single Source of Truth untuk seluruh tema aplikasi MyTask.
 * Isomorphic (aman diimpor di Server Component `app/layout.js` maupun Client Component `lib/theme-context.js`).
 */

export const THEME_STORAGE_KEY = "taskflow_theme";
export const THEME_PREVIOUS_STORAGE_KEY = "taskflow_theme_previous";
export const THEME_SEASONAL_NOTIFIED_KEY = "taskflow_seasonal_fallback_notified";
export const THEME_COOKIE_NAME = "taskflow_theme";
export const THEME_PREVIOUS_COOKIE_NAME = "taskflow_theme_prev";
export const DEFAULT_THEME_ID = "dark-chocolate";
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365; // 1 tahun

const WIB_TIMEZONE = "Asia/Jakarta";

export const THEMES = [
  {
    id: "dark-chocolate",
    name: "Dark Chocolate",
    badge: "Espresso Obsidian",
    tagline: "Hangat & Mewah",
    description: "Nuansa obsidian espresso hangat dengan pendaran orbs amber gold yang mewah.",
    accentColor: "#D97706",
    accentHover: "#B45309",
    accentEnd: "#F59E0B",
    fabTextColor: "#0A0A0A",
    glowColor: "rgba(217, 119, 6, 0.4)",
    glowColorSubtle: "rgba(217, 119, 6, 0.15)",
    cardBg: "rgba(22, 17, 14, 0.55)",
    cardBgHover: "rgba(28, 22, 18, 0.68)",
    cardBorder: "rgba(255, 255, 255, 0.08)",
    cardBorderHover: "rgba(255, 255, 255, 0.16)",
    navBg: "rgba(16, 12, 10, 0.75)",
    baseBg: "#0C0A09",
    themeColor: "#0C0A09",
    textPrimary: "#FAFAFA",
    textSecondary: "#A1A1AA",
    textMuted: "#71717A",
    swatchColors: ["#0C0A09", "#78350F", "#D97706", "#F59E0B"],
    isDefault: true,
    isLight: false,
  },
  {
    id: "cosmic-galaxy",
    name: "Cosmic Galaxy",
    badge: "Deep Space",
    tagline: "Megah & Tenang",
    description:
      "Galaksi spiral berinti emas hangat, planet gas bercincin, dan lautan bintang kosmik dalam kaca obsidian Interstellar yang tenang & tajam.",
    accentColor: "#E2DCE8",
    accentHover: "#CEC6D8",
    accentEnd: "#C5BBD4",
    fabTextColor: "#0B0A10",
    glowColor: "rgba(138, 117, 158, 0.20)",
    glowColorSubtle: "rgba(138, 117, 158, 0.10)",
    cardBg: "rgba(13, 12, 18, 0.62)",
    cardBgHover: "rgba(19, 17, 26, 0.74)",
    cardBorder: "rgba(156, 138, 178, 0.16)",
    cardBorderHover: "rgba(226, 220, 232, 0.30)",
    navBg: "rgba(10, 9, 15, 0.86)",
    baseBg: "#070810",
    themeColor: "#070810",
    textPrimary: "#F5F3F7",
    textSecondary: "#B3AEBC",
    textMuted: "#7C7787",
    swatchColors: ["#070810", "#3B2F4A", "#8A759E", "#E2DCE8"],
    isDefault: false,
    isLight: false,
  },
  {
    id: "abyssal-teal",
    name: "Emerald Aurora",
    badge: "Northern Boreal",
    tagline: "Magis, Sejuk & Menenangkan",
    description:
      "Pemandangan aurora borealis hijau zamrud menari di atas pegunungan bersalju dan danau malam yang tenang, dipadukan dengan palet Luigi & kaca kristal obsidian.",
    accentColor: "#2DB15C",
    accentHover: "#259A4E",
    accentEnd: "#79CE67",
    fabTextColor: "#0A0A0A",
    glowColor: "rgba(45, 177, 92, 0.45)",
    glowColorSubtle: "rgba(45, 177, 92, 0.15)",
    cardBg: "rgba(13, 20, 16, 0.65)",
    cardBgHover: "rgba(18, 28, 22, 0.78)",
    cardBorder: "rgba(121, 206, 103, 0.20)",
    cardBorderHover: "rgba(121, 206, 103, 0.40)",
    navBg: "rgba(10, 16, 13, 0.85)",
    baseBg: "#0B120E",
    themeColor: "#0B120E",
    textPrimary: "#FAFAFA",
    textSecondary: "#A1A1AA",
    textMuted: "#71717A",
    swatchColors: ["#FFE3B3", "#C2DB6C", "#79CE67", "#2DB15C"],
    isDefault: false,
    isLight: false,
  },
  {
    id: "celestial-sky",
    name: "Celestial Sky",
    badge: "Daylight Ethereal",
    tagline: "Cerah, Sejuk & Produktif",
    description:
      "Hamparan langit biru cerah dengan arak-arakan awan lembut melayang tenang, dipadukan dengan kaca kristal es frosted yang nyaman di mata.",
    accentColor: "#0284C7",
    accentHover: "#0369A1",
    accentEnd: "#38BDF8",
    fabTextColor: "#FFFFFF",
    glowColor: "rgba(2, 132, 199, 0.40)",
    glowColorSubtle: "rgba(2, 132, 199, 0.15)",
    cardBg: "rgba(255, 255, 255, 0.68)",
    cardBgHover: "rgba(255, 255, 255, 0.82)",
    cardBorder: "rgba(186, 230, 253, 0.55)",
    cardBorderHover: "rgba(14, 165, 233, 0.50)",
    navBg: "rgba(240, 249, 255, 0.88)",
    baseBg: "#3172B8",
    themeColor: "#3172B8",
    textPrimary: "#0F172A",
    textSecondary: "#334155",
    textMuted: "#64748B",
    swatchColors: ["#3172B8", "#8CBEE8", "#0284C7", "#FFFFFF"],
    isDefault: false,
    isLight: true,
  },
  {
    id: "winter-frost",
    name: "Winter Frost",
    badge: "Arctic Glacial",
    tagline: "Dingin, Tenang & Elegan",
    description:
      "Atmosfer pegunungan musim dingin dengan pohon cemara pixel art bersalju, rintik salju melayang, dan kaca kristal es arktik.",
    accentColor: "#1E40AF",
    accentHover: "#1D4ED8",
    accentEnd: "#2563EB",
    fabTextColor: "#FFFFFF",
    glowColor: "rgba(37, 99, 235, 0.45)",
    glowColorSubtle: "rgba(30, 64, 175, 0.20)",
    cardBg: "rgba(14, 24, 46, 0.80)",
    cardBgHover: "rgba(20, 34, 64, 0.88)",
    cardBorder: "rgba(186, 230, 253, 0.22)",
    cardBorderHover: "rgba(56, 189, 248, 0.45)",
    navBg: "rgba(14, 24, 44, 0.88)",
    baseBg: "#121E36",
    themeColor: "#121E36",
    textPrimary: "#F8FAFC",
    textSecondary: "#E2E8F0",
    textMuted: "#CBD5E1",
    swatchColors: ["#121E36", "#1E3254", "#1E40AF", "#F8FAFC"],
    isDefault: false,
    isLight: false,
  },
  {
    id: "christmas-square",
    name: "Christmas Square",
    badge: "Event Natal",
    tagline: "Hangat, Meriah & Tenang",
    description:
      "Alun-alun kota malam bergaya New York pixel art dengan pohon Natal kelap-kelip, salju lembut, dan lalu lintas dua arah dalam kaca biru navy beraksen maroon.",
    accentColor: "#C81E45",
    accentHover: "#A9173A",
    accentEnd: "#E11D48",
    fabTextColor: "#FFFFFF",
    glowColor: "rgba(200, 30, 69, 0.42)",
    glowColorSubtle: "rgba(200, 30, 69, 0.16)",
    cardBg: "rgba(11, 18, 36, 0.78)",
    cardBgHover: "rgba(16, 26, 52, 0.86)",
    cardBorder: "rgba(248, 250, 252, 0.14)",
    cardBorderHover: "rgba(225, 29, 72, 0.42)",
    navBg: "rgba(9, 15, 31, 0.88)",
    baseBg: "#080E1E",
    themeColor: "#080E1E",
    textPrimary: "#F8FAFC",
    textSecondary: "#CBD5E1",
    textMuted: "#94A3B8",
    swatchColors: ["#080E1E", "#123824", "#C81E45", "#F8FAFC"],
    isDefault: false,
    isLight: false,
    seasonal: {
      startMonth: 11,
      startDay: 30,
      endMonth: 1,
      endDay: 15,
      periodLabel: "Edisi Terbatas · 30 Nov – 15 Jan",
      featured: true,
    },
  },
];

const THEME_MAP = Object.fromEntries(THEMES.map((t) => [t.id, t]));

/**
 * Mengembalikan daftar ID tema musiman yang dibuka paksa via env bypass (khusus dev/testing).
 */
export function getForcedSeasonalThemes() {
  const raw = process.env.NEXT_PUBLIC_FORCE_SEASONAL_THEMES || "";
  if (!raw || typeof raw !== "string") return [];
  return raw
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * Mengekstrak { year, month (1-12), day (1-31) }.
 * - SSR (`isServer: true`): menggunakan zona waktu WIB Jakarta (Asia/Jakarta, UTC+7).
 * - Client (`isServer: false`): menggunakan waktu lokal perangkat pengguna.
 */
export function getCalendarParts(now = new Date(), { isServer = false } = {}) {
  const date = now instanceof Date ? now : new Date(now);
  if (isServer) {
    try {
      const formatter = new Intl.DateTimeFormat("en-US", {
        timeZone: WIB_TIMEZONE,
        year: "numeric",
        month: "numeric",
        day: "numeric",
      });
      const parts = formatter.formatToParts(date);
      const year = Number(parts.find((p) => p.type === "year")?.value);
      const month = Number(parts.find((p) => p.type === "month")?.value);
      const day = Number(parts.find((p) => p.type === "day")?.value);
      if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
        return { year, month, day };
      }
    } catch {
      // Fallback manual offset UTC+7 jika Intl timezone tidak tersedia
      const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
      const wibDate = new Date(wibMs);
      return {
        year: wibDate.getUTCFullYear(),
        month: wibDate.getUTCMonth() + 1,
        day: wibDate.getUTCDate(),
      };
    }
  }

  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

/**
 * Mengevaluasi apakah { month, day } berada dalam jendela musiman (termasuk lintas tahun 1 Des – 15 Jan).
 */
export function isWithinSeasonalWindow(seasonal, { month, day }) {
  if (!seasonal) return true;
  const { startMonth, startDay, endMonth, endDay } = seasonal;
  const afterStart = month > startMonth || (month === startMonth && day >= startDay);
  const beforeEnd = month < endMonth || (month === endMonth && day <= endDay);
  if (startMonth <= endMonth) {
    return afterStart && beforeEnd;
  }
  return afterStart || beforeEnd;
}

/**
 * Normalisasi ID tema (termasuk migrasi ID lama `gradient-ascii` -> `abyssal-teal`
 * dan `soft-aurora` -> `cosmic-galaxy`).
 * Mengembalikan `null` jika ID tidak dikenal dalam katalog `THEMES`.
 */
export function normalizeThemeId(rawId) {
  if (typeof rawId !== "string" || !rawId) return null;
  const trimmed = rawId.trim();
  const migrated =
    trimmed === "gradient-ascii"
      ? "abyssal-teal"
      : trimmed === "soft-aurora"
        ? "cosmic-galaxy"
        : trimmed;
  return THEME_MAP[migrated] ? migrated : null;
}

/**
 * Mengembalikan objek tema mentah berdasarkan ID tanpa mengecek status musiman.
 */
export function getRawThemeById(rawId) {
  const normalized = normalizeThemeId(rawId);
  return normalized ? THEME_MAP[normalized] : null;
}

/**
 * Mengembalikan `true` jika tema valid dan bersifat permanen (non-seasonal).
 */
export function isPermanentThemeId(rawId) {
  const themeObj = getRawThemeById(rawId);
  return Boolean(themeObj && !themeObj.seasonal);
}

/**
 * Mengecek apakah tema sedang tersedia untuk diakses pengguna saat ini.
 * Memperhitungkan env bypass (`NEXT_PUBLIC_FORCE_SEASONAL_THEMES`) terlebih dahulu.
 */
export function isThemeAvailable(themeOrId, options = {}) {
  const themeObj =
    typeof themeOrId === "string" ? getRawThemeById(themeOrId) : themeOrId;
  if (!themeObj) return false;
  if (!themeObj.seasonal) return true;

  const forced = getForcedSeasonalThemes();
  if (forced.includes("all") || forced.includes(themeObj.id)) {
    return true;
  }

  const parts = getCalendarParts(options.now, { isServer: Boolean(options.isServer) });
  return isWithinSeasonalWindow(themeObj.seasonal, parts);
}

/**
 * Mengembalikan daftar tema yang tersedia pada waktu saat ini.
 */
export function getAvailableThemes(options = {}) {
  return THEMES.filter((t) => isThemeAvailable(t, options));
}

/**
 * Menghasilkan kunci siklus tahunan unik untuk deduplikasi toast pasca-event per musim.
 */
export function getSeasonalCycleKey(themeOrId, options = {}) {
  const themeObj =
    typeof themeOrId === "string" ? getRawThemeById(themeOrId) : themeOrId;
  if (!themeObj) return "";
  const { year, month } = getCalendarParts(options.now, {
    isServer: Boolean(options.isServer),
  });
  const seasonYear = month >= 11 ? year + 1 : year;
  return `${themeObj.id}:${seasonYear}`;
}

/**
 * Mengembalikan ID tema yang valid dan sedang aktif.
 * Jika `rawId` adalah tema musiman yang telah berakhir, otomatis jatuh ke `fallbackId` (permanen) atau `DEFAULT_THEME_ID`.
 */
export function resolveThemeId(rawId, options = {}) {
  const normalized = normalizeThemeId(rawId);
  if (normalized && isThemeAvailable(normalized, options)) {
    return normalized;
  }

  const normalizedFallback = normalizeThemeId(options.fallbackId);
  if (normalizedFallback && isPermanentThemeId(normalizedFallback)) {
    return normalizedFallback;
  }

  return DEFAULT_THEME_ID;
}

/**
 * Mengembalikan objek konfigurasi tema lengkap berdasarkan ID (selalu aman & tersedia).
 */
export function getThemeById(themeId, options = {}) {
  const validId = resolveThemeId(themeId, options);
  return THEME_MAP[validId] || THEMES[0];
}

/**
 * Menghasilkan objek CSS custom properties untuk disuntikkan ke `<html style={...}>` (SSR)
 * maupun diaplikasikan langsung pada `document.documentElement.style` (Client).
 */
export function getThemeCssVars(themeOrId) {
  const themeObj =
    typeof themeOrId === "string" || !themeOrId
      ? getThemeById(themeOrId)
      : themeOrId;

  return {
    "--theme-accent": themeObj.accentColor,
    "--theme-accent-hover": themeObj.accentHover,
    "--theme-accent-end": themeObj.accentEnd,
    "--theme-fab-text": themeObj.fabTextColor,
    "--theme-glow": themeObj.glowColor,
    "--theme-glow-subtle": themeObj.glowColorSubtle,
    "--glass-bg": themeObj.cardBg,
    "--glass-bg-hover": themeObj.cardBgHover,
    "--glass-border": themeObj.cardBorder,
    "--glass-border-hover": themeObj.cardBorderHover,
    "--theme-nav-bg": themeObj.navBg,
    "--theme-base-bg": themeObj.baseBg,
    "--text-primary": themeObj.textPrimary,
    "--text-secondary": themeObj.textSecondary,
    "--text-muted": themeObj.textMuted,
  };
}

/**
 * Membangun inline script `<head>` sinkron dari sumber kebenaran `THEMES`.
 * Menangani 4 skenario tanpa flash (0ms zero FOUC):
 * 1. Migrasi pengguna lama yang baru punya `localStorage` tapi belum punya Cookie SSR.
 * 2. HTML hasil cache Service Worker (offline PWA) yang mungkin membawa `data-theme` versi lama.
 * 3. Evaluasi jadwal tema musiman berbasis waktu lokal perangkat + auto-fallback ke tema sebelumnya.
 * 4. Sinkronisasi instan `<meta name="theme-color">` agar status bar HP langsung serasi.
 */
export function buildThemeInitScript() {
  const serializedThemes = {};
  for (const t of THEMES) {
    serializedThemes[t.id] = {
      l: Boolean(t.isLight),
      tc: t.themeColor,
      v: getThemeCssVars(t),
      s: t.seasonal
        ? {
            sm: t.seasonal.startMonth,
            sd: t.seasonal.startDay,
            em: t.seasonal.endMonth,
            ed: t.seasonal.endDay,
          }
        : null,
    };
  }
  const forcedSeasonal = getForcedSeasonalThemes();

  return `(function(){try{var K=${JSON.stringify(THEME_STORAGE_KEY)};var P=${JSON.stringify(THEME_PREVIOUS_STORAGE_KEY)};var C=${JSON.stringify(THEME_COOKIE_NAME)};var M=${JSON.stringify(serializedThemes)};var F=${JSON.stringify(forcedSeasonal)};var DEF=${JSON.stringify(DEFAULT_THEME_ID)};var r=document.documentElement;var ssr=r.getAttribute('data-theme');var ls=null;var prev=null;try{ls=localStorage.getItem(K);prev=localStorage.getItem(P);}catch(e){}if(ls==='gradient-ascii'){ls='abyssal-teal';try{localStorage.setItem(K,ls);}catch(e){}}else if(ls==='soft-aurora'){ls='cosmic-galaxy';try{localStorage.setItem(K,ls);}catch(e){}}var now=new Date();var mo=now.getMonth()+1;var da=now.getDate();function isAvail(id){var c=M[id];if(!c)return false;if(!c.s)return true;if(F.indexOf('all')!==-1||F.indexOf(id)!==-1)return true;var s=c.s;var after=mo>s.sm||(mo===s.sm&&da>=s.sd);var before=mo<s.em||(mo===s.em&&da<=s.ed);return s.sm<=s.em?(after&&before):(after||before);}var prevSafe=(prev&&M[prev]&&!M[prev].s)?prev:DEF;var expiredSeasonal=Boolean(ls&&M[ls]&&M[ls].s&&!isAvail(ls));var active=DEF;if(ls&&isAvail(ls)){active=ls;}else if(expiredSeasonal){active=prevSafe;}else if(ssr&&isAvail(ssr)){active=ssr;}else{active=prevSafe;}var cfg=M[active];if(!cfg)return;var sec=location.protocol==='https:'?'; Secure':'';var hasCookie=document.cookie.indexOf(C+'='+encodeURIComponent(active))!==-1;if(!hasCookie&&!expiredSeasonal){document.cookie=C+'='+encodeURIComponent(active)+'; Path=/; Max-Age=${THEME_COOKIE_MAX_AGE}; SameSite=Lax'+sec;}if(!ls&&active){try{localStorage.setItem(K,active);}catch(e){}}if(ssr!==active){r.setAttribute('data-theme',active);r.setAttribute('data-color-scheme',cfg.l?'light':'dark');r.classList.remove(cfg.l?'dark':'light');r.classList.add(cfg.l?'light':'dark');var vars=cfg.v;for(var p in vars){r.style.setProperty(p,vars[p]);}}var metas=document.querySelectorAll('meta[name="theme-color"]');if(metas.length){for(var i=0;i<metas.length;i++){metas[i].setAttribute('content',cfg.tc);}}else if(document.head){var m=document.createElement('meta');m.setAttribute('name','theme-color');m.setAttribute('content',cfg.tc);document.head.appendChild(m);}}catch(e){}})();`;
}

