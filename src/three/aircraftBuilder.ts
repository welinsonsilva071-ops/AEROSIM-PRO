import * as THREE from 'three';
import type { AircraftSpec } from '../types/sim';
import {
  createCockpitInstrumentCanvas,
  createFuselageTexture,
  createTailFinTexture,
} from './proceduralTextures';

export interface Interactive3DSwitch {
  mesh: THREE.Mesh;
  actionId: string;
  label: string;
}

export interface AircraftRig {
  root: THREE.Group;
  exteriorGroup: THREE.Group;
  fuseMesh: THREE.Mesh;
  exteriorWindshieldGroup: THREE.Group;
  cockpitGroup: THREE.Group;
  propellers: THREE.Object3D[];
  fanSpinners: THREE.Object3D[];
  aileronLeft: THREE.Object3D;
  aileronRight: THREE.Object3D;
  elevator: THREE.Object3D;
  rudder: THREE.Object3D;
  flapsLeft: THREE.Object3D;
  flapsRight: THREE.Object3D;
  spoilers: THREE.Object3D[];
  gearGroups: THREE.Object3D[];
  yokePivot: THREE.Object3D;
  throttleLevers: THREE.Object3D[];
  flapLever: THREE.Object3D;
  gearLever: THREE.Object3D;
  navLightsMeshes: THREE.Mesh[];
  beaconLightMesh: THREE.Mesh;
  strobeLightMeshes: THREE.Mesh[];
  landingSpotLight: THREE.SpotLight;
  landingLightBulbs: THREE.Mesh[];
  fuelDumpTrails: THREE.Mesh[];
  explosionGroup: THREE.Group;
  explosionCore: THREE.Mesh;
  explosionOuter: THREE.Mesh;
  explosionWave: THREE.Mesh;
  explosionSmoke: THREE.Mesh[];
  explosionDebrisDirs: THREE.Vector3[];
  cockpitCanvas: HTMLCanvasElement;
  cockpitCtx: CanvasRenderingContext2D;
  cockpitTexture: THREE.CanvasTexture;
  interactiveSwitches: Interactive3DSwitch[];
  dispose: () => void;
}

interface WingStation {
  x: number;
  y: number;
  zLead: number;
  chord: number;
  thickness: number;
  cantRad?: number;
}

