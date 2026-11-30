import { CHRISTMAS_PALETTE as P, seededRandom } from './palette';

/**
 * Menggambar seluruh lapisan statis Christmas Square sekali saja ke Offscreen Canvas
 * pada resolusi grid piksel internal. Mengembalikan bitmap cache + titik jangkar dinamis.
 */
export function buildStaticScene(gridW, gridH, layout) {
  const canvas = document.createElement('canvas');
  canvas.width = gridW;
  canvas.height = gridH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { canvas, anchors: createEmptyAnchors() };

  ctx.imageSmoothingEnabled = false;

  const anchors = createEmptyAnchors();
  drawNightSky(ctx, gridW, gridH, layout, anchors);
  drawFarSkyline(ctx, gridW, layout);
  drawNearBuildingsAndGarlands(ctx, gridW, layout, anchors);
  drawPlazaAndStreetlamps(ctx, gridW, layout);
  drawChristmasTreeAndGifts(ctx, layout, anchors);
  drawCityRoad(ctx, gridW, gridH, layout);

  return { canvas, anchors };
}

function createEmptyAnchors() {
  return {
    stars: [],
    antennas: [],
    windows: [],
    garlandBulbs: [],
    treeLights: [],
    starAnchor: null,
  };
}

function drawNightSky(ctx, gridW, gridH, layout, anchors) {
  const skyLimitY = layout.plazaTopY;
  const bandCount = P.skyBands.length;
  for (let i = 0; i < bandCount; i++) {
    const y0 = Math.floor((i / bandCount) * skyLimitY);
    const y1 = Math.ceil(((i + 1) / bandCount) * skyLimitY);
    ctx.fillStyle = P.skyBands[i];
    ctx.fillRect(0, y0, gridW, Math.max(1, y1 - y0));
  }
  ctx.fillStyle = P.foundationDark;
  ctx.fillRect(0, skyLimitY, gridW, gridH - skyLimitY);

  // Bintang langit deterministik (posisi stabil, kedip di layer dinamis)
  const starCount = layout.isMobile ? 28 : 64;
  for (let i = 0; i < starCount; i++) {
    const sx = Math.floor(seededRandom(i * 17 + 3) * gridW);
    const sy = Math.floor(seededRandom(i * 31 + 7) * (skyLimitY * 0.52));
    const colorPick = seededRandom(i * 43 + 11);
    const color =
      colorPick > 0.72 ? P.starBlue : colorPick > 0.45 ? P.starGold : P.starWhite;
    anchors.stars.push({
      x: sx,
      y: sy,
      color,
      cross: i % 9 === 0,
      phase: seededRandom(i * 59 + 13) * Math.PI * 2,
      speed: 0.45 + seededRandom(i * 71 + 19) * 0.65,
    });
  }
}

function drawFarSkyline(ctx, gridW, layout) {
  const baseY = layout.plazaTopY;
  let cursorX = -4;
  let idx = 0;

  while (cursorX < gridW + 8) {
    const rW = seededRandom(idx * 13 + 5);
    const rH = seededRandom(idx * 29 + 9);
    const bW = Math.round((layout.isMobile ? 14 : 20) + rW * (layout.isMobile ? 12 : 20));
    const bH = Math.round(layout.treeHeight * (0.48 + rH * 0.46));
    const topY = baseY - bH;

    ctx.fillStyle = idx % 2 === 0 ? P.farBuildingDark : P.farBuildingMid;
    ctx.fillRect(cursorX, topY, bW, bH);

    // Puncak bertingkat gaya Art Deco
    if (rH > 0.45 && bW >= 18) {
      const capW = Math.round(bW * 0.56);
      const capX = cursorX + Math.round((bW - capW) * 0.5);
      const capH = Math.round(5 + rW * 6);
      ctx.fillRect(capX, topY - capH, capW, capH);
      ctx.fillStyle = P.farBuildingRoof;
      ctx.globalAlpha = 0.22;
      ctx.fillRect(capX, topY - capH, capW, 1);
      ctx.globalAlpha = 1;
    }

    cursorX += bW - 2;
    idx += 1;
  }
}

