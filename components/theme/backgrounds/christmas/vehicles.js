import { CHRISTMAS_PALETTE as P, seededRandom } from './palette';

/**
 * Katalog tipe kendaraan pixel art buatan sendiri:
 * 1. Taksi Kuning NYC dengan lampu atap menyala
 * 2. Sedan 3 warna palet tema (Maroon, Biru Navy, Putih Salju)
 * 3. Bus Kota Malam panjang berjendela kuning hangat
 */
const VEHICLE_CATALOG = [
  { kind: 'taxi', w: 18, h: 8, speedMul: 1.0 },
  { kind: 'sedanMaroon', w: 17, h: 7, speedMul: 1.08 },
  { kind: 'sedanNavy', w: 17, h: 7, speedMul: 0.96 },
  { kind: 'sedanWhite', w: 17, h: 7, speedMul: 1.04 },
  { kind: 'bus', w: 30, h: 10, speedMul: 0.78 },
];

/**
 * Membangun pool kendaraan dua arah santai tanpa tumpang tindih:
 * - Desktop: 4 kendaraan (2 lajur atas ke kanan, 2 lajur bawah ke kiri)
 * - Mobile: 2 kendaraan (1 lajur atas ke kanan, 1 lajur bawah ke kiri)
 */
export function createTrafficPool(gridW, layout) {
  const perLane = layout.isMobile ? 1 : 2;
  const lanes = [
    { dir: 1, y: layout.roadTopY + Math.round(layout.roadHeight * 0.44), baseSpeed: layout.isMobile ? 14 : 18 },
    { dir: -1, y: layout.roadTopY + Math.round(layout.roadHeight * 0.88), baseSpeed: layout.isMobile ? 12.5 : 16 },
  ];

  const pool = [];
  let seq = 0;

  for (let laneIdx = 0; laneIdx < lanes.length; laneIdx++) {
    const lane = lanes[laneIdx];
    const span = gridW + 90;
    const slotSize = span / perLane;

    for (let slot = 0; slot < perLane; slot++) {
      // Pastikan komposisi awal langsung menampilkan variasi menarik (taksi, sedan, bus)
      const catalogIdx = (laneIdx * 2 + slot * 3) % VEHICLE_CATALOG.length;
      const spec = VEHICLE_CATALOG[catalogIdx];
      const jitter = (seededRandom(seq * 29 + 13) - 0.5) * slotSize * 0.25;
      const startX = -35 + slot * slotSize + slotSize * 0.35 + jitter;

      pool.push({
        id: seq,
        laneIdx,
        dir: lane.dir,
        baseY: lane.y,
        kind: spec.kind,
        w: spec.w,
        h: spec.h,
        x: startX,
        speed: lane.baseSpeed * spec.speedMul,
        catalogCursor: catalogIdx,
      });
      seq += 1;
    }
  }

  return pool;
}

/**
 * Memperbarui posisi armada kendaraan (dengan jaga jarak aman anti-tumpuk) & menggambar sprite.
 */
