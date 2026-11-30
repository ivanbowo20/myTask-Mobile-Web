/**
 * Palet warna & utilitas PRNG deterministik untuk mesin pixel art Christmas Square.
 * Kalibrasi warna: Biru Navy malam, Hijau Gelap Daun Cemara, Merah Maroon, dan Putih Salju.
 */

export function seededRandom(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export const CHRISTMAS_PALETTE = {
  // Gradasi langit malam biru navy
  skyBands: ['#060B18', '#080F22', '#0B152E', '#0F1C3B', '#142347'],

  // Bintang langit
  starWhite: '#F8FAFC',
  starBlue: '#BFDBFE',
  starGold: '#FEF08A',

  // Gedung pencakar langit NYC (far & near)
  farBuildingDark: '#0F1A33',
  farBuildingMid: '#152445',
  farBuildingRoof: '#CBD5E1',

  nearBuildingShadow: '#070C1A',
  nearBuildingBase: '#0C1428',
  nearBuildingLight: '#131E3A',
  buildingWindowOff: '#101A32',
  buildingWindowWarm: '#FDE047',
  buildingWindowAmber: '#FBBF24',
  buildingWindowSoft: '#FEF08A',

  // Salju & atap
  snowPure: '#F8FAFC',
  snowShade: '#CBD5E1',
  snowShadow: '#94A3B8',

  // Antena & lobi kaca modern gedung NYC (lembut redup bervariasi)
  antennaPole: '#334155',
  antennaBeacon: '#EF4444',
  antennaHalo: 'rgba(239, 68, 68, 0.32)',
  lobbyCornice: '#1B2844',
  lobbyMullion: '#091020',
  lobbyMullionHighlight: '#1A2847',
  lobbyCanopy: '#243452',
  lobbyGlassDark: '#0D172E',
  lobbyGlassReflect: '#162647',
  lobbyGlassWarmDim: '#5B4D31',
  lobbyGlassWarmSoft: '#8A7342',
  lobbyGlassWarmFloor: '#252635',
  lobbyEntryWarm: '#A88C4A',
  lobbyEntryCore: '#D6B86C',

  // Kabel & bohlam untaian antar gedung
  garlandWire: '#1E293B',
  garlandColors: ['#F43F5E', '#22C55E', '#FACC15', '#38BDF8', '#FEF08A'],

  // Dinding alun-alun & tiang lampu
  plazaWallBase: '#16233B',
  plazaWallDark: '#0F182B',
  plazaWallBrick: '#1F3150',
  lampPole: '#2B384E',
  lampPoleHighlight: '#475569',
  lampRibbonMaroon: '#C81E45',
  lampRibbonGreen: '#15803D',
  lampCore: '#FEF9C3',
  lampGlowInner: 'rgba(253, 224, 71, 0.28)',
  lampGlowOuter: 'rgba(253, 224, 71, 0.10)',

  // Pohon Natal (hijau gelap daun berlapis)
  trunkDark: '#2B180C',
  trunkLight: '#4A2B15',
  pineDeep: '#0B2416',
  pineDark: '#123824',
  pineMid: '#1A4E31',
  pineLight: '#236841',

  // Bintang puncak & lampu ornamen pohon
  starCore: '#FFFFFF',
  starBright: '#FEF08A',
  starGoldMid: '#FACC15',
  starGoldEdge: '#F59E0B',
  ornamentColors: ['#F43F5E', '#FACC15', '#38BDF8', '#34D399', '#FEF9C3', '#C81E45'],

  // Kado warna-warni bawah pohon
  gifts: [
    { box: '#BE123C', shade: '#881337', ribbon: '#FACC15' },
    { box: '#15803D', shade: '#14532D', ribbon: '#F8FAFC' },
    { box: '#1D4ED8', shade: '#1E3A8A', ribbon: '#FACC15' },
    { box: '#D97706', shade: '#B45309', ribbon: '#9F1239' },
  ],

  // Jalan raya aspal & marka
  curbLight: '#CBD5E1',
  curbDark: '#64748B',
  asphaltBase: '#0A1121',
  asphaltDark: '#070C18',
  asphaltSpeck: '#131E36',
  laneDash: '#E2E8F0',
  foundationDark: '#060B16',

  // Kendaraan pixel art (Taksi NYC, Sedan Maroon/Navy/Putih, Bus Kota Malam)
  vehicles: {
    taxi: {
      body: '#FACC15',
      shade: '#CA8A04',
      roof: '#FDE047',
      stripe: '#1E293B',
      sign: '#FEF9C3',
      window: '#1E293B',
      windowGlare: '#64748B',
    },
    sedanMaroon: {
      body: '#C81E45',
      shade: '#881337',
      roof: '#E11D48',
      window: '#0F172A',
      windowGlare: '#94A3B8',
    },
    sedanNavy: {
      body: '#2563EB',
      shade: '#1E3A8A',
      roof: '#3B82F6',
      window: '#0F172A',
      windowGlare: '#BAE6FD',
    },
    sedanWhite: {
      body: '#E2E8F0',
      shade: '#94A3B8',
      roof: '#F8FAFC',
      window: '#1E293B',
      windowGlare: '#CBD5E1',
    },
    bus: {
      body: '#1E3A8A',
      lower: '#0F2557',
      stripe: '#F8FAFC',
      roof: '#CBD5E1',
      windowLit: '#FEF08A',
      windowEdge: '#F59E0B',
      destSign: '#F97316',
    },
    wheel: '#090D16',
    hub: '#64748B',
    headlightCore: '#FEF9C3',
    headlightBeamNear: 'rgba(254, 240, 138, 0.34)',
    headlightBeamFar: 'rgba(254, 240, 138, 0.12)',
    taillightCore: '#EF4444',
    taillightGlow: 'rgba(239, 68, 68, 0.32)',
  },
};