function drawNearBuildingsAndGarlands(ctx, gridW, layout, anchors) {
  const baseY = layout.plazaTopY;
  const centerGapHalf = Math.round(layout.treeHalfWidth * (layout.isMobile ? 0.68 : 0.85));
  const buildings = [];

  // Susun gedung sisi kiri dan kanan alun-alun agar mengapit pohon Natal dengan harmonis
  const specs = layout.isMobile
    ? [
        { x: -2, w: 28, hRatio: 0.96, stepped: true, antenna: true, seed: 101 },
        { x: 24, w: 26, hRatio: 0.68, stepped: false, antenna: false, seed: 102 },
        { x: gridW - 50, w: 26, hRatio: 0.72, stepped: false, antenna: false, seed: 103 },
        { x: gridW - 26, w: 28, hRatio: 0.98, stepped: true, antenna: true, seed: 104 },
      ]
    : generateDesktopBuildings(gridW, layout, centerGapHalf);

  for (const b of specs) {
    const bH = Math.round(layout.treeHeight * b.hRatio);
    const topY = baseY - bH;
    const roofY = drawSingleSkyscraper(ctx, b.x, topY, b.w, bH, b, anchors);
    buildings.push({ x: b.x, w: b.w, topY, roofY, midY: topY + Math.round(bH * 0.22) });
  }

  // Untaian lampu gantung warna-warni antar gedung di sisi kiri & kanan alun-alun
  drawGarlandSpans(ctx, buildings, layout, anchors);
}

function generateDesktopBuildings(gridW, layout, gapHalf) {
  const cx = layout.treeCenterX;
  const list = [];
  let seed = 201;

  // Bangun ke kiri dari tepi kiri alun-alun
  let leftEdge = cx - gapHalf;
  let stepIdx = 0;
  while (leftEdge > -24) {
    const r = seededRandom(seed * 17);
    const w = Math.round(28 + r * 18);
    const x = leftEdge - w + 2;
    const isOuter = stepIdx >= 1;
    const hRatio = isOuter ? 0.82 + seededRandom(seed * 23) * 0.36 : 0.56 + r * 0.2;
    list.push({
      x,
      w,
      hRatio,
      stepped: isOuter || r > 0.5,
      antenna: isOuter && stepIdx % 2 === 1,
      seed,
    });
    leftEdge = x;
    stepIdx += 1;
    seed += 1;
  }

  // Bangun ke kanan dari tepi kanan alun-alun
  let rightEdge = cx + gapHalf;
  stepIdx = 0;
  while (rightEdge < gridW + 24) {
    const r = seededRandom(seed * 19);
    const w = Math.round(28 + r * 18);
    const x = rightEdge - 2;
    const isOuter = stepIdx >= 1;
    const hRatio = isOuter ? 0.84 + seededRandom(seed * 31) * 0.36 : 0.58 + r * 0.2;
    list.push({
      x,
      w,
      hRatio,
      stepped: isOuter || r > 0.45,
      antenna: isOuter && stepIdx % 2 === 1,
      seed,
    });
    rightEdge = x + w;
    stepIdx += 1;
    seed += 1;
  }

  return list.sort((a, b) => a.x - b.x);
}

