import * as THREE from 'three';

export function createRunwayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 4096;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Realistic asphalt aggregate grain & weathering streaks
  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const v = 28 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 4);
  }

  // Longitudinal tire wear grooves
  const gradCenter = ctx.createLinearGradient(256, 0, 768, 0);
  gradCenter.addColorStop(0, 'rgba(15,17,21,0)');
  gradCenter.addColorStop(0.5, 'rgba(15,17,21,0.34)');
  gradCenter.addColorStop(1, 'rgba(15,17,21,0)');
  ctx.fillStyle = gradCenter;
  ctx.fillRect(256, 0, 512, canvas.height);

  // Runway edge lines
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(28, 24, 14, canvas.height - 48);
  ctx.fillRect(canvas.width - 42, 24, 14, canvas.height - 48);

  const drawThresholdEnd = (yStart: number, flip: boolean) => {
    const dir = flip ? -1 : 1;
    for (let i = 0; i < 12; i++) {
      const kx = 85 + i * 74;
      if (Math.abs(kx + 24 - 512) < 40) continue;
      ctx.fillStyle = '#f8fafc';
      const ky = flip ? yStart - 170 : yStart;
      ctx.fillRect(kx, ky, 42, 170);
    }

    ctx.save();
    ctx.translate(canvas.width / 2, yStart + dir * 280);
    if (flip) ctx.rotate(Math.PI);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 145px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(flip ? '36' : '18', 0, 0);
    ctx.restore();

    const aimY = yStart + dir * 560;
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(210, aimY - 95, 95, 190);
    ctx.fillRect(canvas.width - 305, aimY - 95, 95, 190);

    for (let k = 1; k <= 3; k++) {
      const ty = yStart + dir * (390 + k * 230);
      ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
      ctx.fillRect(270, ty - 45, 36, 90);
      ctx.fillRect(canvas.width - 306, ty - 45, 36, 90);
    }

    for (let s = 0; s < 75; s++) {
      const sx = 410 + (Math.random() - 0.5) * 190;
      const sy = yStart + dir * (310 + Math.random() * 540);
      ctx.fillStyle = 'rgba(10, 12, 16, 0.42)';
      ctx.fillRect(sx, sy, 4 + Math.random() * 6, 70 + Math.random() * 150);
    }
  };

  drawThresholdEnd(55, false);
  drawThresholdEnd(canvas.height - 55, true);

  // Crisp concrete edge shoulders & yellow blast-pad chevrons on ends
  ctx.fillStyle = '#3b424d';
  ctx.fillRect(0, 0, 26, canvas.height);
  ctx.fillRect(canvas.width - 26, 0, 26, canvas.height);

  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 10;
  for (let c = 0; c < 4; c++) {
    const cyTop = 10 + c * 11;
    ctx.beginPath();
    ctx.moveTo(80, cyTop + 28);
    ctx.lineTo(512, cyTop);
    ctx.lineTo(canvas.width - 80, cyTop + 28);
    ctx.stroke();
    const cyBot = canvas.height - 10 - c * 11;
    ctx.beginPath();
    ctx.moveTo(80, cyBot - 28);
    ctx.lineTo(512, cyBot);
    ctx.lineTo(canvas.width - 80, cyBot - 28);
    ctx.stroke();
  }

  ctx.fillStyle = '#f8fafc';
  for (let y = 460; y < canvas.height - 460; y += 140) {
    ctx.fillRect(canvas.width / 2 - 12, y, 24, 86);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createGrassTerrainTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#36562d';
  ctx.fillRect(0, 0, 512, 512);

  // Mowed airfield grass bands for unmistakable ground depth & speed sensation!
  for (let band = 0; band < 16; band++) {
    ctx.fillStyle = band % 2 === 0 ? 'rgba(65, 102, 48, 0.35)' : 'rgba(42, 68, 34, 0.35)';
    ctx.fillRect(0, band * 32, 512, 32);
  }

  const greens = ['#2f4d27', '#3f6332', '#4a703b', '#33522b', '#567c44'];
  for (let i = 0; i < 8500; i++) {
    ctx.fillStyle = greens[i % greens.length];
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2 + Math.random() * 4, 2 + Math.random() * 4);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(95, 140);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFuselageTexture(
  primaryHex: string,
  accentHex: string,
  windowsCount: number,
  maxAnisotropy: number,
  options?: { isDoubleDeck?: boolean; isPropeller?: boolean; isMilitary?: boolean }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(2, 2);

  // With Z-normalized UVs:
  // U (x): 0/1024 = belly (-Y), 256 = right flank (+X), 512 = top spine (+Y), 768 = left flank (-X)
  // V (y): y=512 (v=0) = Nose tip, y=0 (v=1) = Tailcone tip
  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle cylindrical wrap shading (brighter top crown, soft side-to-belly gradient)
  const wrapGrad = ctx.createLinearGradient(0, 0, 1024, 0);
  wrapGrad.addColorStop(0, 'rgba(15, 23, 42, 0.22)');
  wrapGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.04)');
  wrapGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.14)');
  wrapGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.04)');
  wrapGrad.addColorStop(1, 'rgba(15, 23, 42, 0.22)');
  ctx.fillStyle = wrapGrad;
  ctx.fillRect(0, 0, 1024, 512);

  // Clean metallic/grey belly wrap around u near 0 and 1
  const bellyColor = options?.isPropeller
    ? '#dbe3ec'
    : options?.isMilitary
    ? '#475569'
    : '#94a3b8';
  ctx.fillStyle = bellyColor;
  ctx.fillRect(0, 0, 148, 512);
  ctx.fillRect(876, 0, 148, 512);

  // Airline Cheatline Stripes along BOTH flanks (aligned just below upper cabin windows)
  ctx.fillStyle = accentHex;
  ctx.fillRect(256, 48, 22, 412);
  ctx.fillRect(746, 48, 22, 412);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(278, 48, 4, 412);
  ctx.fillRect(742, 48, 4, 412);

  // Subtle fuselage skin panel rings & longitudinal stringer seams
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.10)';
  ctx.lineWidth = 1.1;
  for (let y = 36; y < 484; y += 30) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  if (windowsCount > 0) {
    const startY = 102; // aft cabin (near tail)
    const endY = options?.isDoubleDeck ? 404 : 412; // fwd cabin (behind flight deck)

    const drawWindowRow = (xCenter: number, count: number, yFrom: number, yTo: number, winW = 24) => {
      const sY = (yTo - yFrom) / count;
      const winH = Math.min(9.5, Math.max(5.5, sY * 0.62));
      const xPos = xCenter - winW * 0.5;
      for (let i = 0; i < count; i++) {
        const wy = yFrom + i * sY;
        if (Math.abs(wy - 108) < 12 || Math.abs(wy - 255) < 10 || Math.abs(wy - 404) < 12) continue;

        ctx.fillStyle = 'rgba(148, 163, 184, 0.72)';
        ctx.beginPath();
        ctx.roundRect(xPos - 2, wy - 1.5, winW + 4, winH + 3, 4);
        ctx.fill();

        ctx.fillStyle = '#071122';
        ctx.beginPath();
        ctx.roundRect(xPos, wy, winW, winH, 3);
        ctx.fill();

        ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.45)' : 'rgba(125, 211, 252, 0.55)';
        ctx.fillRect(xPos + 3, wy + 1.5, winW - 6, Math.max(2, winH * 0.34));
      }
    };

    // Main deck passenger windows clearly positioned ABOVE fuselage midline (u ≈ 0.305 & 0.695)
    drawWindowRow(312, windowsCount, startY, endY, 24);
    drawWindowRow(712, windowsCount, startY, endY, 24);

    if (options?.isDoubleDeck) {
      // Boeing 747-8 forward lower-deck nose windows + iconic upper-deck lounge window row
      drawWindowRow(305, 5, 422, 464, 20);
      drawWindowRow(719, 5, 422, 464, 20);
      drawWindowRow(392, 13, 306, 424, 20);
      drawWindowRow(632, 13, 306, 424, 20);
    }

    // Precision Cabin Doors (fwd L1/R1, mid overwing/L2, aft L4/R4)
    for (const dy of [98, 250, 396]) {
      for (const dx of [282, 710]) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.fillStyle = 'rgba(241, 245, 249, 0.55)';
        ctx.fillRect(dx, dy, 32, 16);
        ctx.strokeRect(dx, dy, 32, 16);
        ctx.fillStyle = '#071122';
        ctx.fillRect(dx + 10, dy + 4, 11, 7);
      }
    }

    // Flush Curved 6-Pane Flight Deck Cockpit Windshield (Zero protruding 3D boxes!)
    const cockpitYTop = options?.isDoubleDeck ? 444 : 448;
    const cockpitYBot = options?.isDoubleDeck ? 464 : 469;
    const panes: [number, number, number, number][] = [
      [352, 404, cockpitYTop - 5, cockpitYBot - 8], // outer right side window
      [409, 456, cockpitYTop - 2, cockpitYBot - 4], // inner right brow pane
      [461, 509, cockpitYTop, cockpitYBot],         // right main windshield
      [515, 563, cockpitYTop, cockpitYBot],         // left main windshield
      [568, 615, cockpitYTop - 2, cockpitYBot - 4], // inner left brow pane
      [620, 672, cockpitYTop - 5, cockpitYBot - 8], // outer left side window
    ];

    // Sleek dark metallic cockpit mask bezel around panes
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(346, cockpitYTop - 8, 332, cockpitYBot - cockpitYTop + 12, 8);
    ctx.fill();

    for (const [x1, x2, y1, y2] of panes) {
      const g = ctx.createLinearGradient(0, y1, 0, y2);
      g.addColorStop(0, '#0c2340');
      g.addColorStop(0.45, '#071122');
      g.addColorStop(1, '#030812');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x1, y1, x2 - x1, y2 - y1, 3);
      ctx.fill();

      // Glossy sky reflection glint on upper edge of each cockpit window
      ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
      ctx.fillRect(x1 + 3, y1 + 2, x2 - x1 - 6, 3);
    }

    // Subtle hairline radome panel seam + red static port markers (no harsh thick ring!)
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(100, 476, 824, 1.5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(280, 444, 10, 2.5);
    ctx.fillRect(734, 444, 10, 2.5);
  } else if (options?.isPropeller) {
    // Cessna 172S distinctive cabin side windows, rear window, door seam and cowl vents
    ctx.fillStyle = accentHex;
    ctx.fillRect(272, 40, 20, 410);
    ctx.fillRect(732, 40, 20, 410);

    ctx.fillStyle = '#071122';
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(324, 240, 86, 86, 10);
    ctx.roundRect(614, 240, 86, 86, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(186, 230, 253, 0.36)';
    ctx.fillRect(334, 248, 66, 22);
    ctx.fillRect(624, 248, 66, 22);

    ctx.fillStyle = '#071122';
    ctx.beginPath();
    ctx.roundRect(326, 184, 68, 44, 8);
    ctx.roundRect(630, 184, 68, 44, 8);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(310, 458, 80, 22);
    ctx.fillRect(634, 458, 80, 22);
  } else if (options?.isMilitary) {
    // Tactical FAB panel lines, roundel accents & air intake stripes
    ctx.fillStyle = '#eab308';
    ctx.fillRect(278, 170, 14, 150);
    ctx.fillRect(732, 170, 14, 150);
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(292, 170, 10, 150);
    ctx.fillRect(722, 170, 10, 150);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(340, 452, 60, 14);
    ctx.fillRect(624, 452, 60, 14);
  }

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTailFinTexture(
  primaryHex: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(2, 2);

  // Vertical UV: y=512 (v=0) is base of fin, y=0 (v=1) is tip of fin
  // Horizontal UV: x=0 (u=0) is leading edge, x=512 (u=1) is trailing edge
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 512);

  // Clean angled airline livery sweeping smoothly from leading edge toward lower trailing edge
  ctx.fillStyle = primaryHex;
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(0, 128);
  ctx.lineTo(318, 512);
  ctx.closePath();
  ctx.fill();

  // Subtle accent swoosh & crisp stylized wing emblem
  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(148, 322);
  ctx.quadraticCurveTo(278, 222, 430, 125);
  ctx.quadraticCurveTo(335, 255, 238, 355);
  ctx.closePath();
  ctx.fill();

  // Clean panel hinge seam along rudder line (u ≈ 0.78)
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(400, 0);
  ctx.lineTo(400, 512);
  ctx.stroke();

  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createCityFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Sleek modern glass-and-concrete skyscraper facade
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 512);

  // Vertical mullion ribs
  ctx.fillStyle = '#94a3b8';
  for (let x = 0; x < 256; x += 16) {
    ctx.fillRect(x, 0, 3, 512);
  }

  // Horizontal floor spandrel bands + illuminated glass office panes
  for (let y = 10; y < 498; y += 18) {
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, y - 3, 256, 3);
    for (let x = 4; x < 248; x += 16) {
      const seed = (x * 13 + y * 29) % 11;
      if (seed < 2) ctx.fillStyle = '#fef08a';
      else if (seed < 5) ctx.fillStyle = '#7dd3fc';
      else if (seed < 8) ctx.fillStyle = '#1e3a5f';
      else ctx.fillStyle = '#0f172a';
      ctx.fillRect(x, y, 10, 12);
    }
  }

  // Rooftop mechanical crown band
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createCityEmissiveTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, 256, 512);

  for (let y = 10; y < 498; y += 18) {
    for (let x = 4; x < 248; x += 16) {
      const seed = (x * 13 + y * 29) % 11;
      if (seed < 2) {
        ctx.fillStyle = '#fde047';
        ctx.fillRect(x, y, 10, 12);
      } else if (seed < 4) {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(x, y, 10, 12);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

export function createCloudAlphaTexture(imageUrl: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const drawFallback = () => {
    ctx.clearRect(0, 0, 256, 256);
    const puffs = [
      [128, 130, 72],
      [90, 145, 52],
      [165, 142, 55],
      [128, 95, 58],
      [102, 115, 48],
      [155, 115, 48],
    ];
    for (const [px, py, r] of puffs) {
      const grad = ctx.createRadialGradient(px, py - r * 0.15, r * 0.1, px, py, r);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.65, 'rgba(235,242,250,0.65)');
      grad.addColorStop(1, 'rgba(220,232,245,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawFallback();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    ctx.clearRect(0, 0, 256, 256);
    ctx.drawImage(img, 0, 0, 256, 256);
    const imgData = ctx.getImageData(0, 0, 256, 256);
    const d = imgData.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
      const alpha = Math.max(0, Math.min(255, (lum - 16) * 2.2));
      const idx = i / 4;
      const x = (idx % 256) / 256 - 0.5;
      const y = Math.floor(idx / 256) / 256 - 0.5;
      const dist = Math.hypot(x, y) * 2;
      const edgeFade = Math.max(0, Math.min(1, (1 - dist) * 2.5));
      d[i + 3] = Math.round(alpha * edgeFade);
      d[i] = Math.min(255, d[i] + 20);
      d[i + 1] = Math.min(255, d[i + 1] + 20);
      d[i + 2] = Math.min(255, d[i + 2] + 24);
    }
    ctx.putImageData(imgData, 0, 0);
    tex.needsUpdate = true;
  };
  img.src = imageUrl;

  return tex;
}

export function createCockpitInstrumentCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
} {
  // 1024x256 keeps GPU upload fast (60 FPS friendly!) while crisp on 3D screens
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#070b12';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

export function draw3DCockpitDisplays(
  ctx: CanvasRenderingContext2D,
  texture: THREE.CanvasTexture,
  data: {
    powered: boolean;
    iasKt: number;
    tasKt?: number;
    altFt: number;
    vsFpm: number;
    headingDeg: number;
    pitchDeg: number;
    rollDeg: number;
    n1Avg: number;
    flapsDeg: number;
    gearDown: boolean;
    ilsLoc: number;
    ilsGs: number;
    hasIls: boolean;
    apMaster: boolean;
    targetAltFt: number;
    targetHdgDeg: number;
    targetSpdKt: number;
  }
) {
  ctx.save();
  ctx.scale(0.5, 0.5); // Reuse 2048x512 coordinate math cleanly on 1024x256 buffer!
  ctx.fillStyle = '#0b1017';
  ctx.fillRect(0, 0, 2048, 512);

  if (!data.powered) {
    for (const sx of [40, 540, 1040, 1540]) {
      ctx.fillStyle = '#05080f';
      ctx.fillRect(sx, 40, 460, 432);
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 6;
      ctx.strokeRect(sx, 40, 460, 432);
    }
    ctx.fillStyle = '#334155';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BATERIA / AVIÔNICOS DESLIGADOS', 1024, 265);
    ctx.restore();
    texture.needsUpdate = true;
    return;
  }

  // Screen 1: Captain PFD
  const drawPfd = (ox: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox, 40, 460, 432);
    ctx.clip();
    ctx.fillStyle = '#04080f';
    ctx.fillRect(ox, 40, 460, 432);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 92, 75, 276, 315);
    ctx.clip();
    ctx.translate(ox + 230, 232);
    ctx.rotate((-data.rollDeg * Math.PI) / 180);
    const pitchPx = data.pitchDeg * 5.8;
    ctx.fillStyle = '#1565a8';
    ctx.fillRect(-350, -450 + pitchPx, 700, 450);
    ctx.fillStyle = '#734218';
    ctx.fillRect(-350, pitchPx, 700, 450);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-300, pitchPx);
    ctx.lineTo(300, pitchPx);
    ctx.stroke();

    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.5;
    for (const deg of [-20, -10, 10, 20]) {
      const py = pitchPx - deg * 5.8;
      ctx.beginPath();
      ctx.moveTo(-45, py);
      ctx.lineTo(45, py);
      ctx.stroke();
    }
    ctx.restore();

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(ox + 172, 232);
    ctx.lineTo(ox + 212, 232);
    ctx.lineTo(ox + 212, 246);
    ctx.moveTo(ox + 288, 232);
    ctx.lineTo(ox + 248, 232);
    ctx.lineTo(ox + 248, 246);
    ctx.stroke();

    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(ox + 8, 75, 78, 315);
    ctx.fillRect(ox + 374, 75, 78, 315);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox + 8, 206, 78, 52);
    ctx.strokeStyle = '#4ade80';
    ctx.strokeRect(ox + 374, 206, 78, 52);

    const kmh = Math.round((data.tasKt ?? data.iasKt) * 1.852);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 28px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(kmh), ox + 47, 238);
    ctx.font = 'bold 14px monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('KM/H', ox + 47, 255);
    ctx.fillStyle = '#4ade80';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(String(Math.round(data.altFt)), ox + 413, 242);

    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ox + 8, 44, 444, 28);
    ctx.fillStyle = data.apMaster ? '#4ade80' : '#f59e0b';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(data.apMaster ? 'AP1 ENGAGED · FD ON' : 'MANUAL · FD READY', ox + 230, 65);

    if (data.hasIls) {
      ctx.fillStyle = '#e879f9';
      const lx = ox + 230 + data.ilsLoc * 85;
      const gy = 232 - data.ilsGs * 85;
      ctx.fillRect(lx - 8, 396, 16, 16);
      ctx.fillRect(ox + 350, gy - 8, 16, 16);
    }
    ctx.restore();

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 6;
    ctx.strokeRect(ox, 40, 460, 432);
  };

  drawPfd(40);

  // Screen 2: Navigation Display
  ctx.fillStyle = '#060c14';
  ctx.fillRect(540, 40, 460, 432);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(540, 40, 460, 432);

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(770, 278, 148, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(770, 278, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`HDG ${String(Math.round(data.headingDeg)).padStart(3, '0')}°`, 770, 88);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.moveTo(770, 256);
  ctx.lineTo(786, 296);
  ctx.lineTo(754, 296);
  ctx.closePath();
  ctx.fill();

  // Screen 3: EICAS
  ctx.fillStyle = '#060c14';
  ctx.fillRect(1040, 40, 460, 432);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(1040, 40, 460, 432);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 26px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('EICAS · PROPULSÃO', 1068, 86);

  ctx.fillStyle = '#22c55e';
  ctx.font = 'bold 54px monospace';
  ctx.fillText(`N1 ${data.n1Avg.toFixed(1)}%`, 1068, 165);

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`VS  ${Math.round(data.vsFpm)} fpm`, 1068, 240);
  ctx.fillText(`FLP ${Math.round(data.flapsDeg)}°`, 1068, 300);

  ctx.fillStyle = data.gearDown ? '#22c55e' : '#f59e0b';
  ctx.fillText(data.gearDown ? 'TREM: 3 VERDES' : 'TREM: RECOLHIDO', 1068, 365);

  // Screen 4: MCP
  ctx.fillStyle = '#060c14';
  ctx.fillRect(1540, 40, 460, 432);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(1540, 40, 460, 432);

  ctx.fillStyle = '#a855f7';
  ctx.font = 'bold 26px monospace';
  ctx.fillText('AUTOPILOT MCP', 1568, 86);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.fillText(`SPD  ${data.targetSpdKt} KT`, 1568, 155);
  ctx.fillText(`HDG  ${String(data.targetHdgDeg).padStart(3, '0')}°`, 1568, 220);
  ctx.fillText(`ALT  ${data.targetAltFt} FT`, 1568, 285);
  ctx.fillStyle = data.apMaster ? '#4ade80' : '#64748b';
  ctx.fillText(data.apMaster ? 'STATUS: ATIVO' : 'STATUS: STANDBY', 1568, 365);

  ctx.restore();
  texture.needsUpdate = true;
}
