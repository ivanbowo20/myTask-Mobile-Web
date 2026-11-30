import { CHRISTMAS_PALETTE as P, seededRandom } from './palette';

/**
 * Menggambar bintang langit yang berkedip lembut.
 */
export function drawTwinklingStars(ctx, stars, timeSec) {
  for (let i = 0; i < stars.length; i++) {
    const s = stars[i];
    const pulse = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * s.speed + s.phase));
    ctx.globalAlpha = pulse;
    ctx.fillStyle = s.color;
    ctx.fillRect(s.x, s.y, 1, 1);

    if (s.cross && pulse > 0.78) {
      ctx.globalAlpha = pulse * 0.45;
      ctx.fillRect(s.x - 1, s.y, 3, 1);
      ctx.fillRect(s.x, s.y - 1, 1, 3);
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * Menggambar antena pencakar langit berkedip merah & jendela yang berganti nyala perlahan.
 */
export function drawBuildingDynamics(ctx, anchors, timeSec) {
  // 1. Jendela gedung yang sesekali berubah nyala/padam secara organik
  for (let i = 0; i < anchors.windows.length; i++) {
    const w = anchors.windows[i];
    const cycle = Math.floor((timeSec + w.phase) / w.period);
    const isLitNow = cycle % 2 === 0 ? w.initiallyLit : !w.initiallyLit;
    ctx.fillStyle = isLitNow ? w.litColor : P.buildingWindowOff;
    ctx.fillRect(w.x, w.y, w.w, w.h);
  }

  // 2. Antena gedung berkedip merah ritmis penerbangan malam (~0.5 Hz)
  for (let i = 0; i < anchors.antennas.length; i++) {
    const a = anchors.antennas[i];
    const wave = 0.5 + 0.5 * Math.sin(timeSec * 2.8 + a.phase);
    if (wave > 0.35) {
      ctx.fillStyle = P.antennaHalo;
      ctx.globalAlpha = wave * 0.6;
      ctx.fillRect(a.x - 1, a.y - 1, 3, 3);
      ctx.fillStyle = P.antennaBeacon;
      ctx.globalAlpha = Math.min(1, wave * 1.15);
      ctx.fillRect(a.x, a.y, 1, 1);
    }
  }
  ctx.globalAlpha = 1;
}

/**
 * Menggambar untaian lampu gantung warna-warni antar gedung dengan kedip lembut.
 */
export function drawGarlandLights(ctx, garlandBulbs, timeSec) {
  for (let i = 0; i < garlandBulbs.length; i++) {
    const b = garlandBulbs[i];
    const glow = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeSec * 1.4 + b.phase));

    // Halo lembut 1px
    ctx.fillStyle = b.color;
    ctx.globalAlpha = glow * 0.25;
    ctx.fillRect(b.x - 1, b.y - 1, 3, 3);

    // Inti bohlam
    ctx.globalAlpha = glow;
    ctx.fillRect(b.x, b.y, 1, 1);
  }
  ctx.globalAlpha = 1;
}

/**
 * Menggambar kerlap-kelip ritmis lambat lampu ornamen pohon & bintang emas puncak berpendar hangat.
 */