function drawSingleSkyscraper(ctx, x, topY, w, h, spec, anchors) {
  const baseY = topY + h;

  // Badan utama gedung
  ctx.fillStyle = P.nearBuildingBase;
  ctx.fillRect(x, topY, w, h);
  // Sisi bayangan & sisi highlight
  ctx.fillStyle = P.nearBuildingShadow;
  ctx.fillRect(x, topY, 3, h);
  ctx.fillStyle = P.nearBuildingLight;
  ctx.fillRect(x + w - 2, topY, 2, h);

  // Salju atap utama
  ctx.fillStyle = P.snowPure;
  ctx.fillRect(x - 1, topY, w + 2, 2);
  ctx.fillStyle = P.snowShade;
  ctx.fillRect(x, topY + 2, w, 1);

  let highestY = topY;
  const centerX = x + Math.floor(w / 2);

  // Mahkota bertingkat Art Deco NYC
  if (spec.stepped && w >= 22) {
    const tier1W = Math.round(w * 0.68);
    const tier1X = x + Math.floor((w - tier1W) / 2);
    const tier1H = Math.max(8, Math.round(h * 0.16));
    const tier1Y = topY - tier1H;
    ctx.fillStyle = P.nearBuildingBase;
    ctx.fillRect(tier1X, tier1Y, tier1W, tier1H);
    ctx.fillStyle = P.snowPure;
    ctx.fillRect(tier1X - 1, tier1Y, tier1W + 2, 2);
    highestY = tier1Y;

    // Jendela kecil di tier atas
    drawWindowRows(ctx, tier1X + 3, tier1Y + 4, tier1W - 6, tier1H - 5, spec.seed + 50, anchors);

    if (tier1W >= 18) {
      const tier2W = Math.round(tier1W * 0.56);
      const tier2X = x + Math.floor((w - tier2W) / 2);
      const tier2H = Math.max(6, Math.round(h * 0.11));
      const tier2Y = tier1Y - tier2H;
      ctx.fillStyle = P.nearBuildingBase;
      ctx.fillRect(tier2X, tier2Y, tier2W, tier2H);
      ctx.fillStyle = P.snowPure;
      ctx.fillRect(tier2X, tier2Y, tier2W, 1);
      highestY = tier2Y;
    }
  }

  // Antena gedung berkedip merah
  if (spec.antenna) {
    const antH = 9;
    ctx.fillStyle = P.antennaPole;
    ctx.fillRect(centerX, highestY - antH, 1, antH);
    anchors.antennas.push({
      x: centerX,
      y: highestY - antH - 1,
      phase: seededRandom(spec.seed * 41) * Math.PI * 2,
    });
  }

  // Grid jendela gedung utama (di atas lantai lobi kaca modern)
  const lobbyBandH = 10;
  drawWindowRows(ctx, x + 4, topY + 5, w - 8, h - lobbyBandH - 7, spec.seed, anchors);

  // Lobi gedung NYC modern berkaca elegan dengan pencahayaan lembut redup & bervariasi
  drawModernGlassLobby(ctx, x, baseY, w, lobbyBandH, spec.seed);

  return highestY;
}