export function updateAndDrawVehicles(ctx, pool, dt, gridW, isReducedMotion) {
  const margin = 44;
  const minGap = 24;

  if (!isReducedMotion && dt > 0) {
    for (let i = 0; i < pool.length; i++) {
      const v = pool[i];
      let nextX = v.x + v.speed * v.dir * dt;

      // Jaga jarak aman terhadap kendaraan lain di lajur yang sama
      for (let j = 0; j < pool.length; j++) {
        if (i === j || pool[j].laneIdx !== v.laneIdx) continue;
        const other = pool[j];
        if (v.dir === 1 && other.x > v.x) {
          const maxAllowed = other.x - v.w - minGap;
          if (nextX > maxAllowed) nextX = Math.min(v.x, maxAllowed);
        } else if (v.dir === -1 && other.x < v.x) {
          const minAllowed = other.x + other.w + minGap;
          if (nextX < minAllowed) nextX = Math.max(v.x, minAllowed);
        }
      }

      v.x = nextX;

      // Wrap keluar layar -> ganti tipe kendaraan berikutnya secara mulus
      if (v.dir === 1 && v.x > gridW + margin) {
        cycleVehicleType(v);
        v.x = -v.w - margin - seededRandom(v.id * 17 + v.catalogCursor * 11) * 28;
      } else if (v.dir === -1 && v.x + v.w < -margin) {
        cycleVehicleType(v);
        v.x = gridW + margin + seededRandom(v.id * 23 + v.catalogCursor * 7) * 28;
      }
    }
  }

  // Gambar lajur atas terlebih dahulu, lalu lajur bawah agar urutan kedalaman alami
  for (let laneIdx = 0; laneIdx < 2; laneIdx++) {
    for (let i = 0; i < pool.length; i++) {
      const v = pool[i];
      if (v.laneIdx !== laneIdx) continue;
      if (v.x + v.w < -30 || v.x > gridW + 30) continue;
      drawVehicleSprite(ctx, v);
    }
  }
}

function cycleVehicleType(v) {
  v.catalogCursor = (v.catalogCursor + 2) % VEHICLE_CATALOG.length;
  const spec = VEHICLE_CATALOG[v.catalogCursor];
  v.kind = spec.kind;
  v.w = spec.w;
  v.h = spec.h;
  const baseLaneSpeed = v.laneIdx === 0 ? 17 : 15;
  v.speed = baseLaneSpeed * spec.speedMul;
}

function drawVehicleSprite(ctx, v) {
  const x = Math.round(v.x);
  const y = Math.round(v.baseY - v.h);
  const w = v.w;
  const h = v.h;
  const V = P.vehicles;

  // 1. Sorot lampu depan & pendar lampu belakang (terarah sesuai `v.dir`)
  const frontX = v.dir === 1 ? x + w : x;
  const backX = v.dir === 1 ? x : x + w;
  const lightY = y + h - 4;

  // Kerucut sorot lampu depan piksel 2 lapis
  if (v.dir === 1) {
    ctx.fillStyle = V.headlightBeamFar;
    ctx.fillRect(frontX + 4, lightY - 1, 12, 4);
    ctx.fillStyle = V.headlightBeamNear;
    ctx.fillRect(frontX, lightY, 6, 2);
    ctx.fillStyle = V.headlightCore;
    ctx.fillRect(frontX - 1, lightY, 2, 2);

    ctx.fillStyle = V.taillightGlow;
    ctx.fillRect(backX - 4, lightY, 4, 2);
    ctx.fillStyle = V.taillightCore;
    ctx.fillRect(backX, lightY, 1, 2);
  } else {
    ctx.fillStyle = V.headlightBeamFar;
    ctx.fillRect(frontX - 16, lightY - 1, 12, 4);
    ctx.fillStyle = V.headlightBeamNear;
    ctx.fillRect(frontX - 6, lightY, 6, 2);
    ctx.fillStyle = V.headlightCore;
    ctx.fillRect(frontX - 1, lightY, 2, 2);

    ctx.fillStyle = V.taillightGlow;
    ctx.fillRect(backX, lightY, 4, 2);
    ctx.fillStyle = V.taillightCore;
    ctx.fillRect(backX - 1, lightY, 1, 2);
  }

  // 2. Gambar badan kendaraan sesuai jenis
  if (v.kind === 'bus') {
    drawNightCityBus(ctx, x, y, w, h, v.dir);
  } else if (v.kind === 'taxi') {
    drawNycYellowCab(ctx, x, y, w, h, v.dir);
  } else {
    drawCitySedan(ctx, x, y, w, h, v.kind);
  }
}

