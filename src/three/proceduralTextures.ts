import * as THREE from 'three';

export function createRunwayTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 4096;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const v = 28 + Math.floor(Math.random() * 24);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(x, y, 2, 4);
  }

  const gradCenter = ctx.createLinearGradient(256, 0, 768, 0);
  gradCenter.addColorStop(0, 'rgba(15,17,21,0)');
  gradCenter.addColorStop(0.5, 'rgba(15,17,21,0.34)');
  gradCenter.addColorStop(1, 'rgba(15,17,21,0)');
  ctx.fillStyle = gradCenter;
  ctx.fillRect(256, 0, 512, canvas.height);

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
  // High-resolution crisp grass blades & rich organic meadow detail (zero blurry pixel blocks!)
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3c6131';
  ctx.fillRect(0, 0, 1024, 1024);

  // Subtle natural soil & sunlit pasture mottling
  for (let i = 0; i < 420; i++) {
    const px = ((i * 733) % 1024);
    const py = ((i * 919) % 1024);
    const r = 18 + (i % 34);
    const grad = ctx.createRadialGradient(px, py, 2, px, py, r);
    grad.addColorStop(0, i % 3 === 0 ? 'rgba(92, 134, 62, 0.22)' : 'rgba(40, 68, 30, 0.20)');
    grad.addColorStop(1, 'rgba(60, 97, 49, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp mowed grass rows
  for (let band = 0; band < 32; band++) {
    ctx.fillStyle = band % 2 === 0 ? 'rgba(78, 120, 56, 0.14)' : 'rgba(42, 72, 32, 0.14)';
    ctx.fillRect(0, band * 32, 1024, 32);
  }

  // Fine high-frequency grass blade strokes (razor-sharp near runway & low altitude)
  const bladeColors = ['#2b4a22', '#3a622d', '#4b7b38', '#5e8e44', '#6b9a4d', '#335427'];
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 26000; i++) {
    const gx = Math.random() * 1024;
    const gy = Math.random() * 1024;
    const len = 3 + Math.random() * 6;
    const tilt = (Math.random() - 0.5) * 3.5;
    ctx.strokeStyle = bladeColors[i % bladeColors.length];
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + tilt, gy - len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createLeafCanopyTexture(maxAnisotropy: number): THREE.CanvasTexture {
  // Crisp alpha-cutout botanical foliage cluster showing distinct individual serrated leaves
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Fine dark woody branchlets supporting leaf sprays
  ctx.strokeStyle = '#3f2e21';
  ctx.lineCap = 'round';
  const branches: [number, number, number, number, number][] = [
    [256, 470, 256, 260, 10],
    [256, 360, 145, 225, 6],
    [256, 350, 365, 220, 6],
    [256, 280, 175, 130, 5],
    [256, 275, 345, 125, 5],
    [256, 255, 256, 85, 5],
  ];
  for (const [x1, y1, x2, y2, w] of branches) {
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  const drawSingleLeaf = (lx: number, ly: number, len: number, wid: number, angle: number, shade: number) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);

    const g = ctx.createLinearGradient(-wid, -len, wid, len);
    if (shade === 0) {
      g.addColorStop(0, '#4ade80');
      g.addColorStop(0.55, '#22c55e');
      g.addColorStop(1, '#15803d');
    } else if (shade === 1) {
      g.addColorStop(0, '#86efac');
      g.addColorStop(0.5, '#16a34a');
      g.addColorStop(1, '#14532d');
    } else {
      g.addColorStop(0, '#22c55e');
      g.addColorStop(0.6, '#15803d');
      g.addColorStop(1, '#0f3d21');
    }

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(wid * 1.15, -len * 0.42, 0, -len);
    ctx.quadraticCurveTo(-wid * 1.15, -len * 0.42, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Crisp leaf midrib vein & dark botanical edge outline for close-up readability
    ctx.strokeStyle = 'rgba(10, 35, 18, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(187, 247, 208, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(0, -len * 0.85);
    ctx.stroke();

    ctx.restore();
  };

  // Arrange 165 distinct overlapping leaves inside a natural crown silhouette
  for (let i = 0; i < 165; i++) {
    const phi = i * 2.39996;
    const rad = Math.sqrt((i + 0.5) / 165) * 198;
    const cx = 256 + Math.cos(phi) * rad * 1.05;
    const cy = 248 + Math.sin(phi) * rad * 0.92;
    if (cy > 445) continue;
    const angle = phi + (i % 5) * 0.35 - 0.7;
    const leafLen = 28 + (i % 4) * 7;
    const leafWid = 10 + (i % 3) * 3;
    drawSingleLeaf(cx, cy, leafLen, leafWid, angle, i % 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createTreeBarkTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4a3525';
  ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 420; i++) {
    const x = (i * 29) % 256;
    const y = (i * 67) % 512;
    ctx.fillStyle = i % 2 === 0 ? '#362519' : '#634733';
    ctx.fillRect(x, y, 2 + (i % 4), 18 + (i % 32));
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createHouseFacadeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Clean sunlit Brazilian masonry plaster wall (neutral bright white so instanced wall tints shine cleanly!)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle plaster stucco grain
  for (let i = 0; i < 2400; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(148, 163, 184, 0.08)' : 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect((i * 83) % 512, (i * 139) % 512, 3, 3);
  }

  // Stone foundation plinth at bottom + white soffit fascia strip under eaves
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 456, 512, 56);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 512, 26);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 26, 512, 6);

  // Helper to paint crisp Colonial Window with wooden shutters & glass reflection
  const drawWindow = (wx: number, wy: number, ww: number, wh: number) => {
    // Shutters
    ctx.fillStyle = '#1e3a5f';
    ctx.fillRect(wx - 16, wy, 14, wh);
    ctx.fillRect(wx + ww + 2, wy, 14, wh);

    // Outer white masonry frame
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(wx - 4, wy - 4, ww + 8, wh + 8);

    // Dark tinted glass pane + sky gleam + mullions
    const glass = ctx.createLinearGradient(0, wy, 0, wy + wh);
    glass.addColorStop(0, '#0f2942');
    glass.addColorStop(1, '#061322');
    ctx.fillStyle = glass;
    ctx.fillRect(wx, wy, ww, wh);

    ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
    ctx.beginPath();
    ctx.moveTo(wx + 4, wy + 4);
    ctx.lineTo(wx + ww * 0.65, wy + 4);
    ctx.lineTo(wx + 4, wy + wh * 0.55);
    ctx.closePath();
    ctx.fill();

    // Window cross-mullions
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(wx + ww / 2 - 2, wy, 4, wh);
    ctx.fillRect(wx, wy + wh / 2 - 2, ww, 4);

    // Window sill
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(wx - 6, wy + wh + 2, ww + 12, 7);
  };

  // Paint 2 crisp windows + central wooden front door with step
  drawWindow(56, 130, 96, 132);
  drawWindow(360, 130, 96, 132);

  // Front wooden door & porch awning
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(204, 174, 104, 282);
  ctx.fillStyle = '#6d3b1a';
  ctx.fillRect(212, 182, 88, 274);
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 3;
  ctx.strokeRect(222, 196, 68, 92);
  ctx.strokeRect(222, 304, 68, 128);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(286, 326, 5, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createRoofTileTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Base neutral bright terracotta tone (tinted per house instance)
  ctx.fillStyle = '#e5dcd5';
  ctx.fillRect(0, 0, 512, 512);

  // Crisp overlapping clay colonial tile courses
  for (let row = 0; row < 16; row++) {
    const y = row * 32;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
    ctx.fillRect(0, y + 28, 512, 4);
    for (let col = 0; col < 16; col++) {
      const x = col * 32 + (row % 2 === 0 ? 0 : 16);
      const g = ctx.createLinearGradient(x, y, x + 32, y);
      g.addColorStop(0, 'rgba(255,255,255,0.16)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.02)');
      g.addColorStop(1, 'rgba(15,23,42,0.22)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 32, 30);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createFuselageTexture(
  primaryHex: string,
  accentHex: string,
  windowsCount: number,
  maxAnisotropy: number,
  options?: { isDoubleDeck?: boolean; isPropeller?: boolean; isMilitary?: boolean; isAirbusMask?: boolean }
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(2, 2);

  ctx.fillStyle = primaryHex;
  ctx.fillRect(0, 0, 1024, 512);

  // Subtle realistic metallic clearcoat shading around cylinder
  const wrapGrad = ctx.createLinearGradient(0, 0, 1024, 0);
  wrapGrad.addColorStop(0, 'rgba(15, 23, 42, 0.26)');
  wrapGrad.addColorStop(0.22, 'rgba(255, 255, 255, 0.05)');
  wrapGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.16)');
  wrapGrad.addColorStop(0.78, 'rgba(255, 255, 255, 0.05)');
  wrapGrad.addColorStop(1, 'rgba(15, 23, 42, 0.26)');
  ctx.fillStyle = wrapGrad;
  ctx.fillRect(0, 0, 1024, 512);

  const bellyColor = options?.isPropeller
    ? '#dbe3ec'
    : options?.isMilitary
    ? '#475569'
    : '#94a3b8';
  ctx.fillStyle = bellyColor;
  ctx.fillRect(0, 0, 148, 512);
  ctx.fillRect(876, 0, 148, 512);

  // Precision Airline Cheatline + Pinstripe
  ctx.fillStyle = accentHex;
  ctx.fillRect(252, 42, 22, 418);
  ctx.fillRect(750, 42, 22, 418);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(274, 42, 4, 418);
  ctx.fillRect(746, 42, 4, 418);

  // Crisp aluminum skin panel rings & rivets seam
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.12)';
  ctx.lineWidth = 1.1;
  for (let y = 32; y < 488; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  // Brazilian Aviation Registration Markings on Rear Flanks
  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.translate(222, 128);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText('PR-AER', 0, 0);
  ctx.restore();

  ctx.save();
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 14px monospace';
  ctx.textAlign = 'center';
  ctx.translate(802, 128);
  ctx.rotate(Math.PI / 2);
  ctx.fillText('PR-AER', 0, 0);
  ctx.restore();

  if (windowsCount > 0) {
    const startY = 102;
    const endY = options?.isDoubleDeck ? 402 : 412;

    const drawWindowRow = (xCenter: number, count: number, yFrom: number, yTo: number, winW = 24) => {
      const sY = (yTo - yFrom) / count;
      const winH = Math.min(9.5, Math.max(5.5, sY * 0.62));
      const xPos = xCenter - winW * 0.5;
      for (let i = 0; i < count; i++) {
        const wy = yFrom + i * sY;
        if (Math.abs(wy - 108) < 12 || Math.abs(wy - 255) < 10 || Math.abs(wy - 404) < 12) continue;

        ctx.fillStyle = 'rgba(100, 116, 139, 0.8)';
        ctx.beginPath();
        ctx.roundRect(xPos - 2, wy - 1.5, winW + 4, winH + 3, 4);
        ctx.fill();

        ctx.fillStyle = '#06101f';
        ctx.beginPath();
        ctx.roundRect(xPos, wy, winW, winH, 3);
        ctx.fill();

        ctx.fillStyle = i % 3 === 0 ? 'rgba(254, 240, 138, 0.48)' : 'rgba(125, 211, 252, 0.58)';
        ctx.fillRect(xPos + 3, wy + 1.5, winW - 6, Math.max(2, winH * 0.34));
      }
    };

    drawWindowRow(312, windowsCount, startY, endY, 24);
    drawWindowRow(712, windowsCount, startY, endY, 24);

    if (options?.isDoubleDeck) {
      drawWindowRow(305, 5, 422, 464, 20);
      drawWindowRow(719, 5, 422, 464, 20);
      drawWindowRow(392, 13, 306, 424, 20);
      drawWindowRow(632, 13, 306, 424, 20);
    }

    // Precision Cabin Doors with safety red warning markings & porthole
    for (const dy of [98, 250, 396]) {
      for (const dx of [282, 710]) {
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 2;
        ctx.fillStyle = 'rgba(241, 245, 249, 0.62)';
        ctx.fillRect(dx, dy, 32, 16);
        ctx.strokeRect(dx, dy, 32, 16);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(dx + 2, dy + 2, 4, 12);
        ctx.fillStyle = '#071122';
        ctx.fillRect(dx + 11, dy + 4, 11, 7);
      }
    }

    // Signature Collector-Miniature Cockpit Windshield Mask & 6 Glass Panes
    const cockpitYTop = options?.isDoubleDeck ? 442 : 447;
    const cockpitYBot = options?.isDoubleDeck ? 464 : 469;
    const panes: [number, number, number, number][] = [
      [352, 404, cockpitYTop - 5, cockpitYBot - 8],
      [409, 456, cockpitYTop - 2, cockpitYBot - 4],
      [461, 509, cockpitYTop, cockpitYBot],
      [515, 563, cockpitYTop, cockpitYBot],
      [568, 615, cockpitYTop - 2, cockpitYBot - 4],
      [620, 672, cockpitYTop - 5, cockpitYBot - 8],
    ];

    // Airbus A320neo / Embraer E195-E2 iconic curved black "raccoon mask" visor!
    if (options?.isAirbusMask) {
      ctx.fillStyle = '#0b0f17';
      ctx.beginPath();
      ctx.roundRect(334, cockpitYTop - 12, 356, cockpitYBot - cockpitYTop + 20, 14);
      ctx.fill();
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(346, cockpitYTop - 8, 332, cockpitYBot - cockpitYTop + 12, 8);
      ctx.fill();
    }

    for (const [x1, x2, y1, y2] of panes) {
      const g = ctx.createLinearGradient(0, y1, 0, y2);
      g.addColorStop(0, '#0c2340');
      g.addColorStop(0.45, '#071122');
      g.addColorStop(1, '#020612');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(x1, y1, x2 - x1, y2 - y1, 3);
      ctx.fill();

      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = 'rgba(186, 230, 253, 0.48)';
      ctx.fillRect(x1 + 3, y1 + 2, x2 - x1 - 6, 3.5);
    }

    // Radome lightning diverter strips & static ports
    ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
    ctx.fillRect(100, 476, 824, 1.5);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(280, 444, 10, 2.5);
    ctx.fillRect(734, 444, 10, 2.5);
  } else if (options?.isPropeller) {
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

  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = primaryHex;
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(0, 128);
  ctx.lineTo(318, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f59e0b';
  ctx.beginPath();
  ctx.moveTo(148, 322);
  ctx.quadraticCurveTo(278, 222, 430, 125);
  ctx.quadraticCurveTo(335, 255, 238, 355);
  ctx.closePath();
  ctx.fill();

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
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;
  ctx.save();
  ctx.scale(2, 2);

  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 256, 512);

  ctx.fillStyle = '#94a3b8';
  for (let x = 0; x < 256; x += 16) {
    ctx.fillRect(x, 0, 3, 512);
  }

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

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, 256, 12);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = maxAnisotropy;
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
  tex.anisotropy = maxAnisotropy;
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
  ctx.scale(0.5, 0.5);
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