function drawModernGlassLobby(ctx, x, baseY, w, lobbyBandH, seed) {
  const lobbyY = baseY - lobbyBandH;
  const innerX = x + 3;
  const innerW = w - 5;
  if (innerW < 10) return;

  // Lis baja & bayangan mezanin pemisah lantai kantor dan lobi kaca tinggi
  ctx.fillStyle = P.lobbyCornice;
  ctx.fillRect(x + 1, lobbyY, w - 2, 1);
  ctx.fillStyle = P.nearBuildingShadow;
  ctx.fillRect(x + 1, lobbyY + 1, w - 2, 1);

  const glassTopY = lobbyY + 2;
  const glassH = lobbyBandH - 3; // menyisakan 1px plinth gelap di bawah

  // Bagi fasad lobi menjadi 2–4 panel kaca tinggi vertikal dengan pilar baja tipis
  const bayCount = innerW >= 34 ? 4 : innerW >= 24 ? 3 : 2;
  const pillarW = 2;
  const totalPillarW = pillarW * (bayCount - 1);
  const bayW = Math.floor((innerW - totalPillarW) / bayCount);
  if (bayW < 4) return;

  const totalUsedW = bayW * bayCount + totalPillarW;
  const startX = innerX + Math.floor((innerW - totalUsedW) / 2);
  const entryBayIdx = Math.floor(bayCount / 2);
  const buildingLitBias = seededRandom(seed * 67 + 11);

  for (let b = 0; b < bayCount; b++) {
    const bx = startX + b * (bayW + pillarW);
    const isEntry = b === entryBayIdx;
    const rnd = seededRandom(seed * 83 + b * 29 + 5);

    // Variasi pencahayaan lembut: sebagian gelap, sebagian hangat redup, pintu utama sedikit lebih hangat
    const isDarkBay = !isEntry && (buildingLitBias < 0.32 ? rnd < 0.72 : rnd < 0.45);
    const isSoftWarm = !isDarkBay && (isEntry ? buildingLitBias > 0.25 : rnd > 0.62);

    // Latar belakang kaca panel
    ctx.fillStyle = isDarkBay
      ? P.lobbyGlassDark
      : isEntry && isSoftWarm
        ? P.lobbyEntryWarm
        : isSoftWarm
          ? P.lobbyGlassWarmSoft
          : P.lobbyGlassWarmDim;
    ctx.fillRect(bx, glassTopY, bayW, glassH);

    if (isDarkBay) {
      // Pantulan kaca malam halus vertikal
      ctx.fillStyle = P.lobbyGlassReflect;
      ctx.fillRect(bx + 1, glassTopY + 1, Math.max(1, bayW - 3), 2);
      ctx.fillRect(bx + 1, glassTopY + 4, 1, Math.max(1, glassH - 5));
    } else {
      // Gradasi interior lobi: bagian bawah lebih teduh agar tidak menyilaukan kartu UI
      const lowerH = Math.max(2, Math.floor(glassH * 0.46));
      ctx.fillStyle = P.lobbyGlassWarmFloor;
      ctx.fillRect(bx, glassTopY + glassH - lowerH, bayW, lowerH);

      // Titik lampu plafon lobi yang sangat halus di bawah kanopi pada panel pintu utama
      if (isEntry && isSoftWarm && bayW >= 5) {
        ctx.fillStyle = P.lobbyEntryCore;
        ctx.fillRect(bx + Math.floor(bayW / 2) - 1, glassTopY + 2, 2, 1);
      }
    }

    // Garis transom horizontal & kusen kaca vertikal tipis khas gedung NYC modern
    ctx.fillStyle = P.lobbyMullion;
    ctx.fillRect(bx, glassTopY + (isEntry ? 3 : 2), bayW, 1);
    if (bayW >= 6 && !isEntry) {
      ctx.fillRect(bx + Math.floor(bayW / 2), glassTopY, 1, glassH);
    }

    // Kanopi baja ramping bersalju di atas pintu masuk utama + kusen pintu ganda
    if (isEntry) {
      ctx.fillStyle = P.snowShade;
      ctx.fillRect(bx - 1, lobbyY, bayW + 2, 1);
      ctx.fillStyle = P.lobbyCanopy;
      ctx.fillRect(bx - 1, lobbyY + 1, bayW + 2, 1);
      // Kusen pintu ganda gelap di bagian bawah
      if (bayW >= 5) {
        ctx.fillStyle = P.lobbyMullion;
        ctx.fillRect(bx + 1, glassTopY + 3, 1, glassH - 3);
        ctx.fillRect(bx + bayW - 2, glassTopY + 3, 1, glassH - 3);
      }
    }

    // Pilar pemisah baja gelap antar panel kaca
    if (b < bayCount - 1) {
      const px = bx + bayW;
      ctx.fillStyle = P.lobbyMullion;
      ctx.fillRect(px, glassTopY, pillarW, glassH);
      ctx.fillStyle = P.lobbyMullionHighlight;
      ctx.fillRect(px + pillarW - 1, glassTopY, 1, glassH);
    }
  }

  // Plinth granit gelap di dasar lobi tepat di atas trotoar bersalju
  ctx.fillStyle = P.nearBuildingShadow;
  ctx.fillRect(x + 1, baseY - 1, w - 2, 1);
}

function drawWindowRows(ctx, startX, startY, availW, availH, seed, anchors) {
  if (availW < 4 || availH < 4) return;
  const colStep = 5;
  const rowStep = 6;
  const cols = Math.floor(availW / colStep);
  const rows = Math.floor(availH / rowStep);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = startX + c * colStep;
      const wy = startY + r * rowStep;
      const rnd = seededRandom(seed * 97 + r * 31 + c * 13);
      const isLit = rnd > 0.52;
      const litColor =
        rnd > 0.85 ? P.buildingWindowSoft : rnd > 0.68 ? P.buildingWindowWarm : P.buildingWindowAmber;

      ctx.fillStyle = isLit ? litColor : P.buildingWindowOff;
      ctx.fillRect(wx, wy, 2, 3);

      // Daftarkan sebagian kecil jendela untuk berganti nyala organik di layer dinamis
      if (seededRandom(seed * 53 + r * 19 + c * 7) > 0.84) {
        anchors.windows.push({
          x: wx,
          y: wy,
          w: 2,
          h: 3,
          litColor,
          initiallyLit: isLit,
          period: 7 + seededRandom(seed + r * 11 + c * 29) * 14,
          phase: seededRandom(seed * 7 + r * 23 + c * 3) * 20,
        });
      }
    }
  }
}