export function drawTreeLightsAndStar(ctx, starAnchor, treeLights, timeSec) {
  // 1. Lampu ornamen pohon Natal (kedip halus ritmis lambat dengan halo piksel hangat)
  for (let i = 0; i < treeLights.length; i++) {
    const l = treeLights[i];
    const wave = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(timeSec * l.speed * 1.8 + l.phase));

    ctx.fillStyle = l.color;
    ctx.globalAlpha = wave * 0.28;
    ctx.fillRect(l.x - 1, l.y - 1, 3, 3);

    ctx.globalAlpha = wave;
    ctx.fillRect(l.x, l.y, l.large ? 2 : 1, 1);

    if (wave > 0.86) {
      ctx.fillStyle = P.starCore;
      ctx.globalAlpha = (wave - 0.86) * 5;
      ctx.fillRect(l.x, l.y, 1, 1);
    }
  }

  // 2. Bintang emas 8-sudut di puncak pohon dengan halo piksel konsentris
  if (starAnchor) {
    const { x, y } = starAnchor;
    const pulse = 0.78 + 0.22 * Math.sin(timeSec * 1.6);

    // Halo konsentris kotak piksel hangat
    ctx.fillStyle = P.starGoldMid;
    ctx.globalAlpha = 0.08 * pulse;
    ctx.fillRect(x - 8, y - 8, 17, 17);
    ctx.globalAlpha = 0.14 * pulse;
    ctx.fillRect(x - 5, y - 5, 11, 11);
    ctx.globalAlpha = 0.24 * pulse;
    ctx.fillRect(x - 3, y - 3, 7, 7);

    // Sinar bintang 8-sudut
    ctx.globalAlpha = 1;
    ctx.fillStyle = P.starGoldEdge;
    ctx.fillRect(x, y - 4, 1, 9);
    ctx.fillRect(x - 4, y, 9, 1);
    ctx.fillRect(x - 2, y - 2, 1, 1);
    ctx.fillRect(x + 2, y - 2, 1, 1);
    ctx.fillRect(x - 2, y + 2, 1, 1);
    ctx.fillRect(x + 2, y + 2, 1, 1);

    ctx.fillStyle = P.starBright;
    ctx.fillRect(x, y - 2, 1, 5);
    ctx.fillRect(x - 2, y, 5, 1);
    ctx.fillRect(x - 1, y - 1, 3, 3);

    ctx.fillStyle = P.starCore;
    ctx.fillRect(x, y, 1, 1);
  }

  ctx.globalAlpha = 1;
}

/**
 * Membangun pool salju ringan-sedang dengan 3 kedalaman (far/mid/near).
 * Kepadatan otomatis dikurangi di mobile demi performa zero-lag.
 */
export function createSnowPool(gridW, gridH, isMobile) {
  const count = isMobile ? 42 : 98;
  const flakes = [];

  for (let i = 0; i < count; i++) {
    const r1 = seededRandom(i * 11 + 1);
    const r2 = seededRandom(i * 23 + 2);
    const r3 = seededRandom(i * 37 + 3);
    const r4 = seededRandom(i * 53 + 4);

    const depth = r3 > 0.78 ? 'near' : r3 > 0.4 ? 'mid' : 'far';
    const speedY =
      depth === 'near' ? 11 + r2 * 4 : depth === 'mid' ? 7.5 + r2 * 3 : 4.5 + r2 * 2;
    const swayAmp = depth === 'near' ? 3.2 : depth === 'mid' ? 2.0 : 1.1;
    const opacity = depth === 'near' ? 0.85 : depth === 'mid' ? 0.62 : 0.38;

    flakes.push({
      baseX: r1 * gridW,
      y: r2 * gridH,
      speedY,
      swayAmp,
      swayFreq: 0.7 + r4 * 0.9,
      phase: r4 * Math.PI * 2,
      size: depth === 'near' ? 2 : 1,
      opacity,
    });
  }

  return flakes;
}

/**
 * Memperbarui & menggambar partikel salju piksel tajam (0% blur overhead).
 */
export function updateAndDrawSnow(ctx, flakes, dt, timeSec, gridW, gridH, isReducedMotion) {
  ctx.fillStyle = P.snowPure;

  for (let i = 0; i < flakes.length; i++) {
    const f = flakes[i];
    if (!isReducedMotion && dt > 0) {
      f.y += f.speedY * dt;
      if (f.y > gridH + 2) {
        f.y = -2;
      }
    }

    const swayX = Math.sin(timeSec * f.swayFreq + f.phase) * f.swayAmp;
    const drawX = Math.round(((f.baseX + swayX) % gridW + gridW) % gridW);
    const drawY = Math.round(f.y);

    ctx.globalAlpha = f.opacity;
    ctx.fillRect(drawX, drawY, f.size, f.size);
  }
  ctx.globalAlpha = 1;
}