function drawNycYellowCab(ctx, x, y, w, h, dir) {
  const T = P.vehicles.taxi;
  const V = P.vehicles;

  // Lampu atap "TAXI" menyala hangat
  ctx.fillStyle = T.sign;
  ctx.fillRect(x + 7, y, 4, 1);

  // Kabin atas & kaca
  ctx.fillStyle = T.roof;
  ctx.fillRect(x + 4, y + 1, 10, 3);
  ctx.fillStyle = T.window;
  ctx.fillRect(x + 5, y + 2, 3, 2);
  ctx.fillRect(x + 10, y + 2, 3, 2);
  ctx.fillStyle = T.windowGlare;
  ctx.fillRect(dir === 1 ? x + 12 : x + 5, y + 2, 1, 1);

  // Badan utama taksi kuning NYC
  ctx.fillStyle = T.body;
  ctx.fillRect(x, y + 4, w, 3);
  ctx.fillStyle = T.shade;
  ctx.fillRect(x, y + 6, w, 1);

  // Strip checker khas NYC di sisi samping
  ctx.fillStyle = T.stripe;
  for (let cx = x + 3; cx < x + w - 3; cx += 2) {
    ctx.fillRect(cx, y + 5, 1, 1);
  }

  // Roda depan & belakang
  drawWheels(ctx, x + 3, x + w - 6, y + h - 2, V);
}

function drawCitySedan(ctx, x, y, w, h, kind) {
  const S = P.vehicles[kind] || P.vehicles.sedanMaroon;
  const V = P.vehicles;

  // Kabin & sedikit salju tipis di atap
  ctx.fillStyle = P.snowPure;
  ctx.fillRect(x + 5, y, 7, 1);
  ctx.fillStyle = S.roof;
  ctx.fillRect(x + 4, y + 1, 9, 2);
  ctx.fillStyle = S.window;
  ctx.fillRect(x + 5, y + 1, 3, 2);
  ctx.fillRect(x + 9, y + 1, 3, 2);

  // Bodi sedan
  ctx.fillStyle = S.body;
  ctx.fillRect(x, y + 3, w, 3);
  ctx.fillStyle = S.shade;
  ctx.fillRect(x, y + 5, w, 1);

  drawWheels(ctx, x + 3, x + w - 6, y + h - 2, V);
}

function drawNightCityBus(ctx, x, y, w, h, dir) {
  const B = P.vehicles.bus;
  const V = P.vehicles;

  // Atap bus bersalju
  ctx.fillStyle = B.roof;
  ctx.fillRect(x + 1, y, w - 2, 1);

  // Bodi panjang bus kota malam
  ctx.fillStyle = B.body;
  ctx.fillRect(x, y + 1, w, 5);
  ctx.fillStyle = B.stripe;
  ctx.fillRect(x, y + 6, w, 1);
  ctx.fillStyle = B.lower;
  ctx.fillRect(x, y + 7, w, 2);

  // Tanda rute oranye depan
  ctx.fillStyle = B.destSign;
  ctx.fillRect(dir === 1 ? x + w - 3 : x + 1, y + 2, 2, 1);

  // 5 jendela penumpang menyala kuning hangat
  const winStart = dir === 1 ? x + 2 : x + 5;
  for (let i = 0; i < 5; i++) {
    const wx = winStart + i * 5;
    ctx.fillStyle = B.windowEdge;
    ctx.fillRect(wx, y + 2, 4, 3);
    ctx.fillStyle = B.windowLit;
    ctx.fillRect(wx, y + 2, 3, 2);
  }

  drawWheels(ctx, x + 4, x + w - 8, y + h - 2, V);
}

function drawWheels(ctx, leftX, rightX, wheelY, V) {
  ctx.fillStyle = V.wheel;
  ctx.fillRect(leftX, wheelY, 3, 2);
  ctx.fillRect(rightX, wheelY, 3, 2);
  ctx.fillStyle = V.hub;
  ctx.fillRect(leftX + 1, wheelY, 1, 1);
  ctx.fillRect(rightX + 1, wheelY, 1, 1);
}