function drawGarlandSpans(ctx, buildings, layout, anchors) {
  if (buildings.length < 2) return;
  for (let i = 0; i < buildings.length - 1; i++) {
    const a = buildings[i];
    const b = buildings[i + 1];
    const x1 = a.x + Math.round(a.w * 0.7);
    const x2 = b.x + Math.round(b.w * 0.3);
    const spanW = x2 - x1;
    if (spanW < 14 || spanW > (layout.isMobile ? 90 : 120)) continue;

    const y1 = Math.min(layout.plazaTopY - 16, a.midY + 6);
    const y2 = Math.min(layout.plazaTopY - 16, b.midY + 6);
    const sag = Math.min(12, Math.round(spanW * 0.16));
    const steps = Math.max(10, Math.floor(spanW / 2));

    ctx.fillStyle = P.garlandWire;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const gx = Math.round(x1 + spanW * t);
      const gy = Math.round(y1 + (y2 - y1) * t + Math.sin(t * Math.PI) * sag);
      ctx.fillRect(gx, gy, 1, 1);

      if (s > 0 && s < steps && s % 3 === 0) {
        const colorIdx = (i * 5 + s) % P.garlandColors.length;
        anchors.garlandBulbs.push({
          x: gx,
          y: gy + 1,
          color: P.garlandColors[colorIdx],
          phase: (i * 1.3 + s * 0.45) % (Math.PI * 2),
        });
      }
    }
  }
}

function drawPlazaAndStreetlamps(ctx, gridW, layout) {
  const topY = layout.plazaTopY;
  const h = layout.roadTopY - topY;

  // Lapisan salju atas trotoar alun-alun
  ctx.fillStyle = P.snowPure;
  ctx.fillRect(0, topY, gridW, 3);
  ctx.fillStyle = P.snowShade;
  ctx.fillRect(0, topY + 3, gridW, 2);

  // Dinding batu alun-alun
  const wallY = topY + 5;
  const wallH = Math.max(4, h - 7);
  ctx.fillStyle = P.plazaWallBase;
  ctx.fillRect(0, wallY, gridW, wallH);

  // Tekstur batu & tumpukan salju kecil di dinding
  for (let row = 0; row < wallH; row += 3) {
    ctx.fillStyle = P.plazaWallDark;
    ctx.fillRect(0, wallY + row, gridW, 1);
    const offset = (row % 6 === 0) ? 0 : 5;
    for (let bx = offset; bx < gridW; bx += 10) {
      ctx.fillStyle = P.plazaWallBrick;
      ctx.fillRect(bx, wallY + row + 1, 8, 2);
    }
  }

  // Trotoar bersalju tepat di atas trotoar jalan
  ctx.fillStyle = P.snowShade;
  ctx.fillRect(0, layout.roadTopY - 2, gridW, 2);

  // Tiang lampu klasik NYC berhias pita merah maroon & hijau daun
  const lampSpacing = layout.isMobile ? 42 : 58;
  const lampPositions = [];
  for (let offset = Math.round(layout.treeHalfWidth + 14); offset < gridW; offset += lampSpacing) {
    const leftX = layout.treeCenterX - offset;
    const rightX = layout.treeCenterX + offset;
    if (leftX >= 6) lampPositions.push(leftX);
    if (rightX <= gridW - 6) lampPositions.push(rightX);
  }

  const lampBaseY = layout.roadTopY - 1;
  const lampH = layout.isMobile ? 22 : 26;
  for (const lx of lampPositions) {
    const headY = lampBaseY - lampH;
    // Pendar halo lampu hangat piksel
    ctx.fillStyle = P.lampGlowOuter;
    ctx.fillRect(lx - 5, headY - 4, 11, 10);
    ctx.fillStyle = P.lampGlowInner;
    ctx.fillRect(lx - 3, headY - 2, 7, 6);

    // Tiang & dudukan besi
    ctx.fillStyle = P.lampPole;
    ctx.fillRect(lx - 1, lampBaseY - 3, 3, 3);
    ctx.fillRect(lx, headY + 3, 1, lampH - 3);
    ctx.fillStyle = P.lampPoleHighlight;
    ctx.fillRect(lx, headY + 4, 1, 2);

    // Hiasan pita Natal maroon & hijau daun di tiang
    ctx.fillStyle = P.lampRibbonMaroon;
    ctx.fillRect(lx - 1, headY + 7, 3, 2);
    ctx.fillStyle = P.lampRibbonGreen;
    ctx.fillRect(lx - 1, headY + 12, 3, 2);

    // Kepala lentera menyala
    ctx.fillStyle = P.lampPole;
    ctx.fillRect(lx - 1, headY - 1, 3, 1);
    ctx.fillStyle = P.lampCore;
    ctx.fillRect(lx - 1, headY, 3, 3);
  }
}