function createLoftedAirfoilGeometry(
  stations: WingStation[],
  camberFactor = 0.032,
  mirrorSide: 1 | -1 = 1
): THREE.BufferGeometry {
  const halfPts = 10;
  const ringCount = halfPts * 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let si = 0; si < stations.length; si++) {
    const st = stations[si];
    const uSpan = si / Math.max(1, stations.length - 1);
    const cant = st.cantRad ?? 0;
    const cosC = Math.cos(cant);
    const sinC = Math.sin(cant);

    for (let pi = 0; pi < ringCount; pi++) {
      let frac: number;
      let isUpper: boolean;
      if (pi <= halfPts) {
        frac = pi / halfPts;
        isUpper = true;
      } else {
        frac = 1 - (pi - halfPts) / halfPts;
        isUpper = false;
      }

      const s = 0.5 * (1 - Math.cos(frac * Math.PI));
      const yt =
        5 *
        st.thickness *
        (0.2969 * Math.sqrt(Math.max(0, s)) -
          0.126 * s -
          0.3516 * s * s +
          0.2843 * s * s * s -
          0.1015 * s * s * s * s);
      const yc = camberFactor * st.chord * 4 * s * (1 - s);
      const localY = yc + (isUpper ? yt : -yt * 0.68);
      const localZ = st.zLead + s * st.chord;

      const wx = mirrorSide * (st.x - localY * sinC);
      const wy = st.y + localY * cosC;

      positions.push(wx, wy, localZ);
      uvs.push(s, uSpan);
    }
  }

  for (let si = 0; si < stations.length - 1; si++) {
    const rowA = si * ringCount;
    const rowB = (si + 1) * ringCount;
    for (let pi = 0; pi < ringCount; pi++) {
      const next = (pi + 1) % ringCount;
      const a = rowA + pi;
      const b = rowB + pi;
      const c = rowB + next;
      const d = rowA + next;
      if (mirrorSide === 1) {
        indices.push(a, c, b, a, d, c);
      } else {
        indices.push(a, b, c, a, c, d);
      }
    }
  }

  const tipStart = (stations.length - 1) * ringCount;
  const tipCenterIdx = positions.length / 3;
  const lastSt = stations[stations.length - 1];
  positions.push(mirrorSide * lastSt.x, lastSt.y, lastSt.zLead + lastSt.chord * 0.5);
  uvs.push(0.5, 1);
  for (let pi = 0; pi < ringCount; pi++) {
    const next = (pi + 1) % ringCount;
    if (mirrorSide === 1) {
      indices.push(tipStart + next, tipCenterIdx, tipStart + pi);
    } else {
      indices.push(tipStart + pi, tipCenterIdx, tipStart + next);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function normalizeFuselageUVs(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const uv = geo.attributes.uv as THREE.BufferAttribute;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  const span = Math.max(0.01, maxZ - minZ);
  for (let i = 0; i < pos.count; i++) {
    uv.setY(i, (pos.getZ(i) - minZ) / span);
  }
  uv.needsUpdate = true;
}

function createB747SculptedFuselage(fuseLen: number, fuseRadius: number): THREE.BufferGeometry {
  const zStations = 44;
  const segs = 36;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const minZ = -fuseLen * 0.52;
  const maxZ = fuseLen * 0.54;

  const smoothstep = (edge0: number, edge1: number, x: number) => {
    const k = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
    return k * k * (3 - 2 * k);
  };

  for (let zi = 0; zi <= zStations; zi++) {
    const t = zi / zStations;
    const z = minZ + t * (maxZ - minZ);

    let rx = fuseRadius;
    if (t < 0.165) {
      const nt = t / 0.165;
      rx = fuseRadius * Math.pow(Math.sin(nt * (Math.PI / 2)), 0.72);
    } else if (t > 0.68) {
      const tt = (t - 0.68) / 0.32;
      rx = fuseRadius * (1 - Math.pow(tt, 1.32) * 0.96);
    }

    const noseDroopY = t < 0.22 ? -fuseRadius * 0.22 * Math.pow(1 - t / 0.22, 1.45) : 0;

    // Gradual organic Boeing 747-8 upper-deck hump blending from radome forehead to mid-fuselage
    const rise = smoothstep(0.075, 0.19, t);
    const fall = 1 - smoothstep(0.41, 0.59, t);
    const humpFactor = rise * fall;
    const humpLift = humpFactor * (fuseRadius * 0.54);

    for (let si = 0; si <= segs; si++) {
      const u = si / segs;
      const phi = u * Math.PI * 2;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const upMask = Math.max(0, -cosP);

      const upperLobe = 1 - Math.pow(upMask, 1.8) * (humpFactor * 0.18);
      const x = rx * sinP * upperLobe;
      const y = noseDroopY - rx * cosP + Math.pow(upMask, 1.32) * humpLift;

      positions.push(x, y, z);
      uvs.push(u, t);
    }
  }

  for (let zi = 0; zi < zStations; zi++) {
    for (let si = 0; si < segs; si++) {
      const a = zi * (segs + 1) + si;
      const b = (zi + 1) * (segs + 1) + si;
      const c = (zi + 1) * (segs + 1) + (si + 1);
      const d = zi * (segs + 1) + (si + 1);
      indices.push(a, d, c, a, c, b);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createVerticalFinGeometry(
  vRootC: number,
  vTipC: number,
  vSweep: number,
  vTailH: number,
  maxThick: number,
  uMin = 0,
  uMax = 1
): THREE.BufferGeometry {
  const stations = 12;
  const ringCount = 20;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let yi = 0; yi <= stations; yi++) {
    const v = yi / stations;
    const y = v * vTailH;
    const zLead = v * vSweep;
    const chord = vRootC + (vTipC - vRootC) * v;
    const thick = maxThick * (1 - v * 0.52);

    for (let pi = 0; pi < ringCount; pi++) {
      const theta = (pi / ringCount) * Math.PI * 2;
      const s = 0.5 * (1 - Math.cos(theta));
      const yt =
        5 *
        thick *
        (0.2969 * Math.sqrt(Math.max(0, s)) -
          0.126 * s -
          0.3516 * s * s +
          0.2843 * s * s * s -
          0.1015 * s * s * s * s);
      const x = Math.sin(theta) >= 0 ? yt : -yt;
      const z = zLead + s * chord;

      positions.push(x, y, z);
      uvs.push(uMin + s * (uMax - uMin), v);
    }
  }

  for (let yi = 0; yi < stations; yi++) {
    const rowA = yi * ringCount;
    const rowB = (yi + 1) * ringCount;
    for (let pi = 0; pi < ringCount; pi++) {
      const next = (pi + 1) % ringCount;
      indices.push(rowA + pi, rowB + pi, rowB + next, rowA + pi, rowB + next, rowA + next);
    }
  }

  const tipStart = stations * ringCount;
  const tipCenterIdx = positions.length / 3;
  positions.push(0, vTailH + maxThick * 0.06, vSweep + vTipC * 0.45);
  uvs.push((uMin + uMax) * 0.5, 1);
  for (let pi = 0; pi < ringCount; pi++) {
    const next = (pi + 1) % ringCount;
    indices.push(tipStart + pi, tipCenterIdx, tipStart + next);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildAircraftModel(
  spec: AircraftSpec,
  maxAnisotropy: number
): AircraftRig {
  const root = new THREE.Group();
  const exteriorGroup = new THREE.Group();
  const cockpitGroup = new THREE.Group();
  root.add(exteriorGroup);
  root.add(cockpitGroup);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const isC172 = spec.id === 'C172';
  const isTucano = spec.id === 'TUCANO';
  const isGripen = spec.id === 'GRIPEN';
  const isAtr = spec.id === 'ATR72';
  const isPhenom = spec.id === 'PHENOM300';
  const isG650 = spec.id === 'G650';
  const isKc390 = spec.id === 'KC390';
  const isE195 = spec.id === 'E195';
  const isA320 = spec.id === 'A320';
  const isB777 = spec.id === 'B777';
  const isB747 = spec.id === 'B747';

  const isHighWing = isC172 || isAtr || isKc390;
  const isTTail = isPhenom || isG650 || isAtr || isKc390;
  const isRearEngine = isPhenom || isG650;
  const isMilitary = isTucano || isGripen || isKc390;
  const isSingleNoseProp = isC172 || isTucano;

  const windowsCount =
    isC172 || isTucano || isGripen
      ? 0
      : isKc390
      ? 4
      : isPhenom
      ? 7
      : isG650
      ? 8
      : isAtr
      ? 18
      : isA320
      ? 28
      : isE195
      ? 30
      : isB777
      ? 42
      : 44;

  const fuselageTex = track(
    createFuselageTexture(spec.liveryPrimary, spec.liveryAccent, windowsCount, maxAnisotropy, {
      isDoubleDeck: isB747,
      isPropeller: isC172,
      isMilitary,
      isAirbusMask: isA320 || isE195,
    })
  );
  const tailTex = track(createTailFinTexture(spec.liveryPrimary, spec.liveryAccent, maxAnisotropy));

  const fuselageMat = track(
    new THREE.MeshPhysicalMaterial({
      map: fuselageTex,
      roughness: isMilitary ? 0.44 : 0.22,
      metalness: isMilitary ? 0.24 : 0.28,
      clearcoat: isMilitary ? 0.12 : 0.78,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.15,
    })
  );

  const whitePaintMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.liveryPrimary),
      roughness: isMilitary ? 0.46 : 0.24,
      metalness: isMilitary ? 0.22 : 0.26,
      clearcoat: isMilitary ? 0.12 : 0.72,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.1,
    })
  );

  const tailFinMat = track(
    new THREE.MeshPhysicalMaterial({
      map: tailTex,
      roughness: isMilitary ? 0.44 : 0.24,
      metalness: 0.25,
      clearcoat: isMilitary ? 0.12 : 0.65,
      clearcoatRoughness: 0.16,
      envMapIntensity: 1.1,
    })
  );

  const wingMat = track(
    new THREE.MeshPhysicalMaterial({
      color: isMilitary ? 0x64748b : 0xe2e8f0,
      roughness: isMilitary ? 0.42 : 0.28,
      metalness: 0.42,
      clearcoat: isMilitary ? 0.1 : 0.48,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.05,
    })
  );

  const bellyFairingMat = track(
    new THREE.MeshStandardMaterial({
      color: isMilitary ? 0x475569 : 0xcbd5e1,
      roughness: 0.34,
      metalness: 0.42,
    })
  );

  const accentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(spec.liveryAccent),
      roughness: 0.22,
      metalness: 0.32,
      clearcoat: 0.7,
      clearcoatRoughness: 0.15,
    })
  );

  const metalDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.35,
      metalness: 0.85,
    })
  );

  const chromeMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.1,
      metalness: 0.96,
    })
  );

  const tireMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.88,
      metalness: 0.05,
    })
  );

  const windshieldMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x07101d,
      roughness: 0.06,
      metalness: 0.82,
    })
  );

  const canopyGlassMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x0b2545,
      roughness: 0.08,
      metalness: 0.86,
      transparent: true,
      opacity: 0.82,
    })
  );

  const propellers: THREE.Object3D[] = [];
  const fanSpinners: THREE.Object3D[] = [];
  const spoilers: THREE.Object3D[] = [];
  const gearGroups: THREE.Object3D[] = [];

  const bodyY = spec.gearHeightM;
  const fuseRadius = isC172
    ? 0.64
    : isTucano
    ? 0.62
    : isGripen
    ? 0.78
    : isPhenom
    ? 0.92
    : isG650
    ? 1.24
    : isAtr
    ? 1.38
    : isE195
    ? 1.56
    : isA320
    ? 1.98
    : isKc390
    ? 2.02
    : isB777
    ? 3.08
    : 3.25;
  const fuseLen = spec.lengthM * 0.9;

  // 1. Scale-Accurate Sculpted Fuselage
  let fuseGeo: THREE.BufferGeometry;
  if (isB747) {
    fuseGeo = track(createB747SculptedFuselage(fuseLen, fuseRadius));
  } else {
    let lathePts: THREE.Vector2[];
    if (isC172) {
      lathePts = [
        new THREE.Vector2(0.05, -fuseLen * 0.505),
        new THREE.Vector2(fuseRadius * 0.42, -fuseLen * 0.49),
        new THREE.Vector2(fuseRadius * 0.70, -fuseLen * 0.45),
        new THREE.Vector2(fuseRadius * 0.78, -fuseLen * 0.36),
        new THREE.Vector2(fuseRadius * 0.85, -fuseLen * 0.28),
        new THREE.Vector2(fuseRadius * 1.03, -fuseLen * 0.16),
        new THREE.Vector2(fuseRadius * 1.05, -fuseLen * 0.04),
        new THREE.Vector2(fuseRadius * 0.96, fuseLen * 0.06),
        new THREE.Vector2(fuseRadius * 0.74, fuseLen * 0.18),
        new THREE.Vector2(fuseRadius * 0.52, fuseLen * 0.32),
        new THREE.Vector2(fuseRadius * 0.33, fuseLen * 0.45),
        new THREE.Vector2(0.08, fuseLen * 0.52),
      ];
    } else if (isTucano) {
      lathePts = [
        new THREE.Vector2(0.04, -fuseLen * 0.54),
        new THREE.Vector2(fuseRadius * 0.34, -fuseLen * 0.49),
        new THREE.Vector2(fuseRadius * 0.62, -fuseLen * 0.40),
        new THREE.Vector2(fuseRadius * 0.86, -fuseLen * 0.28),
        new THREE.Vector2(fuseRadius * 1.0, -fuseLen * 0.12),
        new THREE.Vector2(fuseRadius * 0.96, fuseLen * 0.08),
        new THREE.Vector2(fuseRadius * 0.72, fuseLen * 0.26),
        new THREE.Vector2(fuseRadius * 0.44, fuseLen * 0.42),
        new THREE.Vector2(0.10, fuseLen * 0.54),
      ];
    } else if (isGripen) {
      // Sleek needle-nose delta jet fighter fuselage
      lathePts = [
        new THREE.Vector2(0.01, -fuseLen * 0.56),
        new THREE.Vector2(fuseRadius * 0.22, -fuseLen * 0.48),
        new THREE.Vector2(fuseRadius * 0.54, -fuseLen * 0.36),
        new THREE.Vector2(fuseRadius * 0.84, -fuseLen * 0.22),
        new THREE.Vector2(fuseRadius * 1.02, -fuseLen * 0.04),
        new THREE.Vector2(fuseRadius * 1.04, fuseLen * 0.20),
        new THREE.Vector2(fuseRadius * 0.92, fuseLen * 0.38),
        new THREE.Vector2(fuseRadius * 0.72, fuseLen * 0.50),
        new THREE.Vector2(fuseRadius * 0.58, fuseLen * 0.52),
      ];
    } else if (isPhenom || isG650) {
      lathePts = [
        new THREE.Vector2(0.01, -fuseLen * 0.545),
        new THREE.Vector2(fuseRadius * 0.22, -fuseLen * 0.51),
        new THREE.Vector2(fuseRadius * 0.46, -fuseLen * 0.46),
        new THREE.Vector2(fuseRadius * 0.70, -fuseLen * 0.40),
        new THREE.Vector2(fuseRadius * 0.90, -fuseLen * 0.33),
        new THREE.Vector2(fuseRadius * 0.99, -fuseLen * 0.24),
        new THREE.Vector2(fuseRadius, -fuseLen * 0.14),
        new THREE.Vector2(fuseRadius, fuseLen * 0.22),
        new THREE.Vector2(fuseRadius * 0.84, fuseLen * 0.34),
        new THREE.Vector2(fuseRadius * 0.56, fuseLen * 0.43),
        new THREE.Vector2(fuseRadius * 0.28, fuseLen * 0.50),
        new THREE.Vector2(0.06, fuseLen * 0.54),
      ];
    } else {
      // Smooth commercial/cargo fuselage (ATR72, E195, A320, KC390, B777)
      lathePts = [
        new THREE.Vector2(0.01, -fuseLen * 0.515),
        new THREE.Vector2(fuseRadius * 0.28, -fuseLen * 0.50),
        new THREE.Vector2(fuseRadius * 0.52, -fuseLen * 0.475),
        new THREE.Vector2(fuseRadius * 0.74, -fuseLen * 0.44),
        new THREE.Vector2(fuseRadius * 0.90, -fuseLen * 0.39),
        new THREE.Vector2(fuseRadius * 0.98, -fuseLen * 0.33),
        new THREE.Vector2(fuseRadius, -fuseLen * 0.22),
        new THREE.Vector2(fuseRadius, fuseLen * 0.24),
        new THREE.Vector2(fuseRadius * 0.88, fuseLen * 0.34),
        new THREE.Vector2(fuseRadius * 0.64, fuseLen * 0.42),
        new THREE.Vector2(fuseRadius * 0.36, fuseLen * 0.49),
        new THREE.Vector2(0.11, fuseLen * 0.54),
      ];
    }
    fuseGeo = track(new THREE.LatheGeometry(lathePts, 40));
    fuseGeo.rotateX(Math.PI / 2);
    normalizeFuselageUVs(fuseGeo);
  }

  const fuseMesh = new THREE.Mesh(fuseGeo, fuselageMat);
  fuseMesh.position.set(0, bodyY, 0);
  if (isC172) {
    fuseMesh.scale.set(0.95, 1.08, 1);
  } else if (isGripen) {
    fuseMesh.scale.set(1.12, 0.88, 1);
  }
  fuseMesh.castShadow = true;
  fuseMesh.receiveShadow = true;
  exteriorGroup.add(fuseMesh);

  // Jet APU / Fighter Afterburner Exhaust Nozzle
  if (isGripen) {
    const abOuter = new THREE.Mesh(
      track(new THREE.CylinderGeometry(fuseRadius * 0.62, fuseRadius * 0.48, 0.95, 16)),
      metalDarkMat
    );
    abOuter.rotation.x = Math.PI / 2;
    abOuter.position.set(0, bodyY, fuseLen * 0.53);
    exteriorGroup.add(abOuter);

    const abGlow = new THREE.Mesh(
      track(new THREE.CircleGeometry(fuseRadius * 0.42, 16)),
      track(new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide }))
    );
    abGlow.position.set(0, bodyY, fuseLen * 0.56);
    exteriorGroup.add(abGlow);

    // Side supersonic cheek air intakes
    for (const side of [-1, 1]) {
      const intake = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.56, 3.6)), wingMat);
      intake.position.set(side * fuseRadius * 0.96, bodyY - 0.05, -0.4);
      exteriorGroup.add(intake);

      const intakeHole = new THREE.Mesh(track(new THREE.BoxGeometry(0.38, 0.46, 0.1)), tireMat);
      intakeHole.position.set(side * fuseRadius * 0.98, bodyY - 0.05, -2.22);
      exteriorGroup.add(intakeHole);
    }
  } else if (!isSingleNoseProp) {
    const apuNozzle = new THREE.Mesh(
      track(new THREE.CylinderGeometry(fuseRadius * 0.09, fuseRadius * 0.14, fuseRadius * 0.5, 10)),
      metalDarkMat
    );
    apuNozzle.rotation.x = Math.PI / 2;
    apuNozzle.position.set(0, bodyY + fuseRadius * 0.04, fuseLen * 0.54);
    exteriorGroup.add(apuNozzle);
  }

  // Wing-to-Body Fairing / KC-390 Cargo Gear Sponsons
  if (!isSingleNoseProp && !isGripen) {
    const fairing = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(fuseRadius * 0.94, spec.lengthM * 0.25, 6, 12)),
      bellyFairingMat
    );
    fairing.rotation.x = Math.PI / 2;
    fairing.scale.set(1.06, 0.56, 1);
    fairing.position.set(0, isHighWing ? bodyY + fuseRadius * 0.48 : bodyY - fuseRadius * 0.42, 0.4);
    exteriorGroup.add(fairing);
  }

  if (isKc390) {
    for (const side of [-1, 1]) {
      const sponson = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.76, 5.2, 6, 10)), bellyFairingMat);
      sponson.rotation.x = Math.PI / 2;
      sponson.position.set(side * (fuseRadius * 0.94), bodyY - fuseRadius * 0.55, 1.4);
      exteriorGroup.add(sponson);
    }
  }

  // Subtle Radome Tip Pitot Nose Detail + Dorsal VHF Antennas & SATCOM Radome
  if (!isSingleNoseProp) {
    const noseTip = new THREE.Mesh(
      track(new THREE.ConeGeometry(fuseRadius * 0.085, fuseRadius * 0.17, 12)),
      metalDarkMat
    );
    noseTip.rotation.x = -Math.PI / 2;
    noseTip.position.set(0, bodyY - fuseRadius * 0.04, -fuseLen * 0.515);
    exteriorGroup.add(noseTip);
  }

  if (!isC172 && !isGripen) {
    const antSpineY = bodyY + fuseRadius * (isB747 ? 1.48 : 1.0);
    const ant1 = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.34, 0.28)), whitePaintMat);
    ant1.position.set(0, antSpineY + 0.12, -fuseLen * 0.12);
    ant1.rotation.x = 0.22;
    exteriorGroup.add(ant1);

    const ant2 = new THREE.Mesh(track(new THREE.BoxGeometry(0.035, 0.28, 0.24)), whitePaintMat);
    ant2.position.set(0, bodyY + fuseRadius * 1.0 + 0.10, fuseLen * 0.14);
    ant2.rotation.x = 0.22;
    exteriorGroup.add(ant2);

    if (isB777 || isB747 || isA320 || isG650) {
      const satcom = new THREE.Mesh(
        track(new THREE.CapsuleGeometry(fuseRadius * 0.13, fuseRadius * 0.42, 6, 10)),
        whitePaintMat
      );
      satcom.rotation.x = Math.PI / 2;
      satcom.scale.set(1, 1, 0.42);
      satcom.position.set(0, bodyY + fuseRadius * 0.96, fuseLen * 0.02);
      exteriorGroup.add(satcom);
    }
  }

  // Exterior Windshield / Bubble Canopy with Miniature Seated Pilot (C172, Tucano & Gripen)
  const exteriorWindshieldGroup = new THREE.Group();
  const addSeatedMiniaturePilot = (pz: number, py: number, hasHelmet: boolean) => {
    const pilot = new THREE.Group();
    pilot.position.set(0, py, pz);
    const suitMat = track(new THREE.MeshLambertMaterial({ color: isMilitary ? 0x334155 : 0x1e3a5f }));
    const helmetMat = track(new THREE.MeshLambertMaterial({ color: hasHelmet ? 0xe2e8f0 : 0x1c1917 }));
    const torso = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.14, 0.24, 4, 8)), suitMat);
    torso.position.y = 0.14;
    pilot.add(torso);
    const head = new THREE.Mesh(track(new THREE.SphereGeometry(0.11, 10, 8)), helmetMat);
    head.position.y = 0.36;
    pilot.add(head);
    if (hasHelmet) {
      const visor = new THREE.Mesh(track(new THREE.BoxGeometry(0.16, 0.08, 0.12)), windshieldMat);
      visor.position.set(0, 0.37, -0.06);
      pilot.add(visor);
    }
    exteriorWindshieldGroup.add(pilot);
  };

  if (isC172) {
    const ws = new THREE.Mesh(track(new THREE.BoxGeometry(0.96, 0.44, 0.05)), canopyGlassMat);
    ws.position.set(0, bodyY + 0.54, -fuseLen * 0.24);
    ws.rotation.x = -0.82;
    exteriorWindshieldGroup.add(ws);

    const post = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.46, 0.06)), whitePaintMat);
    post.position.set(0, bodyY + 0.54, -fuseLen * 0.24);
    post.rotation.x = -0.82;
    exteriorWindshieldGroup.add(post);

    addSeatedMiniaturePilot(-fuseLen * 0.14, bodyY + 0.12, false);
  } else if (isTucano || isGripen) {
    const canopyLen = isTucano ? 2.4 : 2.9;
    const canopy = new THREE.Mesh(
      track(new THREE.CapsuleGeometry(fuseRadius * 0.56, canopyLen, 8, 14)),
      canopyGlassMat
    );
    canopy.rotation.x = Math.PI / 2;
    canopy.scale.set(0.88, 1.0, 0.85);
    canopy.position.set(0, bodyY + fuseRadius * 0.68, -fuseLen * (isGripen ? 0.22 : 0.12));
    exteriorWindshieldGroup.add(canopy);

    addSeatedMiniaturePilot(-fuseLen * (isGripen ? 0.24 : 0.15), bodyY + fuseRadius * 0.52, true);
  }
  exteriorGroup.add(exteriorWindshieldGroup);

  // 2. Precision Lofted Airfoil Wings + Sharklets / Winglets / Raked Tips / Canards
  const halfSpan = spec.wingspanM / 2;
  const wingY = isC172
    ? bodyY + fuseRadius * 0.88
    : isAtr || isKc390
    ? bodyY + fuseRadius * 0.74
    : isGripen
    ? bodyY - 0.06
    : bodyY - fuseRadius * 0.34;

  const rootChord = isC172
    ? 1.68
    : isTucano
    ? 2.15
    : isGripen
    ? 6.1
    : isPhenom
    ? 2.65
    : isAtr
    ? 3.1
    : isG650
    ? 4.6
    : isE195
    ? 5.2
    : isKc390
    ? 5.4
    : isA320
    ? 5.85
    : isB777
    ? 11.4
    : 12.6;

  const tipChord = rootChord * (isC172 ? 0.68 : isTucano ? 0.48 : isGripen ? 0.18 : 0.24);
  const sweepZ = isC172
    ? 0.22
    : isTucano
    ? 0.42
    : isAtr
    ? 0.9
    : isGripen
    ? 4.95
    : isPhenom
    ? 3.6
    : isKc390
    ? 4.6
    : isG650
    ? 6.2
    : isE195
    ? 7.0
    : isA320
    ? 7.8
    : isB777
    ? 15.8
    : 17.5;
  const dihedralY = isC172
    ? 0.22
    : isKc390
    ? -0.35
    : isGripen
    ? -0.15
    : isAtr
    ? 0.35
    : isB747
    ? 2.15
    : isB777
    ? 1.95
    : 1.15;
  const wingRootZ = isC172
    ? -0.45
    : isTucano
    ? -0.4
    : isGripen
    ? 1.1
    : isPhenom
    ? -0.35
    : -2.1;

  const isKinkedAirliner = isA320 || isB747 || isB777 || isE195;
  const wingStations: WingStation[] = [];
  if (isKinkedAirliner) {
    const kinkX = halfSpan * 0.35;
    const kinkZ = wingRootZ - rootChord * 0.42 + sweepZ * 0.35;
    const kinkChord = rootChord * 0.68;
    wingStations.push(
      { x: 0, y: wingY, zLead: wingRootZ - rootChord * 0.42, chord: rootChord, thickness: rootChord * 0.13 },
      { x: kinkX, y: wingY + dihedralY * 0.35, zLead: kinkZ, chord: kinkChord, thickness: kinkChord * 0.12 },
      {
        x: halfSpan,
        y: wingY + dihedralY,
        zLead: wingRootZ - rootChord * 0.42 + sweepZ,
        chord: tipChord,
        thickness: tipChord * 0.11,
      }
    );

    const tipZ = wingRootZ - rootChord * 0.42 + sweepZ;
    if (isA320) {
      wingStations.push(
        { x: halfSpan + 0.35, y: wingY + dihedralY + 0.35, zLead: tipZ + 0.32, chord: tipChord * 0.85, thickness: 0.11, cantRad: 0.45 },
        { x: halfSpan + 0.62, y: wingY + dihedralY + 1.05, zLead: tipZ + 0.85, chord: tipChord * 0.62, thickness: 0.08, cantRad: 1.05 },
        { x: halfSpan + 0.72, y: wingY + dihedralY + 1.95, zLead: tipZ + 1.45, chord: tipChord * 0.35, thickness: 0.05, cantRad: 1.38 }
      );
    } else {
      // Raked wingtips on E195-E2, B777-300ER & B747-8
      const rakeSpan = isE195 ? 1.55 : 3.4;
      wingStations.push(
        { x: halfSpan + rakeSpan * 0.5, y: wingY + dihedralY + 0.22, zLead: tipZ + rakeSpan * 0.5, chord: tipChord * 0.68, thickness: 0.15 },
        { x: halfSpan + rakeSpan, y: wingY + dihedralY + 0.42, zLead: tipZ + rakeSpan, chord: tipChord * 0.32, thickness: 0.09 }
      );
    }
  } else {
    wingStations.push(
      { x: 0, y: wingY, zLead: wingRootZ - rootChord * 0.42, chord: rootChord, thickness: rootChord * (isGripen ? 0.06 : 0.13) },
      {
        x: halfSpan,
        y: wingY + dihedralY,
        zLead: wingRootZ - rootChord * 0.42 + sweepZ,
        chord: tipChord,
        thickness: tipChord * (isGripen ? 0.06 : 0.11),
      }
    );
    if (isPhenom || isG650 || isKc390) {
      const tipZ = wingRootZ - rootChord * 0.42 + sweepZ;
      wingStations.push(
        { x: halfSpan + 0.28, y: wingY + dihedralY + 0.48, zLead: tipZ + 0.35, chord: tipChord * 0.72, thickness: 0.08, cantRad: 0.85 },
        { x: halfSpan + 0.42, y: wingY + dihedralY + 1.15, zLead: tipZ + 0.78, chord: tipChord * 0.40, thickness: 0.05, cantRad: 1.32 }
      );
    }
  }

  for (const side of [-1, 1] as const) {
    const wGeo = track(createLoftedAirfoilGeometry(wingStations, isGripen ? 0.008 : 0.036, side));
    const wMesh = new THREE.Mesh(wGeo, wingMat);
    wMesh.castShadow = true;
    wMesh.receiveShadow = true;
    exteriorGroup.add(wMesh);

    // Metallic anti-ice leading-edge slat strip along main wing on jets & turboprops
    if (!isC172 && !isGripen) {
      const leStartX = side * fuseRadius * 0.85;
      const leEndX = side * halfSpan * 0.94;
      const leStartY = wingY + dihedralY * 0.08 + rootChord * 0.012;
      const leEndY = wingY + dihedralY * 0.94 + tipChord * 0.012;
      const leStartZ = wingRootZ - rootChord * 0.41 + sweepZ * 0.08;
      const leEndZ = wingRootZ - rootChord * 0.41 + sweepZ * 0.94;
      const leVec = new THREE.Vector3(leEndX - leStartX, leEndY - leStartY, leEndZ - leStartZ);
      const leLen = leVec.length();
      const leMid = new THREE.Vector3(
        (leStartX + leEndX) * 0.5,
        (leStartY + leEndY) * 0.5,
        (leStartZ + leEndZ) * 0.5
      );
      const slatRad = Math.max(0.032, rootChord * 0.012);
      const slatMesh = new THREE.Mesh(
        track(new THREE.CylinderGeometry(slatRad * 0.72, slatRad, leLen, 8)),
        chromeMat
      );
      slatMesh.position.copy(leMid);
      slatMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), leVec.normalize());
      exteriorGroup.add(slatMesh);
    }

    if (isC172) {
      const strut = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.03, 2.55, 8)), whitePaintMat);
      strut.position.set(side * 1.92, wingY - 0.64, wingRootZ + 0.08);
      strut.rotation.z = -side * 0.94;
      exteriorGroup.add(strut);
    }

    if (isGripen) {
      // Forward swept close-coupled Canard foreplanes
      const canardStations: WingStation[] = [
        { x: 0.45, y: bodyY + 0.24, zLead: -2.95, chord: 1.45, thickness: 0.08 },
        { x: 2.15, y: bodyY + 0.46, zLead: -2.05, chord: 0.48, thickness: 0.04 },
      ];
      const canardMesh = new THREE.Mesh(track(createLoftedAirfoilGeometry(canardStations, 0, side)), wingMat);
      canardMesh.castShadow = true;
      exteriorGroup.add(canardMesh);
    }
  }

  // Swept Flush Control Surfaces
  const createSweptSurface = (
    xStart: number,
    xEnd: number,
    zTrailStart: number,
    zTrailEnd: number,
    yStart: number,
    yEnd: number,
    chordDepth: number,
    thickness: number,
    mat: THREE.Material,
    mirrorSign: 1 | -1
  ) => {
    const midX = mirrorSign * ((xStart + xEnd) * 0.5);
    const midY = (yStart + yEnd) * 0.5;
    const midZ = (zTrailStart + zTrailEnd) * 0.5 - chordDepth * 0.55;
    const dx = xEnd - xStart;
    const dz = zTrailEnd - zTrailStart;
    const spanLen = Math.hypot(dx, dz);
    const sweepMag = Math.atan2(dz, dx);
    const dihedralAng = Math.atan2(yEnd - yStart, dx);

    const pivot = new THREE.Group();
    pivot.rotation.order = 'YZX';
    pivot.position.set(midX, midY, midZ);
    pivot.rotation.y = mirrorSign === 1 ? -sweepMag : sweepMag;
    pivot.rotation.z = mirrorSign === 1 ? dihedralAng : -dihedralAng;

    const mesh = new THREE.Mesh(track(new THREE.BoxGeometry(spanLen, thickness, chordDepth)), mat);
    mesh.position.set(0, 0, chordDepth * 0.42);
    pivot.add(mesh);
    exteriorGroup.add(pivot);
    return pivot;
  };

  const leadRootZ = wingRootZ - rootChord * 0.42;
  const kinkRatio = isKinkedAirliner ? 0.35 : 0.45;
  const trailAt = (r: number) => {
    const chord = isKinkedAirliner
      ? r < 0.35
        ? rootChord * (1 - (r / 0.35) * 0.32)
        : rootChord * 0.68 - ((r - 0.35) / 0.65) * (rootChord * 0.68 - tipChord)
      : rootChord + (tipChord - rootChord) * r;
    return leadRootZ + sweepZ * r + chord;
  };

  const flapsLeft = createSweptSurface(
    halfSpan * 0.14,
    halfSpan * kinkRatio,
    trailAt(0.14) - 0.05,
    trailAt(kinkRatio) - 0.05,
    wingY + dihedralY * 0.14,
    wingY + dihedralY * kinkRatio,
    rootChord * 0.14,
    0.055,
    metalDarkMat,
    -1
  );
  const flapsRight = createSweptSurface(
    halfSpan * 0.14,
    halfSpan * kinkRatio,
    trailAt(0.14) - 0.05,
    trailAt(kinkRatio) - 0.05,
    wingY + dihedralY * 0.14,
    wingY + dihedralY * kinkRatio,
    rootChord * 0.14,
    0.055,
    metalDarkMat,
    1
  );

  const aileronLeft = createSweptSurface(
    halfSpan * 0.66,
    halfSpan * 0.94,
    trailAt(0.66) - 0.04,
    trailAt(0.94) - 0.04,
    wingY + dihedralY * 0.66,
    wingY + dihedralY * 0.94,
    tipChord * 0.28,
    0.045,
    accentMat,
    -1
  );
  const aileronRight = createSweptSurface(
    halfSpan * 0.66,
    halfSpan * 0.94,
    trailAt(0.66) - 0.04,
    trailAt(0.94) - 0.04,
    wingY + dihedralY * 0.66,
    wingY + dihedralY * 0.94,
    tipChord * 0.28,
    0.045,
    accentMat,
    1
  );

  if (spec.hasSpoilers) {
    for (const side of [-1, 1] as const) {
      spoilers.push(
        createSweptSurface(
          halfSpan * 0.2,
          halfSpan * 0.45,
          trailAt(0.2) - rootChord * 0.28,
          trailAt(0.45) - rootChord * 0.24,
          wingY + dihedralY * 0.2 + 0.14,
          wingY + dihedralY * 0.45 + 0.1,
          rootChord * 0.13,
          0.032,
          metalDarkMat,
          side
        )
      );
    }
  }

  // Under-wing Flap-Track Canoe Fairings on airliners
  if (isA320 || isE195 || isB777 || isB747) {
    const canoeRatios = isB747 || isB777 ? [0.22, 0.40, 0.58, 0.76] : [0.24, 0.44, 0.65];
    const canoeRad = isB747 || isB777 ? 0.26 : 0.15;
    const canoeLen = isB747 || isB777 ? 2.85 : 1.55;
    const canoeGeo = track(new THREE.CapsuleGeometry(canoeRad, canoeLen, 5, 8));
    canoeGeo.rotateX(Math.PI / 2);
    for (const side of [-1, 1] as const) {
      for (const r of canoeRatios) {
        const canoe = new THREE.Mesh(canoeGeo, bellyFairingMat);
        canoe.position.set(
          side * halfSpan * r,
          wingY + dihedralY * r - canoeRad * 1.15,
          trailAt(r) - canoeLen * 0.18
        );
        exteriorGroup.add(canoe);
      }
    }
  }

  // 3. Embedded Lofted Vertical Tail Fin + Seamless Dorsal Fillet + Flush Rudder & Horizontal Stabilizers
  const tailZ = fuseLen * 0.38;
  const vTailBaseY = bodyY + fuseRadius * 0.05;
  const vTailH =
    (isC172
      ? 1.52
      : isTucano
      ? 1.85
      : isGripen
      ? 2.85
      : isPhenom
      ? 2.4
      : isAtr
      ? 4.2
      : isG650
      ? 3.8
      : isE195
      ? 5.2
      : isKc390
      ? 6.1
      : isA320
      ? 5.6
      : isB777
      ? 9.8
      : 10.6) +
    fuseRadius * 0.38;
  const vRootC = isC172
    ? 1.42
    : isTucano
    ? 1.65
    : isGripen
    ? 3.6
    : isPhenom
    ? 2.25
    : isAtr
    ? 3.6
    : isG650
    ? 3.5
    : isE195
    ? 4.7
    : isKc390
    ? 5.1
    : isA320
    ? 5.2
    : isB777
    ? 8.8
    : 9.6;
  const vTipC = vRootC * (isGripen ? 0.24 : 0.36);
  const vSweep = vRootC * (isGripen ? 0.92 : 0.78);
  const vRootLeadZ = tailZ - vRootC * 0.48;

  const vFinGeo = track(createVerticalFinGeometry(vRootC * 0.80, vTipC * 0.80, vSweep, vTailH, fuseRadius * 0.17, 0, 0.80));
  const vTail = new THREE.Mesh(vFinGeo, tailFinMat);
  vTail.position.set(0, vTailBaseY, vRootLeadZ);
  vTail.castShadow = true;
  exteriorGroup.add(vTail);

  const dorsalGeo = track(createVerticalFinGeometry(vRootC * 0.94, vRootC * 0.28, vRootC * 0.56, vTailH * 0.25, fuseRadius * 0.13, 0, 0.45));
  const dorsal = new THREE.Mesh(dorsalGeo, whitePaintMat);
  dorsal.position.set(0, vTailBaseY + fuseRadius * 0.02, vRootLeadZ - vRootC * 0.40);
  exteriorGroup.add(dorsal);

  const rudder = new THREE.Group();
  const rRootHingeZ = vRootLeadZ + vRootC * 0.74;
  const rTipHingeZ = vRootLeadZ + vSweep + vTipC * 0.74;
  rudder.position.set(0, vTailBaseY, rRootHingeZ);
  const rudderGeo = track(
    createVerticalFinGeometry(
      vRootC * 0.26,
      vTipC * 0.26,
      rTipHingeZ - rRootHingeZ,
      vTailH * 0.96,
      fuseRadius * 0.08,
      0.78,
      1.0
    )
  );
  const rudderMesh = new THREE.Mesh(rudderGeo, tailFinMat);
  rudder.add(rudderMesh);
  exteriorGroup.add(rudder);

  // Horizontal Stabilizers (Omitted on tailless delta Gripen, T-tail on Phenom/G650/ATR/KC390)
  const elevator = new THREE.Group();
  if (!isGripen) {
    const hStabY = isTTail ? vTailBaseY + vTailH * 0.94 : bodyY + fuseRadius * 0.18;
    const hStabHalf = spec.wingspanM * 0.175;
    const hRootC = vRootC * 0.6;
    const hTipC = hRootC * 0.38;
    const hSweep = hRootC * 0.64;
    const hStabZ = isTTail ? vRootLeadZ + vSweep : tailZ + 0.45;
    const hLeadZ = hStabZ - hRootC * 0.4;

    const hStations: WingStation[] = [
      { x: 0, y: hStabY, zLead: hLeadZ, chord: hRootC, thickness: hRootC * 0.11 },
      {
        x: hStabHalf,
        y: hStabY + (isC172 || isTucano ? 0 : hStabHalf * 0.07),
        zLead: hLeadZ + hSweep,
        chord: hTipC,
        thickness: hTipC * 0.1,
      },
    ];
    for (const side of [-1, 1] as const) {
      const hMesh = new THREE.Mesh(track(createLoftedAirfoilGeometry(hStations, 0, side)), wingMat);
      hMesh.castShadow = true;
      exteriorGroup.add(hMesh);
    }

    if (isTTail) {
      const bullet = new THREE.Mesh(track(new THREE.CapsuleGeometry(fuseRadius * 0.19, vTipC * 0.9, 6, 10)), accentMat);
      bullet.rotation.x = Math.PI / 2;
      bullet.position.set(0, hStabY, hStabZ + hRootC * 0.06);
      exteriorGroup.add(bullet);
    }

    if (isRearEngine) {
      for (const side of [-1, 1]) {
        const strake = new THREE.Mesh(track(new THREE.BoxGeometry(0.04, 0.28, 1.35)), whitePaintMat);
        strake.position.set(side * 0.26, bodyY - fuseRadius * 0.38, tailZ + 0.25);
        strake.rotation.z = side * 0.45;
        exteriorGroup.add(strake);
      }
    }

    const hTrailRoot = hLeadZ + hRootC * 0.92;
    const hTrailTip = hLeadZ + hSweep + hTipC * 0.92;
    const hTipY = isC172 || isTucano ? 0 : hStabHalf * 0.07;
    elevator.position.set(0, hStabY, (hTrailRoot + hTrailTip) * 0.5);
    for (const side of [-1, 1] as const) {
      const elevDx = hStabHalf * 0.78;
      const elevDz = (hTrailTip - hTrailRoot) * 0.78;
      const elevLen = Math.hypot(elevDx, elevDz);
      const elevMesh = new THREE.Mesh(track(new THREE.BoxGeometry(elevLen, 0.045, hTipC * 0.28)), accentMat);
      elevMesh.position.set(side * hStabHalf * 0.5, hTipY * 0.5, (hTrailRoot + hTrailTip) * 0.5 - elevator.position.z + hTipC * 0.08);
      elevMesh.rotation.order = 'YZX';
      elevMesh.rotation.y = -side * Math.atan2(elevDz, elevDx);
      elevMesh.rotation.z = side * Math.atan2(hTipY, hStabHalf);
      elevator.add(elevMesh);
    }
  }
  exteriorGroup.add(elevator);

  // 4. Precision Engine Nacelles, Turboprops & Nose Propellers
  const buildEngineNacelle = (
    x: number,
    y: number,
    z: number,
    radius: number,
    len: number,
    pylonMode: 'underwing' | 'rearfuse' | 'highwing_prop',
    hasChevron = false
  ) => {
    const engGroup = new THREE.Group();
    engGroup.position.set(x, y, z);

    const cowlPts = [
      new THREE.Vector2(radius * 0.78, -len * 0.5),
      new THREE.Vector2(radius * 0.96, -len * 0.34),
      new THREE.Vector2(radius * 1.0, 0),
      new THREE.Vector2(radius * 0.92, len * 0.34),
      new THREE.Vector2(radius * 0.72, len * 0.5),
    ];
    const cowlGeo = track(new THREE.LatheGeometry(cowlPts, 20));
    cowlGeo.rotateX(Math.PI / 2);
    const cowl = new THREE.Mesh(cowlGeo, whitePaintMat);
    cowl.castShadow = true;
    engGroup.add(cowl);

    if (pylonMode === 'highwing_prop') {
      // ATR 72 6-blade turboprop nacelle
      const prop = new THREE.Group();
      prop.position.z = -len * 0.54;
      const spinner = new THREE.Mesh(track(new THREE.ConeGeometry(radius * 0.52, 0.85, 12)), chromeMat);
      spinner.rotation.x = -Math.PI / 2;
      prop.add(spinner);

      for (let b = 0; b < 6; b++) {
        const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 1.85, 0.04)), metalDarkMat);
        blade.position.y = 0.92;
        const holder = new THREE.Group();
        holder.rotation.z = (b / 6) * Math.PI * 2;
        holder.add(blade);
        prop.add(holder);
      }
      const blur = new THREE.Mesh(
        track(new THREE.CircleGeometry(1.9, 18)),
        track(new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }))
      );
      prop.add(blur);
      engGroup.add(prop);
      propellers.push(prop);
    } else {
      const intakeRing = new THREE.Mesh(track(new THREE.TorusGeometry(radius * 0.8, radius * 0.09, 8, 20)), chromeMat);
      intakeRing.position.z = -len * 0.49;
      engGroup.add(intakeRing);

      const intakeThroat = new THREE.Mesh(
        track(new THREE.CylinderGeometry(radius * 0.74, radius * 0.72, len * 0.35, 16, 1, true)),
        tireMat
      );
      intakeThroat.rotation.x = Math.PI / 2;
      intakeThroat.position.z = -len * 0.32;
      engGroup.add(intakeThroat);

      const reverserSeam = new THREE.Mesh(
        track(new THREE.TorusGeometry(radius * 0.99, radius * 0.025, 6, 20)),
        metalDarkMat
      );
      reverserSeam.position.z = len * 0.05;
      engGroup.add(reverserSeam);

      const core = new THREE.Mesh(track(new THREE.CylinderGeometry(radius * 0.48, radius * 0.34, len * 0.96, 14)), metalDarkMat);
      core.rotation.x = Math.PI / 2;
      core.position.z = len * 0.14;
      engGroup.add(core);

      const exhaustCone = new THREE.Mesh(track(new THREE.ConeGeometry(radius * 0.31, len * 0.34, 12)), metalDarkMat);
      exhaustCone.rotation.x = Math.PI / 2;
      exhaustCone.position.z = len * 0.62;
      engGroup.add(exhaustCone);

      if (hasChevron) {
        // Signature Boeing 747-8 / 777 sawtooth chevron acoustic nozzle petals
        const petalGeo = track(new THREE.ConeGeometry(radius * 0.16, len * 0.14, 3));
        petalGeo.rotateX(Math.PI / 2);
        for (let ch = 0; ch < 12; ch++) {
          const ang = (ch / 12) * Math.PI * 2;
          const petal = new THREE.Mesh(petalGeo, whitePaintMat);
          petal.position.set(Math.cos(ang) * radius * 0.69, Math.sin(ang) * radius * 0.69, len * 0.52);
          petal.rotation.z = ang;
          engGroup.add(petal);
        }
      }

      if (pylonMode === 'underwing') {
        const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(radius * 0.22, radius * 1.05, len * 0.95)), wingMat);
        pylon.position.set(0, radius * 0.95, len * 0.3);
        pylon.rotation.x = -0.14;
        engGroup.add(pylon);
      } else {
        const sideSign = x < 0 ? 1 : -1;
        const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(radius * 1.2, radius * 0.24, len * 0.76)), wingMat);
        pylon.position.set(sideSign * radius * 0.85, -radius * 0.1, 0);
        engGroup.add(pylon);
      }

      const spinner = new THREE.Group();
      spinner.position.z = -len * 0.4;
      const cone = new THREE.Mesh(track(new THREE.ConeGeometry(radius * 0.25, radius * 0.52, 10)), metalDarkMat);
      cone.rotation.x = -Math.PI / 2;
      spinner.add(cone);

      const spiral = new THREE.Mesh(track(new THREE.TorusGeometry(radius * 0.12, 0.025, 5, 10)), whitePaintMat);
      spiral.position.z = -len * 0.12;
      spinner.add(spiral);

      for (let b = 0; b < 12; b++) {
        const blade = new THREE.Mesh(track(new THREE.BoxGeometry(radius * 0.72, 0.035, 0.12)), metalDarkMat);
        blade.rotation.z = (b / 12) * Math.PI * 2;
        blade.rotation.y = 0.36;
        blade.position.x = Math.cos((b / 12) * Math.PI * 2) * radius * 0.4;
        blade.position.y = Math.sin((b / 12) * Math.PI * 2) * radius * 0.4;
        spinner.add(blade);
      }
      engGroup.add(spinner);
      fanSpinners.push(spinner);
    }

    exteriorGroup.add(engGroup);
  };

  if (isSingleNoseProp) {
    const propGroup = new THREE.Group();
    propGroup.position.set(0, bodyY - 0.02, -fuseLen * (isTucano ? 0.55 : 0.51));
    const spinner = new THREE.Mesh(track(new THREE.ConeGeometry(0.19, isTucano ? 0.62 : 0.44, 14)), chromeMat);
    spinner.rotation.x = -Math.PI / 2;
    propGroup.add(spinner);

    const bladeCount = isTucano ? 5 : 2;
    const bladeLen = isTucano ? 1.15 : 0.97;
    for (let b = 0; b < bladeCount; b++) {
      const holder = new THREE.Group();
      holder.rotation.z = (b / bladeCount) * Math.PI * 2;
      const blade = new THREE.Mesh(track(new THREE.BoxGeometry(0.11, bladeLen, 0.03)), metalDarkMat);
      blade.position.y = bladeLen * 0.5;
      holder.add(blade);
      propGroup.add(holder);
    }

    const blurDisc = new THREE.Mesh(
      track(new THREE.CircleGeometry(bladeLen, 18)),
      track(new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.15, side: THREE.DoubleSide, depthWrite: false }))
    );
    propGroup.add(blurDisc);
    exteriorGroup.add(propGroup);
    propellers.push(propGroup);
  } else if (isAtr) {
    buildEngineNacelle(-4.2, wingY - 0.38, wingRootZ - 0.85, 0.54, 4.2, 'highwing_prop');
    buildEngineNacelle(4.2, wingY - 0.38, wingRootZ - 0.85, 0.54, 4.2, 'highwing_prop');
  } else if (isPhenom) {
    buildEngineNacelle(-1.42, bodyY + 0.48, tailZ - 1.75, 0.44, 2.45, 'rearfuse');
    buildEngineNacelle(1.42, bodyY + 0.48, tailZ - 1.75, 0.44, 2.45, 'rearfuse');
  } else if (isG650) {
    buildEngineNacelle(-2.05, bodyY + 0.65, tailZ - 3.0, 0.66, 3.85, 'rearfuse');
    buildEngineNacelle(2.05, bodyY + 0.65, tailZ - 3.0, 0.66, 3.85, 'rearfuse');
  } else if (isE195) {
    buildEngineNacelle(-5.4, wingY - 0.88, wingRootZ - 0.65, 1.08, 3.85, 'underwing');
    buildEngineNacelle(5.4, wingY - 0.88, wingRootZ - 0.65, 1.08, 3.85, 'underwing');
  } else if (isKc390) {
    buildEngineNacelle(-5.8, wingY - 1.12, wingRootZ - 0.6, 1.15, 4.35, 'underwing');
    buildEngineNacelle(5.8, wingY - 1.12, wingRootZ - 0.6, 1.15, 4.35, 'underwing');
  } else if (isA320) {
    buildEngineNacelle(-5.9, wingY - 0.92, wingRootZ - 0.85, 1.18, 4.1, 'underwing');
    buildEngineNacelle(5.9, wingY - 0.92, wingRootZ - 0.85, 1.18, 4.1, 'underwing');
  } else if (isB777) {
    buildEngineNacelle(-10.8, wingY - 1.65, wingRootZ - 1.4, 1.82, 5.9, 'underwing', true);
    buildEngineNacelle(10.8, wingY - 1.65, wingRootZ - 1.4, 1.82, 5.9, 'underwing', true);
  } else if (isB747) {
    buildEngineNacelle(-11.4, wingY - 1.42, wingRootZ - 1.35, 1.52, 5.2, 'underwing', true);
    buildEngineNacelle(11.4, wingY - 1.42, wingRootZ - 1.35, 1.52, 5.2, 'underwing', true);
    buildEngineNacelle(-20.8, wingY - 0.92, wingRootZ + 5.2, 1.42, 4.9, 'underwing', true);
    buildEngineNacelle(20.8, wingY - 0.92, wingRootZ + 5.2, 1.42, 4.9, 'underwing', true);
  }

  // 5. Scale-Accurate Landing Gear
  const wheelR = isC172 || isTucano
    ? 0.24
    : isGripen
    ? 0.28
    : isPhenom
    ? 0.34
    : isAtr || isG650
    ? 0.44
    : isE195 || isA320 || isKc390
    ? 0.54
    : 0.72;

  const buildGearLeg = (x: number, z: number, isNose: boolean) => {
    const g = new THREE.Group();
    const attachY = bodyY - fuseRadius * 0.55;
    g.position.set(x, attachY, z);
    const strutLen = attachY - wheelR;

    const strut = new THREE.Mesh(track(new THREE.CylinderGeometry(wheelR * 0.16, wheelR * 0.14, strutLen, 8)), chromeMat);
    strut.position.y = -strutLen / 2;
    g.add(strut);

    // Realistic Oleo Torque Scissor Link + Gear Bay Door
    const torqueLink = new THREE.Mesh(track(new THREE.BoxGeometry(wheelR * 0.12, strutLen * 0.24, wheelR * 0.36)), metalDarkMat);
    torqueLink.position.set(0, -strutLen * 0.68, wheelR * 0.22);
    torqueLink.rotation.x = 0.45;
    g.add(torqueLink);

    if (!isC172) {
      const gearDoor = new THREE.Mesh(
        track(new THREE.BoxGeometry(0.06, strutLen * 0.58, wheelR * 1.6)),
        whitePaintMat
      );
      gearDoor.position.set(x >= 0 ? wheelR * 0.65 : -wheelR * 0.65, -strutLen * 0.30, 0);
      gearDoor.rotation.z = x >= 0 ? -0.14 : 0.14;
      g.add(gearDoor);
    }

    const tireCount = isB777 && !isNose ? 3 : isB747 && !isNose ? 2 : 1;
    if (tireCount > 1) {
      const bogieBeam = new THREE.Mesh(
        track(new THREE.BoxGeometry(wheelR * 0.26, wheelR * 0.24, tireCount * wheelR * 2.1)),
        metalDarkMat
      );
      bogieBeam.position.set(0, -strutLen, 0);
      g.add(bogieBeam);
    }

    for (let t = 0; t < tireCount; t++) {
      const offsetZ =
        tireCount === 3
          ? (t - 1) * wheelR * 2.15
          : tireCount === 2
          ? t === 0
            ? -wheelR * 1.15
            : wheelR * 1.15
          : 0;
      for (const side of [-1, 1]) {
        if ((isC172 || isTucano || isGripen) && side === 1) continue;
        const wx = isC172 || isTucano || isGripen ? 0 : side * wheelR * 0.45;
        const wheel = new THREE.Mesh(track(new THREE.CylinderGeometry(wheelR, wheelR, wheelR * 0.52, 12)), tireMat);
        wheel.rotation.z = Math.PI / 2;
        wheel.position.set(wx, -strutLen, offsetZ);
        g.add(wheel);

        const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(wheelR * 0.5, wheelR * 0.5, wheelR * 0.56, 8)), chromeMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.set(wx, -strutLen, offsetZ);
        g.add(hub);
      }
    }

    if (isC172) {
      const pant = new THREE.Mesh(track(new THREE.CapsuleGeometry(wheelR * 0.85, wheelR * 1.5, 4, 8)), whitePaintMat);
      pant.rotation.x = Math.PI / 2;
      pant.position.set(0, -strutLen, 0);
      g.add(pant);
    }

    exteriorGroup.add(g);
    gearGroups.push(g);
  };

  buildGearLeg(0, -fuseLen * 0.35, true);
  const mainTrackX = isC172
    ? 1.25
    : isTucano || isGripen
    ? 1.45
    : isPhenom
    ? 1.85
    : isAtr || isG650
    ? 2.45
    : isE195 || isKc390
    ? 3.35
    : isA320
    ? 3.85
    : isB777
    ? 5.4
    : 5.8;
  buildGearLeg(-mainTrackX, 0.8, false);
  buildGearLeg(mainTrackX, 0.8, false);
  if (isB747) {
    buildGearLeg(-2.3, 3.2, false);
    buildGearLeg(2.3, 3.2, false);
  }

  // 6. External Aviation Navigation Lights
  const navLeftMat = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const navRightMat = track(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const strobeMat = track(new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
  const beaconMat = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));

  const tipLeadZ = leadRootZ + sweepZ;
  const navL = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 6, 6)), navLeftMat);
  navL.position.set(-halfSpan, wingY + dihedralY, tipLeadZ + tipChord * 0.15);
  const navR = new THREE.Mesh(track(new THREE.SphereGeometry(0.18, 6, 6)), navRightMat);
  navR.position.set(halfSpan, wingY + dihedralY, tipLeadZ + tipChord * 0.15);
  exteriorGroup.add(navL, navR);

  const strobeL = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 6, 6)), strobeMat);
  strobeL.position.set(-halfSpan, wingY + dihedralY, tipLeadZ + tipChord * 0.75);
  const strobeR = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 6, 6)), strobeMat);
  strobeR.position.set(halfSpan, wingY + dihedralY, tipLeadZ + tipChord * 0.75);
  exteriorGroup.add(strobeL, strobeR);

  const beaconMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.22, 6, 6)), beaconMat);
  beaconMesh.position.set(0, bodyY + fuseRadius + 0.18, -1.0);
  exteriorGroup.add(beaconMesh);

  const landingBulbMat = track(new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  const bulbL = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 6, 6)), landingBulbMat);
  bulbL.position.set(-mainTrackX * 0.42, wingY - 0.12, leadRootZ);
  const bulbR = new THREE.Mesh(track(new THREE.SphereGeometry(0.2, 6, 6)), landingBulbMat);
  bulbR.position.set(mainTrackX * 0.42, wingY - 0.12, leadRootZ);
  exteriorGroup.add(bulbL, bulbR);

  const landingSpotLight = new THREE.SpotLight(0xfffbeb, 60, 420, Math.PI / 7, 0.55, 1.3);
  landingSpotLight.position.set(0, bodyY - fuseRadius * 0.3, -fuseLen * 0.45);
  landingSpotLight.target.position.set(0, bodyY - 4, -fuseLen * 0.45 - 60);
  exteriorGroup.add(landingSpotLight);
  exteriorGroup.add(landingSpotLight.target);

  // Wingtip Fuel Jettison Plumes
  const dumpTrailMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const dumpGeo = track(new THREE.ConeGeometry(0.65, 18, 8, 1, true));
  dumpGeo.rotateX(Math.PI / 2);
  dumpGeo.translate(0, 0, 9.2);
  const dumpL = new THREE.Mesh(dumpGeo, dumpTrailMat);
  dumpL.position.set(-halfSpan * 0.88, wingY + dihedralY * 0.88, tipLeadZ + tipChord * 0.5);
  dumpL.visible = false;
  const dumpR = new THREE.Mesh(dumpGeo, dumpTrailMat);
  dumpR.position.set(halfSpan * 0.88, wingY + dihedralY * 0.88, tipLeadZ + tipChord * 0.5);
  dumpR.visible = false;
  exteriorGroup.add(dumpL, dumpR);

  // Pre-Allocated 3D Crash Explosion Rig
  const explosionGroup = new THREE.Group();
  explosionGroup.position.set(0, bodyY, 0);
  explosionGroup.visible = false;

  const expScale = Math.max(1.2, spec.wingspanM * 0.16);
  const explosionCore = new THREE.Mesh(
    track(new THREE.SphereGeometry(expScale * 0.75, 14, 12)),
    track(new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 }))
  );
  const explosionOuter = new THREE.Mesh(
    track(new THREE.SphereGeometry(expScale * 1.18, 14, 12)),
    track(new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.78 }))
  );
  const explosionWave = new THREE.Mesh(
    track(new THREE.TorusGeometry(expScale * 1.2, expScale * 0.18, 8, 24)),
    track(new THREE.MeshBasicMaterial({ color: 0xfdba74, transparent: true, opacity: 0.75 }))
  );
  explosionWave.rotation.x = Math.PI / 2;
  explosionGroup.add(explosionCore, explosionOuter, explosionWave);

  const explosionSmoke: THREE.Mesh[] = [];
  const explosionDebrisDirs: THREE.Vector3[] = [];
  const smokeGeo = track(new THREE.DodecahedronGeometry(expScale * 0.42, 0));
  for (let i = 0; i < 18; i++) {
    const isFlame = i < 7;
    const sMesh = new THREE.Mesh(
      smokeGeo,
      track(
        new THREE.MeshBasicMaterial({
          color: isFlame ? 0xfb923c : 0x1f2937,
          transparent: true,
          opacity: isFlame ? 0.88 : 0.78,
        })
      )
    );
    const ang = (i / 18) * Math.PI * 2 + (i % 3) * 0.35;
    const horiz = 0.55 + (i % 4) * 0.35;
    const up = 0.45 + (i % 5) * 0.28;
    explosionDebrisDirs.push(new THREE.Vector3(Math.cos(ang) * horiz, up, Math.sin(ang) * horiz));
    explosionGroup.add(sMesh);
    explosionSmoke.push(sMesh);
  }
  root.add(explosionGroup);

  // 7. Authentic Captain-View 3D Cockpit Flight Deck (Unobstructed Runway Sightline + Slim Dividers + Low Nose Tip)
  const [cx, cy, cz] = spec.cockpitOffset;
  cockpitGroup.position.set(cx, bodyY + cy, cz);

  const cockpitShellMat = track(new THREE.MeshLambertMaterial({ color: 0x1e2530 }));
  const glareMat = track(new THREE.MeshLambertMaterial({ color: 0x11161f }));
  const frameSteelMat = track(new THREE.MeshLambertMaterial({ color: 0x2d3748 }));
  const bezelMat = track(new THREE.MeshLambertMaterial({ color: 0x2a3342 }));
  const yokeMat = track(new THREE.MeshLambertMaterial({ color: 0x0b0f16 }));
  const glassTintMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      transparent: true,
      opacity: 0.045,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const cockpitCanvasPack = createCockpitInstrumentCanvas();
  track(cockpitCanvasPack.texture);

  // Main Instrument Panel & Low Glareshield Coaming (below Captain eye y = +0.24!)
  const mainPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.78, 0.42, 0.44)), cockpitShellMat);
  mainPanel.position.set(0, -0.41, -0.60);
  cockpitGroup.add(mainPanel);

  const glareShield = new THREE.Mesh(track(new THREE.BoxGeometry(1.88, 0.05, 0.52)), glareMat);
  glareShield.position.set(0, -0.18, -0.56);
  cockpitGroup.add(glareShield);

  const screenMat = track(new THREE.MeshBasicMaterial({ map: cockpitCanvasPack.texture }));
  const screenMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(1.62, 0.34)), screenMat);
  screenMesh.position.set(0, -0.39, -0.37);
  cockpitGroup.add(screenMesh);

  const floor = new THREE.Mesh(track(new THREE.BoxGeometry(1.96, 0.08, 1.4)), glareMat);
  floor.position.set(0, -0.78, -0.15);
  cockpitGroup.add(floor);

  const leftConsole = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.35, 0.9)), cockpitShellMat);
  leftConsole.position.set(-0.88, -0.5, -0.25);
  cockpitGroup.add(leftConsole);

  const rightConsole = new THREE.Mesh(track(new THREE.BoxGeometry(0.26, 0.35, 0.9)), cockpitShellMat);
  rightConsole.position.set(0.88, -0.5, -0.25);
  cockpitGroup.add(rightConsole);

  // Sleek Slim Center Windshield Divider ("Divisa") shifted cleanly right of Captain sightline!
  const centerPost = new THREE.Mesh(track(new THREE.BoxGeometry(0.015, 0.72, 0.026)), frameSteelMat);
  centerPost.position.set(0.11, 0.18, -0.54);
  centerPost.rotation.x = 0.56;
  cockpitGroup.add(centerPost);

  // Standby Compass tucked high under eyebrow header (never blocking runway!)
  const compassHousing = new THREE.Mesh(track(new THREE.BoxGeometry(0.042, 0.030, 0.038)), glareMat);
  compassHousing.position.set(0.11, 0.41, -0.44);
  cockpitGroup.add(compassHousing);

  // Slim Left & Right Windshield Corner Pillars ("Divisas das Janelas") pushed wider for expansive glass view
  for (const [px, pw, pz, rz, ry] of [
    [-0.55, 0.018, -0.48, -0.06, 0.24],
    [0.60, 0.018, -0.48, 0.06, -0.24],
    [-0.84, 0.030, -0.28, -0.14, 0.62],
    [0.84, 0.030, -0.28, 0.14, -0.62],
    [-0.96, 0.034, -0.04, -0.12, 1.05],
    [0.96, 0.034, -0.04, 0.12, -1.05],
  ] as [number, number, number, number, number][]) {
    const pillar = new THREE.Mesh(track(new THREE.BoxGeometry(pw, 0.74, 0.028)), frameSteelMat);
    pillar.position.set(px, 0.18, pz);
    pillar.rotation.order = 'YXZ';
    pillar.rotation.y = ry;
    pillar.rotation.x = 0.54;
    pillar.rotation.z = rz;
    cockpitGroup.add(pillar);
  }

  // Windshield Upper Eyebrow Header & Overhead Panel (raised high for wide landscape visibility!)
  const eyebrowBar = new THREE.Mesh(track(new THREE.BoxGeometry(1.88, 0.038, 0.10)), frameSteelMat);
  eyebrowBar.position.set(0, 0.48, -0.32);
  cockpitGroup.add(eyebrowBar);

  const overheadPanel = new THREE.Mesh(track(new THREE.BoxGeometry(1.56, 0.07, 0.50)), cockpitShellMat);
  overheadPanel.position.set(0, 0.58, -0.08);
  overheadPanel.rotation.x = 0.22;
  cockpitGroup.add(overheadPanel);

  // Tinted Glass Panes + Low Windshield Wipers along Bottom Sill
  const glassLeft = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 0.58)), glassTintMat);
  glassLeft.position.set(-0.20, 0.14, -0.54);
  glassLeft.rotation.x = 0.52;
  glassLeft.rotation.y = 0.08;
  cockpitGroup.add(glassLeft);

  const glassRight = new THREE.Mesh(track(new THREE.PlaneGeometry(0.56, 0.58)), glassTintMat);
  glassRight.position.set(0.30, 0.14, -0.54);
  glassRight.rotation.x = 0.52;
  glassRight.rotation.y = -0.08;
  cockpitGroup.add(glassRight);

  for (const wx of [-0.22, 0.30]) {
    const wiper = new THREE.Mesh(track(new THREE.BoxGeometry(0.20, 0.008, 0.010)), glareMat);
    wiper.position.set(wx, -0.145, -0.58);
    wiper.rotation.z = wx < 0 ? 0.06 : -0.06;
    cockpitGroup.add(wiper);
  }

  // Low Sloping Forward Aircraft Nose Hood (Only nose tip peeks slightly below glareshield — runway wide open!)
  const noseHoodLen = isC172 ? 1.45 : isPhenom || isGripen || isTucano ? 1.75 : 2.15;
  const noseHoodGeo = track(new THREE.ConeGeometry(0.46, noseHoodLen, 20, 1, false, 0, Math.PI * 2));
  noseHoodGeo.rotateX(-Math.PI / 2);
  noseHoodGeo.scale(1.15, 0.34, 1.0);
  const noseHoodMesh = new THREE.Mesh(noseHoodGeo, whitePaintMat);
  noseHoodMesh.position.set(0, -0.56, -0.82 - noseHoodLen * 0.44);
  noseHoodMesh.rotation.x = -0.30;
  cockpitGroup.add(noseHoodMesh);

  const antiGlareStrip = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.025, noseHoodLen * 0.56)), glareMat);
  antiGlareStrip.position.set(0, -0.41, -0.86 - noseHoodLen * 0.25);
  antiGlareStrip.rotation.x = -0.30;
  cockpitGroup.add(antiGlareStrip);

  if (isSingleNoseProp) {
    const cockpitProp = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.68, 20)),
      track(new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }))
    );
    cockpitProp.position.set(0, -0.56, -0.82 - noseHoodLen * 0.92);
    cockpitGroup.add(cockpitProp);
    propellers.push(cockpitProp);
  }

  const yokePivot = new THREE.Group();
  yokePivot.position.set(-0.26, -0.42, -0.34);
  const yokeColumn = new THREE.Mesh(track(new THREE.CylinderGeometry(0.03, 0.035, 0.28, 8)), chromeMat);
  yokeColumn.rotation.x = Math.PI / 2;
  yokeColumn.position.z = 0.08;
  yokePivot.add(yokeColumn);

  const yokeHub = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.09, 0.045)), yokeMat);
  yokeHub.position.z = 0.21;
  yokePivot.add(yokeHub);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.035, 0.035)), yokeMat);
    arm.position.set(side * 0.095, -0.02, 0.21);
    yokePivot.add(arm);
    const grip = new THREE.Mesh(track(new THREE.CylinderGeometry(0.022, 0.024, 0.15, 8)), yokeMat);
    grip.position.set(side * 0.16, 0.045, 0.21);
    yokePivot.add(grip);
  }
  cockpitGroup.add(yokePivot);

  const pedestal = new THREE.Mesh(track(new THREE.BoxGeometry(0.46, 0.34, 0.72)), cockpitShellMat);
  pedestal.position.set(0, -0.52, -0.22);
  cockpitGroup.add(pedestal);

  const quadrantBox = new THREE.Mesh(track(new THREE.BoxGeometry(0.28, 0.1, 0.32)), bezelMat);
  quadrantBox.position.set(0, -0.33, -0.26);
  cockpitGroup.add(quadrantBox);

  const throttleLevers: THREE.Object3D[] = [];
  const leverCount = Math.min(4, spec.engines);
  for (let i = 0; i < leverCount; i++) {
    const leverPivot = new THREE.Group();
    const spread = leverCount === 1 ? 0 : (i - (leverCount - 1) / 2) * 0.048;
    leverPivot.position.set(spread, -0.29, -0.26);
    const shaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.009, 0.01, 0.15, 6)), chromeMat);
    shaft.position.y = 0.075;
    leverPivot.add(shaft);
    const knob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.045, 8)), yokeMat);
    knob.rotation.z = Math.PI / 2;
    knob.position.y = 0.15;
    leverPivot.add(knob);
    cockpitGroup.add(leverPivot);
    throttleLevers.push(leverPivot);
  }

  const flapLever = new THREE.Group();
  flapLever.position.set(0.18, -0.29, -0.24);
  const flapShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.007, 0.007, 0.12, 6)), chromeMat);
  flapShaft.position.y = 0.06;
  flapLever.add(flapShaft);
  const flapKnob = new THREE.Mesh(track(new THREE.BoxGeometry(0.025, 0.02, 0.035)), track(new THREE.MeshLambertMaterial({ color: 0xeab308 })));
  flapKnob.position.y = 0.12;
  flapLever.add(flapKnob);
  cockpitGroup.add(flapLever);

  const gearLever = new THREE.Group();
  gearLever.position.set(0.36, -0.22, -0.36);
  const gearShaft = new THREE.Mesh(track(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6)), chromeMat);
  gearShaft.rotation.x = Math.PI / 2;
  gearShaft.position.z = 0.055;
  gearLever.add(gearShaft);
  const gearWheelKnob = new THREE.Mesh(track(new THREE.CylinderGeometry(0.026, 0.026, 0.016, 10)), track(new THREE.MeshLambertMaterial({ color: 0xf8fafc })));
  gearWheelKnob.rotation.z = Math.PI / 2;
  gearWheelKnob.position.z = 0.11;
  gearLever.add(gearWheelKnob);
  cockpitGroup.add(gearLever);

  // Interactive 3D Switches tucked cleanly onto the MCP panel lip BELOW glareshield top (never blocking runway!)
  const interactiveSwitches: Interactive3DSwitch[] = [];
  const switchSpecs = [
    { id: 'battery', label: 'BAT MASTER', x: -0.58, y: -0.195, z: -0.34, color: 0x38bdf8 },
    { id: 'avionics', label: 'AVIÔNICOS', x: -0.46, y: -0.195, z: -0.34, color: 0x38bdf8 },
    { id: 'engineIgn', label: 'IGNIÇÃO MOTORES', x: -0.34, y: -0.195, z: -0.34, color: 0xf59e0b },
    { id: 'apMaster', label: 'PILOTO AUTOMÁTICO', x: 0.0, y: -0.195, z: -0.34, color: 0xa855f7 },
    { id: 'gearDown', label: 'TREM DE POUSO', x: 0.36, y: -0.20, z: -0.34, color: 0x22c55e },
    { id: 'flapsCycle', label: 'ALAVANCA FLAPS', x: 0.18, y: -0.28, z: -0.18, color: 0xeab308 },
    { id: 'parkingBrake', label: 'FREIO ESTAC.', x: -0.12, y: -0.31, z: -0.12, color: 0xef4444 },
    { id: 'landingLights', label: 'FARÓIS POUSO', x: 0.50, y: -0.195, z: -0.34, color: 0xfef08a },
  ];

  for (const sw of switchSpecs) {
    const swMat = track(
      new THREE.MeshBasicMaterial({
        color: sw.color,
      })
    );
    const swMesh = new THREE.Mesh(track(new THREE.BoxGeometry(0.032, 0.018, 0.028)), swMat);
    swMesh.position.set(sw.x, sw.y, sw.z);
    swMesh.layers.enable(1);
    swMesh.userData.actionId = sw.id;
    swMesh.userData.label = sw.label;
    cockpitGroup.add(swMesh);
    interactiveSwitches.push({ mesh: swMesh, actionId: sw.id, label: sw.label });
  }

  const dispose = () => {
    for (const d of disposables) {
      d.dispose();
    }
  };

  return {
    root,
    exteriorGroup,
    fuseMesh,
    exteriorWindshieldGroup,
    cockpitGroup,
    propellers,
    fanSpinners,
    aileronLeft,
    aileronRight,
    elevator,
    rudder,
    flapsLeft,
    flapsRight,
    spoilers,
    gearGroups,
    yokePivot,
    throttleLevers,
    flapLever,
    gearLever,
    navLightsMeshes: [navL, navR],
    beaconLightMesh: beaconMesh,
    strobeLightMeshes: [strobeL, strobeR],
    landingSpotLight,
    landingLightBulbs: [bulbL, bulbR],
    fuelDumpTrails: [dumpL, dumpR],
    explosionGroup,
    explosionCore,
    explosionOuter,
    explosionWave,
    explosionSmoke,
    explosionDebrisDirs,
    cockpitCanvas: cockpitCanvasPack.canvas,
    cockpitCtx: cockpitCanvasPack.ctx,
    cockpitTexture: cockpitCanvasPack.texture,
    interactiveSwitches,
    dispose,
  };
}