function drawChristmasTreeAndGifts(ctx, layout, anchors) {
  const cx = layout.treeCenterX;
  const baseY = layout.treeBaseY;
  const treeH = layout.treeHeight;
  const maxHalfW = layout.treeHalfWidth;
  const topY = baseY - treeH;

  // Batang pohon cemara & gundukan salju
  const trunkW = Math.max(4, Math.round(maxHalfW * 0.22));
  const trunkH = Math.max(5, Math.round(treeH * 0.08));
  ctx.fillStyle = P.snowPure;
  ctx.fillRect(cx - Math.round(maxHalfW * 0.65), baseY - 2, Math.round(maxHalfW * 1.3), 3);
  ctx.fillStyle = P.trunkDark;
  ctx.fillRect(cx - Math.floor(trunkW / 2), baseY - trunkH, trunkW, trunkH);
  ctx.fillStyle = P.trunkLight;
  ctx.fillRect(cx - Math.floor(trunkW / 2) + 1, baseY - trunkH, Math.max(1, trunkW - 2), trunkH);

  // Daun cemara hijau gelap bertingkat piksel tajam
  const foliageH = treeH - trunkH;
  const tierCount = layout.isMobile ? 8 : 10;

  for (let row = 0; row < foliageH; row++) {
    const progress = row / Math.max(1, foliageH - 1);
    const tierWave = ((progress * tierCount) % 1);
    const tierStepFactor = 0.76 + tierWave * 0.34;
    const baseHalf = Math.max(1, Math.round(progress * maxHalfW * tierStepFactor));
    const y = topY + row;

    // Lapisan dasar hijau gelap daun
    ctx.fillStyle = tierWave > 0.72 ? P.pineDeep : P.pineDark;
    ctx.fillRect(cx - baseHalf, y, baseHalf * 2 + 1, 1);

    // Highlight daun tengah & sisi kanan atas
    const midHalf = Math.max(0, Math.round(baseHalf * 0.72));
    if (midHalf > 0 && row % 2 === 0) {
      ctx.fillStyle = P.pineMid;
      ctx.fillRect(cx - midHalf + 1, y, midHalf * 2 - 1, 1);
    }
    if (baseHalf > 4 && row % 3 === 0) {
      ctx.fillStyle = P.pineLight;
      ctx.fillRect(cx - Math.round(baseHalf * 0.35), y, Math.round(baseHalf * 0.6), 1);
    }

    // Taburan salju halus di ujung ranting setiap tingkat
    if (tierWave > 0.86 && baseHalf >= 4) {
      ctx.fillStyle = P.snowShade;
      ctx.fillRect(cx - baseHalf, y, 2, 1);
      ctx.fillRect(cx + baseHalf - 1, y, 2, 1);
    }

    // Distribusikan titik lampu ornamen pohon secara merata & deterministik
    if (row >= 4 && row <= foliageH - 3 && row % 4 === 0 && baseHalf >= 3) {
      const lightsInRow = Math.max(1, Math.min(6, Math.floor(baseHalf / 4)));
      for (let k = 0; k < lightsInRow; k++) {
        const frac = lightsInRow === 1 ? 0 : (k / (lightsInRow - 1)) * 2 - 1;
        const jitter = (seededRandom(row * 17 + k * 29) - 0.5) * 3;
        const lx = Math.round(cx + frac * (baseHalf - 2) + jitter);
        const colorIdx = Math.floor(seededRandom(row * 31 + k * 43) * P.ornamentColors.length);
        anchors.treeLights.push({
          x: lx,
          y,
          color: P.ornamentColors[colorIdx],
          phase: seededRandom(row * 13 + k * 7) * Math.PI * 2,
          speed: 0.55 + seededRandom(row * 23 + k * 11) * 0.55,
          large: seededRandom(row * 5 + k * 19) > 0.68,
        });
      }
    }
  }

  // Jangkar bintang emas 8-sudut di puncak pohon
  anchors.starAnchor = { x: cx, y: topY - 2 };

  // Tumpukan kado warna-warni di kiri & kanan batang pohon
  const giftSpecs = [
    { dx: -Math.round(maxHalfW * 0.62), w: 7, h: 6, style: P.gifts[0] },
    { dx: -Math.round(maxHalfW * 0.32), w: 5, h: 5, style: P.gifts[1] },
    { dx: Math.round(maxHalfW * 0.22), w: 6, h: 5, style: P.gifts[2] },
    { dx: Math.round(maxHalfW * 0.48), w: 8, h: 7, style: P.gifts[3] },
  ];

  for (const g of giftSpecs) {
    const gx = cx + g.dx;
    const gy = baseY - g.h;
    ctx.fillStyle = g.style.box;
    ctx.fillRect(gx, gy, g.w, g.h);
    ctx.fillStyle = g.style.shade;
    ctx.fillRect(gx + g.w - 2, gy, 2, g.h);
    // Pita vertikal & horizontal
    ctx.fillStyle = g.style.ribbon;
    ctx.fillRect(gx + Math.floor(g.w / 2), gy, 1, g.h);
    ctx.fillRect(gx, gy + Math.floor(g.h / 2), g.w, 1);
    // Simpul pita atas
    ctx.fillRect(gx + Math.floor(g.w / 2) - 1, gy - 1, 3, 1);
  }
}

function drawCityRoad(ctx, gridW, gridH, layout) {
  const y0 = layout.roadTopY;
  const roadH = layout.roadHeight;

  // Pembatas trotoar bersalju
  ctx.fillStyle = P.curbLight;
  ctx.fillRect(0, y0, gridW, 1);
  ctx.fillStyle = P.curbDark;
  ctx.fillRect(0, y0 + 1, gridW, 1);

  // Aspal malam
  ctx.fillStyle = P.asphaltBase;
  ctx.fillRect(0, y0 + 2, gridW, roadH - 2);

  // Tekstur piksel aspal halus
  for (let i = 0; i < Math.round(gridW * 0.9); i++) {
    const ax = Math.floor(seededRandom(i * 19 + 41) * gridW);
    const ay = y0 + 3 + Math.floor(seededRandom(i * 37 + 53) * (roadH - 5));
    ctx.fillStyle = i % 2 === 0 ? P.asphaltSpeck : P.asphaltDark;
    ctx.fillRect(ax, ay, 2, 1);
  }

  // Marka tengah jalan putih putus-putus
  const midLaneY = y0 + Math.floor(roadH * 0.54);
  ctx.fillStyle = P.laneDash;
  for (let mx = 2; mx < gridW; mx += 12) {
    ctx.fillRect(mx, midLaneY, 6, 1);
  }

  // Pondasi gelap di bawah jalan (menyatu mulus di belakang BottomNav pada mobile)
  const belowRoadY = y0 + roadH;
  if (belowRoadY < gridH) {
    ctx.fillStyle = P.curbDark;
    ctx.fillRect(0, belowRoadY, gridW, 1);
    ctx.fillStyle = P.foundationDark;
    ctx.fillRect(0, belowRoadY + 1, gridW, gridH - belowRoadY - 1);
  }
}
