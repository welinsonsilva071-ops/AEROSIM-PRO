import * as THREE from 'three';
import { AIRPORT_INFO, REGIONAL_AIRPORTS, terrainHeightAt } from '../data/airport';
import type { WeatherState } from '../types/sim';
import type { BrazilStateAirport } from '../data/brazilStates';
import { getActiveBrazilianState } from '../data/airport';
import {
  createCitySurfaceMaps,
  createCloudAlphaTexture,
  createGrassTerrainTexture,
  createHouseFacadeTexture,
  createLeafCanopyTexture,
  createRoofTileTexture,
  createRunwaySurfaceMaps,
  createRunwayTexture,
  createTreeBarkTexture,
  createWaterNormalTexture,
} from './proceduralTextures';
import skyPanoramaUrl from '../assets/images/sky_clouds_panorama_1796312252369.jpg';
import cumulusCloudUrl from '../assets/images/cumulus_cloud_sprite_1796312253153.jpg';
import satMetroGroundUrl from '../assets/images/sat_brazil_metro_ground_1796426668160.jpg';
import satTropicalTerrainUrl from '../assets/images/sat_tropical_terrain_1796426668585.jpg';
import satRockCliffUrl from '../assets/images/sat_rock_cliff_1796426669134.jpg';
import satValleyTerrainUrl from '../assets/images/aerial_valley_terrain_1796312252578.jpg';
import satAmazonUrl from '../assets/images/sat_amazon_river_biome_1796427741763.jpg';
import satCerradoUrl from '../assets/images/sat_cerrado_savanna_biome_1796427742891.jpg';
import satCoastalShoreUrl from '../assets/images/sat_coastal_bay_shore_1796427742120.jpg';
import satSuburbUrl from '../assets/images/sat_suburb_terracotta_1796427743716.jpg';
import satHighlandsUrl from '../assets/images/sat_highlands_valley_1796427743485.jpg';
import satTerrainReliefBumpUrl from '../assets/images/sat_terrain_relief_bump_1796427800000.jpg';
import satUrbanReliefBumpUrl from '../assets/images/sat_urban_relief_bump_1796427800001.jpg';
import satBiomeCanopyBumpUrl from '../assets/images/sat_biome_canopy_bump_1796427800002.jpg';

export interface BoardingPersonRig {
  group: THREE.Group;
  leftLeg: THREE.Object3D;
  rightLeg: THREE.Object3D;
  leftArm: THREE.Object3D;
  rightArm: THREE.Object3D;
  phase: number;
  speed: number;
}

export interface WorldRig {
  group: THREE.Group;
  skyDome: THREE.Mesh;
  skyShaderMat: THREE.ShaderMaterial;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  sunDisc: THREE.Mesh;
  runwayMat: THREE.MeshStandardMaterial;
  cityBuildingMat: THREE.MeshStandardMaterial;
  waterNormalTex: THREE.DataTexture;
  streetLampMat: THREE.MeshBasicMaterial;
  rooftopBeaconMat: THREE.MeshBasicMaterial;
  towerRadar: THREE.Object3D;
  windsockPivot: THREE.Object3D;
  windsockCone: THREE.Mesh;
  papi18Mats: THREE.MeshBasicMaterial[];
  papi36Mats: THREE.MeshBasicMaterial[];
  alsfStrobes: THREE.Mesh[];
  cloudSprites: THREE.InstancedMesh;
  cloudMat: THREE.MeshBasicMaterial;
  cloudOffsets: { x: number; y: number; z: number; sx: number; sy: number }[];
  lastCloudCamQuat: THREE.Quaternion;
  lastCloudBaseOffset: number;
  lastSunUpdatePos: THREE.Vector3;
  precipPoints: THREE.Points;
  precipMat: THREE.PointsMaterial;
  precipGeo: THREE.BufferGeometry;
  lightningLight: THREE.PointLight;
  boardingGroup: THREE.Group;
  boardingPeople: BoardingPersonRig[];
  birdBodyInst: THREE.InstancedMesh;
  birdWingLInst: THREE.InstancedMesh;
  birdWingRInst: THREE.InstancedMesh;
  birdPaths: {
    cx: number;
    cy: number;
    cz: number;
    radius: number;
    speed: number;
    phase: number;
    wingScale: number;
    flapFreq: number;
    isVulture: boolean;
  }[];
  isSoftwareGl: boolean;
  isMobileViewport: boolean;
  dispose: () => void;
}

const PRECIP_COUNT = 600;
const CLOUD_COUNT = 72;
const _tmpColor = new THREE.Color();
const _skyDayTop = new THREE.Color(0x0b4da2);
const _skyDayHorizon = new THREE.Color(0xc2e2fe);
const _skyDuskTop = new THREE.Color(0x1e254d);
const _skyDuskHorizon = new THREE.Color(0xf97316);
const _skyNightTop = new THREE.Color(0x030712);
const _skyNightHorizon = new THREE.Color(0x131d36);
const _skyStormTint = new THREE.Color(0x3f4c5e);

const _fogDay = new THREE.Color(0xb2d6f5);
const _fogDusk = new THREE.Color(0xd98a63);
const _fogNight = new THREE.Color(0x0b1220);
const _fogStorm = new THREE.Color(0x3b4758);
const _sunDir = new THREE.Vector3();
const _dummy = new THREE.Object3D();
const _wingDummy = new THREE.Object3D();

function createCrossedLeafCrownGeometry(width: number, height: number, yBase: number): THREE.BufferGeometry {
  const planes: { ry: number; rx: number; yOff: number; sx: number; sy: number }[] = [
    { ry: 0, rx: 0, yOff: yBase + height * 0.5, sx: width, sy: height },
    { ry: Math.PI / 3, rx: 0.08, yOff: yBase + height * 0.52, sx: width, sy: height },
    { ry: (Math.PI * 2) / 3, rx: -0.08, yOff: yBase + height * 0.48, sx: width, sy: height },
    { ry: 0.4, rx: Math.PI / 2 - 0.12, yOff: yBase + height * 0.62, sx: width * 0.88, sy: width * 0.88 },
  ];

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();

  for (let p = 0; p < planes.length; p++) {
    const pl = planes[p];
    e.set(pl.rx, pl.ry, 0);
    q.setFromEuler(e);

    const hw = pl.sx * 0.5;
    const hh = pl.sy * 0.5;
    const corners: [number, number, number, number, number][] = [
      [-hw, -hh, 0, 0, 0],
      [hw, -hh, 0, 1, 0],
      [hw, hh, 0, 1, 1],
      [-hw, hh, 0, 0, 1],
    ];

    const baseIdx = positions.length / 3;
    n.set(0, 0.35, 1).normalize().applyQuaternion(q);
    for (const [cx, cy, cz, u, vCoord] of corners) {
      v.set(cx, cy, cz).applyQuaternion(q);
      positions.push(v.x, v.y + pl.yOff, v.z);
      normals.push(n.x, n.y, n.z);
      uvs.push(u, vCoord);
    }
    indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function createAvianWingGeometry(side: -1 | 1): THREE.BufferGeometry {
  // Sculpted tapered airfoil wing with swept outer primaries & slight arched camber
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.22);
  shape.quadraticCurveTo(side * 0.45, 0.28, side * 1.05, 0.06);
  shape.lineTo(side * 1.18, -0.18);
  shape.quadraticCurveTo(side * 0.52, -0.14, 0, -0.16);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: false,
    curveSegments: 6,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0.015, 0);
  return geo;
}

function createAvianBodyGeometry(): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.58), // Beak tip
    new THREE.Vector2(0.055, -0.44), // Head
    new THREE.Vector2(0.048, -0.34), // Neck
    new THREE.Vector2(0.14, -0.12), // Breast
    new THREE.Vector2(0.13, 0.14), // Body
    new THREE.Vector2(0.065, 0.36), // Tail root
    new THREE.Vector2(0.18, 0.56), // Fanned tail feathers
    new THREE.Vector2(0.01, 0.58),
  ];
  const geo = new THREE.LatheGeometry(pts, 10);
  geo.rotateX(Math.PI / 2);
  geo.scale(1.0, 0.72, 1.0);
  return geo;
}

function createSteppedTowerGeometry(): THREE.BufferGeometry {
  // Composite setback skyscraper with podium base, recessed shaft, and rooftop crown
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];

  const appendBox = (w: number, h: number, d: number, yCenter: number, uvScaleY: number) => {
    const b = new THREE.BoxGeometry(w, h, d);
    b.translate(0, yCenter, 0);
    const nonIdx = b.index ? b.toNonIndexed() : b;
    const p = nonIdx.attributes.position as THREE.BufferAttribute;
    const n = nonIdx.attributes.normal as THREE.BufferAttribute;
    const u = nonIdx.attributes.uv as THREE.BufferAttribute;
    const baseOffset = pos.length / 3;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(u.getX(i), u.getY(i) * uvScaleY);
      idx.push(baseOffset + i);
    }
    b.dispose();
    if (nonIdx !== b) nonIdx.dispose();
  };

  appendBox(1.0, 0.24, 1.0, 0.12, 0.5);
  appendBox(0.84, 0.54, 0.84, 0.51, 1.2);
  appendBox(0.62, 0.18, 0.62, 0.87, 0.45);
  appendBox(0.24, 0.04, 0.24, 0.98, 0.15);

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  merged.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  merged.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  merged.setIndex(idx);
  return merged;
}

export function buildAirportWorld(
  scene: THREE.Scene,
  maxAnisotropy: number,
  isSoftwareGl: boolean,
  isMobileViewport = false,
  stateConfig: BrazilStateAirport = getActiveBrazilianState()
): WorldRig {
  const group = new THREE.Group();
  scene.add(group);

  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  const texLoader = new THREE.TextureLoader();
  const loadSatTex = (url: string) => {
    const t = track(
      texLoader.load(url, (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.anisotropy = maxAnisotropy;
        loaded.needsUpdate = true;
      })
    );
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAnisotropy;
    return t;
  };
  const loadBumpTex = (url: string) => {
    const t = track(
      texLoader.load(url, (loaded) => {
        loaded.colorSpace = THREE.NoColorSpace;
        loaded.wrapS = THREE.RepeatWrapping;
        loaded.wrapT = THREE.RepeatWrapping;
        loaded.anisotropy = maxAnisotropy;
        loaded.needsUpdate = true;
      })
    );
    t.colorSpace = THREE.NoColorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = maxAnisotropy;
    return t;
  };

  // 1. Atmospheric Shader Sky Dome + High-Altitude Cloud Panorama
  const skyTex = track(
    texLoader.load(skyPanoramaUrl, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
    })
  );
  skyTex.colorSpace = THREE.SRGBColorSpace;
  skyTex.wrapS = THREE.RepeatWrapping;

  const skyShaderMat = track(
    new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: _skyDayTop.clone() },
        uHorizonColor: { value: _skyDayHorizon.clone() },
        uSunDir: { value: new THREE.Vector3(0.4, 0.5, -0.3).normalize() },
        uCloudTex: { value: skyTex },
        uCloudMix: { value: 0.58 },
        uNightFactor: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        varying vec2 vUv;
        void main() {
          vLocalPos = normalize(position);
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        uniform sampler2D uCloudTex;
        uniform float uCloudMix;
        uniform float uNightFactor;
        varying vec3 vLocalPos;
        varying vec2 vUv;
        void main() {
          float h = clamp(vLocalPos.y, 0.0, 1.0);
          vec3 skyGrad = mix(uHorizonColor, uTopColor, pow(h, 0.55));

          vec2 cloudUv = vec2(vUv.x, 0.48 + h * 0.50);
          vec3 panoCol = texture2D(uCloudTex, cloudUv).rgb;
          float cloudVis = smoothstep(0.03, 0.25, h) * uCloudMix * (1.0 - uNightFactor * 0.84);
          vec3 finalSky = mix(skyGrad, max(skyGrad, panoCol * mix(vec3(1.0), uHorizonColor * 1.12, 0.18)), cloudVis);

          float sunDot = max(0.0, dot(normalize(vLocalPos), normalize(uSunDir)));
          float halo = pow(sunDot, 24.0) * 0.42 + pow(sunDot, 220.0) * 0.85;
          vec3 sunTint = mix(vec3(1.0, 0.94, 0.8), vec3(1.0, 0.55, 0.25), clamp(1.0 - uSunDir.y * 2.5, 0.0, 1.0));
          finalSky += sunTint * halo * (1.0 - uNightFactor);

          gl_FragColor = vec4(finalSky, 1.0);
        }
      `,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
    })
  );

  const skyDome = new THREE.Mesh(track(new THREE.SphereGeometry(48000, 24, 16)), skyShaderMat);
  skyDome.renderOrder = -10;
  scene.add(skyDome);

  // 2. Lighting Rig
  const hemiLight = new THREE.HemisphereLight(0xc2e2fe, 0x3b5832, 0.95);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff6e5, 2.05);
  sunLight.position.set(160, 210, 110);
  sunLight.castShadow = !isSoftwareGl;
  const shadowRes = isMobileViewport ? 512 : 1024;
  sunLight.shadow.mapSize.width = shadowRes;
  sunLight.shadow.mapSize.height = shadowRes;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 520;
  const d = isMobileViewport ? 75 : 105;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0006;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunDisc = new THREE.Mesh(
    track(new THREE.SphereGeometry(220, 10, 10)),
    track(new THREE.MeshBasicMaterial({ color: 0xfffbeb, fog: false }))
  );
  scene.add(sunDisc);

  const lightningLight = new THREE.PointLight(0xdbeafe, 0, 14000);
  lightningLight.position.set(0, 1800, -1000);
  scene.add(lightningLight);

  // 3. Multi-Layer Regional 2K Satellite Orthoimagery + Coastal + Suburb + PBR Relief Bump Shader
  const biomeMacroUrl =
    stateConfig.biome === 'AMAZON'
      ? satAmazonUrl
      : stateConfig.biome === 'CERRADO' || stateConfig.biome === 'CAATINGA'
      ? satCerradoUrl
      : stateConfig.biome === 'SOUTH_HIGHLANDS'
      ? satHighlandsUrl
      : satTropicalTerrainUrl;

  const grassTex = track(createGrassTerrainTexture(maxAnisotropy));
  const satMacroTex = loadSatTex(biomeMacroUrl);
  const satValleyTex = loadSatTex(satValleyTerrainUrl);
  const satMetroTex = loadSatTex(satMetroGroundUrl);
  const satSuburbTex = loadSatTex(satSuburbUrl);
  const satCoastTex = loadSatTex(satCoastalShoreUrl);
  const satRockTex = loadSatTex(satRockCliffUrl);
  const terrainReliefBumpTex = loadBumpTex(satTerrainReliefBumpUrl);
  const urbanReliefBumpTex = loadBumpTex(satUrbanReliefBumpUrl);

  const groundMat = track(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      bumpMap: terrainReliefBumpTex,
      bumpScale: 0.45,
      roughness: 0.90,
      metalness: 0.02,
      envMapIntensity: 0.35,
    })
  );

  groundMat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrassTex = { value: grassTex };
    shader.uniforms.uSatMacroTex = { value: satMacroTex };
    shader.uniforms.uSatValleyTex = { value: satValleyTex };
    shader.uniforms.uSatMetroTex = { value: satMetroTex };
    shader.uniforms.uSatSuburbTex = { value: satSuburbTex };
    shader.uniforms.uSatCoastTex = { value: satCoastTex };
    shader.uniforms.uSatRockTex = { value: satRockTex };
    shader.uniforms.uSatUrbanBumpTex = { value: urbanReliefBumpTex };
    shader.uniforms.uHasCoast = { value: stateConfig.hasCoast ? 1.0 : 0.0 };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNormal;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vTerrainWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
         vTerrainWorldNormal = normalize(mat3(modelMatrix) * objectNormal);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform sampler2D uGrassTex;
         uniform sampler2D uSatMacroTex;
         uniform sampler2D uSatValleyTex;
         uniform sampler2D uSatMetroTex;
         uniform sampler2D uSatSuburbTex;
         uniform sampler2D uSatCoastTex;
         uniform sampler2D uSatRockTex;
         uniform sampler2D uSatUrbanBumpTex;
         uniform float uHasCoast;
         varying vec3 vTerrainWorldPos;
         varying vec3 vTerrainWorldNormal;`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
         vec2 wp = vTerrainWorldPos.xz;
         float camDist = length(cameraPosition - vTerrainWorldPos);

         // Multi-scale regional Brazilian biome satellite blend (2K orthoimagery)
         vec3 satNear = texture2D(uSatMacroTex, wp * (1.0 / 1280.0)).rgb;
         vec3 satFar  = texture2D(uSatValleyTex, wp * (1.0 / 4100.0) + vec2(0.31, 0.17)).rgb;
         vec3 grassMicro = texture2D(uGrassTex, wp * (1.0 / 34.0)).rgb;

         float microFade = 1.0 - smoothstep(140.0, 920.0, camDist);
         vec3 biomeBase = mix(mix(satNear, satFar, 0.34), grassMicro * 1.15, microFade * 0.42);

         // Coastal sand beaches, rocky shoals & tropical bay shoreline (coastal states)
         float coastBelt = uHasCoast * smoothstep(6300.0, 7700.0, wp.x) * (1.0 - smoothstep(9350.0, 9950.0, wp.x));
         vec3 satCoast = texture2D(uSatCoastTex, wp * (1.0 / 760.0)).rgb;
         biomeBase = mix(biomeBase, satCoast * 1.14, clamp(coastBelt, 0.0, 1.0) * 0.88);

         // Brazilian metropolitan core + outer terracotta suburban ring
         float dMain = length((wp - vec2(1750.0, -300.0)) * vec2(1.0, 0.62));
         float dWest = length((wp - vec2(-1650.0, 0.0)) * vec2(1.0, 0.55));
         float dSouth = length((wp - vec2(1150.0, 18400.0)) * vec2(1.0, 0.72));
         float dNorth = length((wp - vec2(-900.0, -19500.0)) * vec2(1.0, 0.75));
         float hubDist = min(min(dMain, dWest), min(dSouth, dNorth));

         float runwayClear = smoothstep(320.0, 620.0, abs(wp.x)) + smoothstep(1900.0, 2400.0, abs(wp.y));
         float clearMask = clamp(runwayClear, 0.0, 1.0);

         float metroMask = (1.0 - smoothstep(820.0, 1480.0, hubDist)) * clearMask;
         float suburbMask = smoothstep(720.0, 1280.0, hubDist) * (1.0 - smoothstep(1950.0, 2950.0, hubDist)) * clearMask;

         vec3 satMetro = texture2D(uSatMetroTex, wp * (1.0 / 540.0)).rgb;
         vec3 satSuburb = texture2D(uSatSuburbTex, wp * (1.0 / 480.0)).rgb;
         float urbanRelief = texture2D(uSatUrbanBumpTex, wp * (1.0 / 540.0)).r;
         float streetAo = mix(1.0, 0.80 + urbanRelief * 0.32, clamp(metroMask + suburbMask, 0.0, 1.0));

         vec3 earthCol = mix(biomeBase, satSuburb * 1.18, suburbMask * 0.86);
         earthCol = mix(earthCol, satMetro * 1.24, metroMask * 0.90) * streetAo;

         // Slope-aware & high-altitude granite mountain cliff rock
         float slope = 1.0 - clamp(vTerrainWorldNormal.y, 0.0, 1.0);
         float cliffMask = smoothstep(0.11, 0.36, slope) + smoothstep(340.0, 820.0, vTerrainWorldPos.y) * 0.65;
         cliffMask = clamp(cliffMask, 0.0, 1.0);
         vec3 satRock = texture2D(uSatRockTex, wp * (1.0 / 260.0)).rgb;
         earthCol = mix(earthCol, satRock * 1.28, cliffMask * 0.85);

         // Neutralize heavy tint inside urban & suburban satellite zones so roads & roofs stay crisp natural grey/terracotta
         vec3 neutralBias = mix(vec3(1.0), vec3(1.18), clamp(metroMask + suburbMask * 0.75, 0.0, 1.0));
         diffuseColor.rgb *= earthCol * neutralBias;`
      );
  };

  // Adaptive non-linear grid: dense around airport/foothills, wider toward 58km horizon
  const segs = isMobileViewport ? 92 : 120;
  const terrainGeo = track(new THREE.PlaneGeometry(2, 2, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);
  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const uvAttr = terrainGeo.attributes.uv as THREE.BufferAttribute;
  const colors = new Float32Array(posAttr.count * 3);

  const colValley = new THREE.Color(stateConfig.valleyColorHex).lerp(new THREE.Color(0xffffff), 0.36);
  const colFoothill = new THREE.Color(stateConfig.foothillColorHex).lerp(new THREE.Color(0xffffff), 0.30);
  const colRock = new THREE.Color(stateConfig.peakColorHex).lerp(new THREE.Color(0xffffff), 0.32);
  const colSand = new THREE.Color(0xebd8b0);
  const colSnow = new THREE.Color(0xf8fafc);
  const tmpV = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const ux = posAttr.getX(i);
    const uz = posAttr.getZ(i);
    const vx = Math.sign(ux) * Math.pow(Math.abs(ux), 1.65) * 58000;
    const vz = Math.sign(uz) * Math.pow(Math.abs(uz), 1.65) * 58000;
    const h = terrainHeightAt(vx, vz);

    posAttr.setXYZ(i, vx, h, vz);
    uvAttr.setXY(i, vx / 520, vz / 520);

    if (stateConfig.hasCoast && h < -0.5) {
      tmpV.copy(colSand);
    } else if (h > 780) {
      tmpV.copy(colRock).lerp(colSnow, THREE.MathUtils.smoothstep(h, 780, 1220));
    } else if (h > 220) {
      tmpV.copy(colFoothill).lerp(colRock, THREE.MathUtils.smoothstep(h, 220, 780));
    } else if (h > 8) {
      tmpV.copy(colValley).lerp(colFoothill, THREE.MathUtils.smoothstep(h, 8, 220));
    } else {
      tmpV.copy(colValley);
    }
    const patch = Math.sin(vx * 0.0011 + vz * 0.0007) * Math.cos(vz * 0.0013 - vx * 0.0005) * 0.055;
    tmpV.offsetHSL(patch * 0.06, patch * 0.12, patch);
    colors[i * 3] = tmpV.r;
    colors[i * 3 + 1] = tmpV.g;
    colors[i * 3 + 2] = tmpV.b;
  }
  uvAttr.needsUpdate = true;
  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const groundMesh = new THREE.Mesh(terrainGeo, groundMat);
  groundMesh.receiveShadow = true;
  groundMesh.matrixAutoUpdate = false;
  groundMesh.updateMatrix();
  group.add(groundMesh);

  // Coastal Ocean (Atlantic / Amazon Bay) or Scenic Inland Brazilian River with Animated Ripples
  const waterNormalTex = track(createWaterNormalTexture(maxAnisotropy));
  waterNormalTex.repeat.set(95, 210);
  const waterMat = track(
    new THREE.MeshPhysicalMaterial({
      color: stateConfig.biome === 'AMAZON' ? 0x164245 : 0x0a4a73,
      roughness: 0.14,
      metalness: 0.35,
      clearcoat: 0.92,
      clearcoatRoughness: 0.12,
      normalMap: waterNormalTex,
      normalScale: new THREE.Vector2(0.55, 0.55),
      envMapIntensity: 1.45,
    })
  );
  if (stateConfig.hasCoast) {
    const oceanMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(50000, 116000)), waterMat);
    oceanMesh.rotation.x = -Math.PI / 2;
    oceanMesh.position.set(34600, -0.5, 0);
    oceanMesh.matrixAutoUpdate = false;
    oceanMesh.updateMatrix();
    group.add(oceanMesh);

    const pierDeck = new THREE.Mesh(track(new THREE.BoxGeometry(520, 2.2, 34)), track(new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 })));
    pierDeck.position.set(9650, 1.1, -400);
    group.add(pierDeck);
  } else {
    const riverMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(340, 48000)), waterMat);
    riverMesh.rotation.x = -Math.PI / 2;
    riverMesh.position.set(3450, -0.38, 0);
    riverMesh.matrixAutoUpdate = false;
    riverMesh.updateMatrix();
    group.add(riverMesh);

    // Cable-stayed Twin Brazilian Highway Suspension Bridges
    const bridgeMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.68, metalness: 0.15 }));
    const cableMat = track(new THREE.LineBasicMaterial({ color: 0xcbd5e1 }));
    for (const bz of [-1400, 800]) {
      const deck = new THREE.Mesh(track(new THREE.BoxGeometry(390, 2.6, 22)), bridgeMat);
      deck.position.set(3450, 7.5, bz);
      group.add(deck);

      const cablePts: number[] = [];
      for (const px of [3340, 3560]) {
        const pylon = new THREE.Mesh(track(new THREE.BoxGeometry(4.2, 42, 4.2)), bridgeMat);
        pylon.position.set(px, 20, bz);
        group.add(pylon);
        for (const offset of [-88, -62, -38, 38, 62, 88]) {
          for (const zSide of [-9.5, 9.5]) {
            cablePts.push(px, 39, bz + zSide * 0.18, px + offset, 8.8, bz + zSide);
          }
        }
      }
      const cableGeo = track(new THREE.BufferGeometry());
      cableGeo.setAttribute('position', new THREE.Float32BufferAttribute(cablePts, 3));
      group.add(new THREE.LineSegments(cableGeo, cableMat));
    }
  }

  // 4. PBR Runway 18/36, Apron, Taxiways, Yellow Centerlines & Markings
  const runwayTex = track(createRunwayTexture(maxAnisotropy));
  const { tarmacMap, asphaltBumpMap } = createRunwaySurfaceMaps(maxAnisotropy);
  track(tarmacMap);
  track(asphaltBumpMap);

  const runwayBump = track(asphaltBumpMap.clone());
  runwayBump.repeat.set(4, 38);
  runwayBump.needsUpdate = true;

  const runwayMat = track(
    new THREE.MeshStandardMaterial({
      map: runwayTex,
      bumpMap: runwayBump,
      bumpScale: 0.12,
      roughness: 0.78,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );

  const shoulderMat = track(new THREE.MeshStandardMaterial({ color: 0x3b424c, roughness: 0.90 }));
  const runwayShoulder = new THREE.Mesh(
    track(new THREE.PlaneGeometry(AIRPORT_INFO.runwayWidthM + 18, AIRPORT_INFO.runwayLengthM + 260)),
    shoulderMat
  );
  runwayShoulder.rotation.x = -Math.PI / 2;
  runwayShoulder.position.y = -0.10;
  runwayShoulder.receiveShadow = true;
  group.add(runwayShoulder);

  const runwayMesh = new THREE.Mesh(
    track(new THREE.PlaneGeometry(AIRPORT_INFO.runwayWidthM, AIRPORT_INFO.runwayLengthM)),
    runwayMat
  );
  runwayMesh.rotation.x = -Math.PI / 2;
  runwayMesh.position.y = 0.0;
  runwayMesh.receiveShadow = true;
  group.add(runwayMesh);

  tarmacMap.repeat.set(16, 16);
  const tarmacMat = track(
    new THREE.MeshStandardMaterial({
      map: tarmacMap,
      bumpMap: asphaltBumpMap,
      bumpScale: 0.08,
      roughness: 0.82,
      metalness: 0.05,
    })
  );
  const yellowLineMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    })
  );

  const taxiwayMain = new THREE.Mesh(track(new THREE.PlaneGeometry(24, 3180)), tarmacMat);
  taxiwayMain.rotation.x = -Math.PI / 2;
  taxiwayMain.position.set(120, -0.14, 0);
  taxiwayMain.receiveShadow = true;
  group.add(taxiwayMain);

  const taxiYellow = new THREE.Mesh(track(new THREE.PlaneGeometry(0.7, 3120)), yellowLineMat);
  taxiYellow.rotation.x = -Math.PI / 2;
  taxiYellow.position.set(120, -0.10, 0);
  group.add(taxiYellow);

  const signMat = track(new THREE.MeshBasicMaterial({ color: 0xdc2626 }));
  const signGeo = track(new THREE.BoxGeometry(0.6, 1.3, 4.2));
  for (const cz of [-1480, -600, 400, 1480]) {
    const conn = new THREE.Mesh(track(new THREE.PlaneGeometry(86, 24)), tarmacMat);
    conn.rotation.x = -Math.PI / 2;
    conn.position.set(67, -0.14, cz);
    conn.receiveShadow = true;
    group.add(conn);

    const connYellow = new THREE.Mesh(track(new THREE.PlaneGeometry(82, 0.65)), yellowLineMat);
    connYellow.rotation.x = -Math.PI / 2;
    connYellow.position.set(72, -0.10, cz);
    group.add(connYellow);

    const holdSign = new THREE.Mesh(signGeo, signMat);
    holdSign.position.set(42, 0.55, cz + 14);
    group.add(holdSign);
  }

  const apron = new THREE.Mesh(track(new THREE.PlaneGeometry(245, 580)), tarmacMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(251, -0.14, -100);
  apron.receiveShadow = true;
  group.add(apron);

  for (const gz of [-190, -130, -70, -10]) {
    const gateLine = new THREE.Mesh(track(new THREE.PlaneGeometry(54, 0.6)), yellowLineMat);
    gateLine.rotation.x = -Math.PI / 2;
    gateLine.position.set(308, -0.10, gz);
    group.add(gateLine);
  }

  // Dense Botanical 3D Forests (Crisp Serrated Foliage Leaves via Alpha-Cutout Cross-Cards!)
  const forestScale = stateConfig.forestDensity;
  const leafTex = track(createLeafCanopyTexture(maxAnisotropy));
  const barkTex = track(createTreeBarkTexture(maxAnisotropy));
  const canopyBumpTex = loadBumpTex(satBiomeCanopyBumpUrl);

  const leafCrownMat = track(
    new THREE.MeshStandardMaterial({
      map: leafTex,
      bumpMap: canopyBumpTex,
      bumpScale: 0.28,
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.0,
    })
  );
  const trunkMat = track(
    new THREE.MeshStandardMaterial({
      map: barkTex,
      color: 0xd6c7b8,
      roughness: 0.92,
    })
  );

  const tallTreeCount = Math.round((isMobileViewport ? 720 : 1280) * Math.min(1.38, forestScale));
  const trunkGeo = track(new THREE.CylinderGeometry(0.45, 0.88, 10, 6));
  trunkGeo.translate(0, 5, 0);
  const tallCrownGeo = track(createCrossedLeafCrownGeometry(15.2, 16.2, 7.2));

  const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, tallTreeCount);
  const tallCrownInst = new THREE.InstancedMesh(tallCrownGeo, leafCrownMat, tallTreeCount);
  const tallPalette =
    stateConfig.biome === 'AMAZON'
      ? [0xffffff, 0xdcfce7, 0xbef264, 0x86efac, 0xe2f8e9]
      : stateConfig.biome === 'CERRADO' || stateConfig.biome === 'CAATINGA'
      ? [0xfef08a, 0xd9f99d, 0xd6d3d1, 0xfde68a, 0xbef264]
      : [0xffffff, 0xe2f8e9, 0xdcfce7, 0xd9f99d, 0xf1f8e9];

  let pi = 0;
  for (let i = 0; i < tallTreeCount * 2 && pi < tallTreeCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const tx =
      i % 5 === 0
        ? side * (3100 + ((i * 257) % 3800))
        : side * (410 + ((i * 173) % 2450)) + (side > 0 ? 340 : -200);
    const tz = ((i * 547) % 15000) - 7500;
    if (Math.abs(tx) < 380 && Math.abs(tz) < 2200) continue;
    if (!stateConfig.hasCoast && Math.abs(tx - 3450) < 210) continue;

    const ty = terrainHeightAt(tx, tz);
    if (ty > 460 || ty < -1.0) continue;
    const scale = 0.78 + ((i * 19) % 12) * 0.088;
    _dummy.position.set(tx, ty, tz);
    _dummy.rotation.set(0, (i * 1.1) % (Math.PI * 2), 0);
    _dummy.scale.set(scale, scale * (1.0 + (i % 3) * 0.14), scale);
    _dummy.updateMatrix();
    trunkInst.setMatrixAt(pi, _dummy.matrix);
    tallCrownInst.setMatrixAt(pi, _dummy.matrix);
    _tmpColor.setHex(tallPalette[i % tallPalette.length]);
    tallCrownInst.setColorAt(pi, _tmpColor);
    pi++;
  }
  trunkInst.count = pi;
  tallCrownInst.count = pi;
  trunkInst.instanceMatrix.needsUpdate = true;
  tallCrownInst.instanceMatrix.needsUpdate = true;
  if (tallCrownInst.instanceColor) tallCrownInst.instanceColor.needsUpdate = true;
  trunkInst.computeBoundingSphere();
  tallCrownInst.computeBoundingSphere();
  trunkInst.matrixAutoUpdate = false;
  tallCrownInst.matrixAutoUpdate = false;
  trunkInst.updateMatrix();
  tallCrownInst.updateMatrix();
  group.add(trunkInst, tallCrownInst);

  const bushCount = Math.round((isMobileViewport ? 480 : 880) * Math.min(1.3, forestScale));
  const bushGeo = track(createCrossedLeafCrownGeometry(11.8, 10.8, 0.4));
  const bushInst = new THREE.InstancedMesh(bushGeo, leafCrownMat, bushCount);

  let bi = 0;
  for (let i = 0; i < bushCount * 2 && bi < bushCount; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const inParkBelt = i % 4 === 0;
    const tx = inParkBelt ? 850 + ((i * 197) % 1950) : side * (350 + ((i * 311) % 3400));
    const tz = inParkBelt ? -3200 + ((i * 443) % 6400) : ((i * 683) % 13000) - 6500;
    if (Math.abs(tx) < 380 && Math.abs(tz) < 2200) continue;
    if (!stateConfig.hasCoast && Math.abs(tx - 3450) < 210) continue;
    const ty = terrainHeightAt(tx, tz);
    if (ty > 340 || ty < -1.0) continue;
    const scale = 0.72 + ((i * 23) % 10) * 0.088;
    _dummy.position.set(tx, ty, tz);
    _dummy.rotation.set(0, (i * 0.9) % (Math.PI * 2), 0);
    _dummy.scale.set(scale * 1.15, scale, scale * 1.15);
    _dummy.updateMatrix();
    bushInst.setMatrixAt(bi, _dummy.matrix);
    _tmpColor.setHex(tallPalette[(i + 2) % tallPalette.length]);
    bushInst.setColorAt(bi, _tmpColor);
    bi++;
  }
  bushInst.count = bi;
  bushInst.instanceMatrix.needsUpdate = true;
  if (bushInst.instanceColor) bushInst.instanceColor.needsUpdate = true;
  bushInst.computeBoundingSphere();
  bushInst.matrixAutoUpdate = false;
  bushInst.updateMatrix();
  group.add(bushInst);

  // 5. Runway, Threshold & Approach Lights
  const edgeLightGeo = track(new THREE.SphereGeometry(0.45, 5, 5));
  const whiteEdgeMat = track(new THREE.MeshBasicMaterial({ color: 0xfef9c3 }));
  const amberEdgeMat = track(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
  const greenThreshMat = track(new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const blueTaxiMat = track(new THREE.MeshBasicMaterial({ color: 0x38bdf8 }));

  const edgePositions: { x: number; z: number; amber: boolean }[] = [];
  for (let z = -1580; z <= 1580; z += 60) {
    const isAmber = Math.abs(z) > 1000;
    edgePositions.push({ x: -26, z, amber: isAmber });
    edgePositions.push({ x: 26, z, amber: isAmber });
  }
  const whiteEdgeInst = new THREE.InstancedMesh(edgeLightGeo, whiteEdgeMat, edgePositions.filter((e) => !e.amber).length);
  const amberEdgeInst = new THREE.InstancedMesh(edgeLightGeo, amberEdgeMat, edgePositions.filter((e) => e.amber).length);
  let wi = 0;
  let ai = 0;
  for (const ep of edgePositions) {
    _dummy.position.set(ep.x, 0.35, ep.z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    if (ep.amber) amberEdgeInst.setMatrixAt(ai++, _dummy.matrix);
    else whiteEdgeInst.setMatrixAt(wi++, _dummy.matrix);
  }
  whiteEdgeInst.instanceMatrix.needsUpdate = true;
  amberEdgeInst.instanceMatrix.needsUpdate = true;
  whiteEdgeInst.computeBoundingSphere();
  amberEdgeInst.computeBoundingSphere();
  group.add(whiteEdgeInst, amberEdgeInst);

  const threshInst = new THREE.InstancedMesh(edgeLightGeo, greenThreshMat, 18);
  let thi = 0;
  for (let lx = -22; lx <= 22; lx += 5.5) {
    _dummy.position.set(lx, 0.35, -1600);
    _dummy.updateMatrix();
    threshInst.setMatrixAt(thi++, _dummy.matrix);
    _dummy.position.set(lx, 0.35, 1600);
    _dummy.updateMatrix();
    threshInst.setMatrixAt(thi++, _dummy.matrix);
  }
  threshInst.count = thi;
  threshInst.instanceMatrix.needsUpdate = true;
  threshInst.computeBoundingSphere();
  group.add(threshInst);

  const centerLineCount = 52;
  const centerLineInst = new THREE.InstancedMesh(edgeLightGeo, whiteEdgeMat, centerLineCount);
  let cli = 0;
  for (let z = -1530; z <= 1530 && cli < centerLineCount; z += 60) {
    _dummy.position.set(0, 0.12, z);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(0.75, 0.45, 0.75);
    _dummy.updateMatrix();
    centerLineInst.setMatrixAt(cli++, _dummy.matrix);
  }
  centerLineInst.count = cli;
  centerLineInst.instanceMatrix.needsUpdate = true;
  centerLineInst.computeBoundingSphere();
  group.add(centerLineInst);

  const taxiLightsCount = 104;
  const taxiLightInst = new THREE.InstancedMesh(edgeLightGeo, blueTaxiMat, taxiLightsCount);
  let ti = 0;
  for (let z = -1500; z <= 1500; z += 60) {
    if (ti + 1 >= taxiLightsCount) break;
    _dummy.position.set(107, 0.25, z);
    _dummy.updateMatrix();
    taxiLightInst.setMatrixAt(ti++, _dummy.matrix);
    _dummy.position.set(133, 0.25, z);
    _dummy.updateMatrix();
    taxiLightInst.setMatrixAt(ti++, _dummy.matrix);
  }
  taxiLightInst.count = ti;
  taxiLightInst.instanceMatrix.needsUpdate = true;
  taxiLightInst.computeBoundingSphere();
  group.add(taxiLightInst);

  const alsfStrobes: THREE.Mesh[] = [];
  const alsfGeo = track(new THREE.SphereGeometry(0.95, 5, 5));
  const gantryGeo = track(new THREE.BoxGeometry(14, 0.45, 0.45));
  const gantryMat = track(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.7 }));
  for (let i = 1; i <= 10; i++) {
    const z18 = -1600 - i * 85;
    const gantry = new THREE.Mesh(gantryGeo, gantryMat);
    gantry.position.set(0, 0.5, z18);
    group.add(gantry);

    const s18 = new THREE.Mesh(alsfGeo, track(new THREE.MeshBasicMaterial({ color: 0xffffff })));
    s18.position.set(0, 1.0, z18);
    group.add(s18);
    alsfStrobes.push(s18);
  }

  const papi18Mats: THREE.MeshBasicMaterial[] = [];
  const papi36Mats: THREE.MeshBasicMaterial[] = [];
  const papiGeo = track(new THREE.BoxGeometry(1.8, 1.0, 1.4));
  const papiStandGeo = track(new THREE.BoxGeometry(2.2, 0.4, 1.8));
  for (let i = 0; i < 4; i++) {
    const m18 = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const box18 = new THREE.Mesh(papiGeo, m18);
    box18.position.set(-34 - i * 3.5, 0.72, AIRPORT_INFO.rwy18AimPointZ);
    const stand18 = new THREE.Mesh(papiStandGeo, gantryMat);
    stand18.position.set(-34 - i * 3.5, 0.15, AIRPORT_INFO.rwy18AimPointZ);
    group.add(box18, stand18);
    papi18Mats.push(m18);

    const m36 = track(new THREE.MeshBasicMaterial({ color: 0xffffff }));
    const box36 = new THREE.Mesh(papiGeo, m36);
    box36.position.set(34 + i * 3.5, 0.72, AIRPORT_INFO.rwy36AimPointZ);
    const stand36 = new THREE.Mesh(papiStandGeo, gantryMat);
    stand36.position.set(34 + i * 3.5, 0.15, AIRPORT_INFO.rwy36AimPointZ);
    group.add(box36, stand36);
    papi36Mats.push(m36);
  }

  // 6. Architectural Control Tower, Glazed Terminal, Vaulted Hangars & Windsock
  const concreteMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.78, metalness: 0.05 }));
  const darkMetalMat = track(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.55 }));
  const cabGlassMat = track(
    new THREE.MeshPhysicalMaterial({
      color: 0x0ea5e9,
      roughness: 0.10,
      metalness: 0.65,
      clearcoat: 1.0,
      emissive: 0x0369a1,
      emissiveIntensity: 0.35,
    })
  );

  const towerGroup = new THREE.Group();
  towerGroup.position.set(275, -0.14, -45);
  const towerBase = new THREE.Mesh(track(new THREE.CylinderGeometry(7, 9.8, 42, 16)), concreteMat);
  towerBase.position.y = 21;
  towerBase.castShadow = !isMobileViewport;
  towerGroup.add(towerBase);

  const towerDeck = new THREE.Mesh(track(new THREE.CylinderGeometry(10.6, 8.2, 2.2, 16)), concreteMat);
  towerDeck.position.y = 41.5;
  towerGroup.add(towerDeck);

  const towerCab = new THREE.Mesh(track(new THREE.CylinderGeometry(11.8, 8.8, 7, 16)), cabGlassMat);
  towerCab.position.y = 45.2;
  towerGroup.add(towerCab);

  const towerRoof = new THREE.Mesh(track(new THREE.CylinderGeometry(12.6, 12.2, 1.8, 16)), darkMetalMat);
  towerRoof.position.y = 49.5;
  towerGroup.add(towerRoof);

  const towerRadar = new THREE.Group();
  towerRadar.position.y = 52.5;
  towerRadar.add(new THREE.Mesh(track(new THREE.CylinderGeometry(0.4, 0.5, 4, 8)), darkMetalMat));
  const radarDish = new THREE.Mesh(track(new THREE.BoxGeometry(6.8, 1.4, 0.6)), concreteMat);
  radarDish.position.y = 2.0;
  towerRadar.add(radarDish);
  towerGroup.add(towerRadar);
  group.add(towerGroup);

  // Cantilevered Glazed Airport Terminal + Jetbridges
  const terminal = new THREE.Mesh(track(new THREE.BoxGeometry(55, 16, 260)), concreteMat);
  terminal.position.set(390, 7.86, -100);
  terminal.receiveShadow = true;
  group.add(terminal);

  const terminalCanopy = new THREE.Mesh(track(new THREE.BoxGeometry(72, 1.8, 268)), darkMetalMat);
  terminalCanopy.position.set(385, 16.5, -100);
  group.add(terminalCanopy);

  const terminalGlass = new THREE.Mesh(track(new THREE.BoxGeometry(2.2, 11.5, 246)), cabGlassMat);
  terminalGlass.position.set(362, 7.86, -100);
  group.add(terminalGlass);

  const jbGeo = track(new THREE.BoxGeometry(26, 3.6, 3.4));
  for (const jz of [-190, -130, -70, -10]) {
    const jb = new THREE.Mesh(jbGeo, concreteMat);
    jb.position.set(348, 6.06, jz);
    group.add(jb);
  }

  // Arched Roof Hangars
  const hangarBaseGeo = track(new THREE.BoxGeometry(72, 16, 85));
  const hangarArchGeo = track(new THREE.CylinderGeometry(36, 36, 85, 16, 1, false, 0, Math.PI));
  hangarArchGeo.rotateZ(Math.PI / 2);
  hangarArchGeo.rotateY(Math.PI / 2);
  for (const hz of [280, 420, -420]) {
    const hangar = new THREE.Mesh(hangarBaseGeo, concreteMat);
    hangar.position.set(360, 7.86, hz);
    hangar.receiveShadow = true;
    group.add(hangar);

    const archRoof = new THREE.Mesh(hangarArchGeo, darkMetalMat);
    archRoof.scale.set(1, 0.34, 1);
    archRoof.position.set(360, 15.8, hz);
    group.add(archRoof);
  }

  // 6B. Regional Airports
  const regEdgePositions: { x: number; z: number }[] = [];
  for (const rap of REGIONAL_AIRPORTS) {
    const rShoulder = new THREE.Mesh(
      track(new THREE.PlaneGeometry(rap.runwayWidthM + 14, rap.runwayLengthM + 180)),
      shoulderMat
    );
    rShoulder.rotation.x = -Math.PI / 2;
    rShoulder.position.set(rap.x, -0.10, rap.z);
    group.add(rShoulder);

    const rMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(rap.runwayWidthM, rap.runwayLengthM)), runwayMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.set(rap.x, 0.0, rap.z);
    rMesh.receiveShadow = true;
    group.add(rMesh);

    const rApron = new THREE.Mesh(track(new THREE.PlaneGeometry(110, 220)), tarmacMat);
    rApron.rotation.x = -Math.PI / 2;
    rApron.position.set(rap.x + 115, -0.14, rap.z);
    group.add(rApron);

    const rTower = new THREE.Mesh(track(new THREE.CylinderGeometry(4.5, 6, 26, 10)), concreteMat);
    rTower.position.set(rap.x + 150, 12.86, rap.z - 60);
    group.add(rTower);

    const rCab = new THREE.Mesh(track(new THREE.CylinderGeometry(7.2, 5.2, 4.5, 10)), cabGlassMat);
    rCab.position.set(rap.x + 150, 27.6, rap.z - 60);
    group.add(rCab);

    const rHangar = new THREE.Mesh(track(new THREE.BoxGeometry(46, 14, 54)), darkMetalMat);
    rHangar.position.set(rap.x + 155, 6.86, rap.z + 75);
    group.add(rHangar);

    const halfL = rap.runwayLengthM / 2 - 40;
    const edgeX = rap.runwayWidthM / 2 + 2;
    for (let rz = -halfL; rz <= halfL; rz += 120) {
      regEdgePositions.push({ x: rap.x - edgeX, z: rap.z + rz });
      regEdgePositions.push({ x: rap.x + edgeX, z: rap.z + rz });
    }
  }

  if (regEdgePositions.length > 0) {
    const regEdgeInst = new THREE.InstancedMesh(edgeLightGeo, whiteEdgeMat, regEdgePositions.length);
    regEdgePositions.forEach((ep, idx) => {
      _dummy.position.set(ep.x, 0.35, ep.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      regEdgeInst.setMatrixAt(idx, _dummy.matrix);
    });
    regEdgeInst.instanceMatrix.needsUpdate = true;
    regEdgeInst.computeBoundingSphere();
    group.add(regEdgeInst);
  }

  // 6C. Photorealistic PBR Curtain-Wall Skyscrapers, Setback Towers, Avenues & Terracotta Suburbs
  const { facadeMap, roughnessMap, emissiveMap } = createCitySurfaceMaps(maxAnisotropy);
  track(facadeMap);
  track(roughnessMap);
  track(emissiveMap);

  const cityBuildingMat = track(
    new THREE.MeshStandardMaterial({
      map: facadeMap,
      roughnessMap,
      emissiveMap,
      roughness: 0.72,
      metalness: 0.42,
      emissive: new THREE.Color(0xffe8a3),
      emissiveIntensity: 0.16,
      envMapIntensity: 1.35,
    })
  );

  const roadMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x222730,
      bumpMap: asphaltBumpMap,
      bumpScale: 0.08,
      roughness: 0.85,
    })
  );
  const avenueList: [number, number, number, number][] = [
    [1550, -300, 28, 8600],
    [2250, -300, 22, 8200],
    [1750, -1400, 2100, 24],
    [1750, 800, 2100, 24],
    [-1450, 0, 22, 9200],
    [1400, 18500, 24, 5200],
    [-1100, -19500, 22, 4600],
  ];
  for (const [rx, rz, rw, rl] of avenueList) {
    const road = new THREE.Mesh(track(new THREE.PlaneGeometry(rw, rl)), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(rx, -0.32, rz);
    road.matrixAutoUpdate = false;
    road.updateMatrix();
    group.add(road);
  }

  const streetLampCoords: [number, number][] = [];
  for (let lz = -4200; lz <= 3800; lz += 180) {
    streetLampCoords.push([1534, lz], [1566, lz], [2236, lz], [-1464, lz]);
  }
  for (let lx = 750; lx <= 2750; lx += 180) {
    streetLampCoords.push([lx, -1414], [lx, 814]);
  }
  const streetLampGeo = track(new THREE.SphereGeometry(1.6, 5, 5));
  const streetLampMat = track(new THREE.MeshBasicMaterial({ color: 0xfde68a }));
  const streetLampInst = new THREE.InstancedMesh(streetLampGeo, streetLampMat, streetLampCoords.length);
  streetLampCoords.forEach(([lx, lz], idx) => {
    _dummy.position.set(lx, 8.2, lz);
    _dummy.rotation.set(0, 0, 0);
    _dummy.scale.set(1, 1, 1);
    _dummy.updateMatrix();
    streetLampInst.setMatrixAt(idx, _dummy.matrix);
  });
  streetLampInst.instanceMatrix.needsUpdate = true;
  streetLampInst.computeBoundingSphere();
  streetLampInst.matrixAutoUpdate = false;
  streetLampInst.updateMatrix();
  group.add(streetLampInst);

  const towerPositions: { x: number; z: number; w: number; h: number; d: number; col: number; rot: number }[] = [];
  const towerPalette = [0xdbeafe, 0xe2e8f0, 0xcbd5e1, 0xbfdbfe, 0xf1f5f9, 0xe0f2fe];
  const cityHubs = [
    { cx: 1750, cz: -300, radius: 1380, count: 118, maxH: 145 },
    { cx: 2350, cz: 1950, radius: 950, count: 44, maxH: 92 },
    { cx: 1150, cz: 18400, radius: 950, count: 44, maxH: 95 },
    { cx: -900, cz: -19500, radius: 750, count: 30, maxH: 72 },
  ];

  for (const hub of cityHubs) {
    for (let i = 0; i < hub.count; i++) {
      const angle = i * 2.39996 + (hub.cx % 7);
      const frac = Math.sqrt((i + 0.5) / hub.count);
      const dist = frac * hub.radius;
      const gx = hub.cx + Math.cos(angle) * dist;
      const gz = hub.cz + Math.sin(angle) * dist * 1.45;
      if (Math.abs(gx) < 620 && Math.abs(gz) < 2300) continue;
      if (Math.abs(gx - 1550) < 38 || Math.abs(gx - 2250) < 34) continue;
      if (!stateConfig.hasCoast && Math.abs(gx - 3450) < 220) continue;

      const falloff = 1 - frac * 0.62;
      const h = Math.max(28, (36 + ((i * 47) % (hub.maxH - 28))) * falloff);
      const w = 24 + ((i * 13) % 24);
      const d = 24 + ((i * 19) % 24);
      towerPositions.push({
        x: gx,
        z: gz,
        w,
        h,
        d,
        col: towerPalette[i % towerPalette.length],
        rot: ((i * 29) % 12) * 0.26,
      });
    }
  }

  const steppedTowerGeo = track(createSteppedTowerGeometry());
  const blockGeo = track(new THREE.BoxGeometry(1, 1, 1));
  blockGeo.translate(0, 0.5, 0);

  const skyscraperInst = new THREE.InstancedMesh(steppedTowerGeo, cityBuildingMat, towerPositions.length);
  const rooftopBeaconGeo = track(new THREE.SphereGeometry(1.5, 5, 5));
  const rooftopBeaconMat = track(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const rooftopBeaconInst = new THREE.InstancedMesh(rooftopBeaconGeo, rooftopBeaconMat, towerPositions.length);

  let beaconCount = 0;
  towerPositions.forEach((b, idx) => {
    _dummy.position.set(b.x, -0.45, b.z);
    _dummy.rotation.set(0, b.rot, 0);
    _dummy.scale.set(b.w, b.h, b.d);
    _dummy.updateMatrix();
    skyscraperInst.setMatrixAt(idx, _dummy.matrix);
    _tmpColor.setHex(b.col);
    skyscraperInst.setColorAt(idx, _tmpColor);

    if (b.h > 84) {
      _dummy.position.set(b.x, b.h + 1.2, b.z);
      _dummy.rotation.set(0, 0, 0);
      _dummy.scale.set(1, 1, 1);
      _dummy.updateMatrix();
      rooftopBeaconInst.setMatrixAt(beaconCount++, _dummy.matrix);
    }
  });
  skyscraperInst.instanceMatrix.needsUpdate = true;
  rooftopBeaconInst.count = beaconCount;
  rooftopBeaconInst.instanceMatrix.needsUpdate = true;
  if (skyscraperInst.instanceColor) skyscraperInst.instanceColor.needsUpdate = true;
  skyscraperInst.computeBoundingSphere();
  rooftopBeaconInst.computeBoundingSphere();
  skyscraperInst.matrixAutoUpdate = false;
  rooftopBeaconInst.matrixAutoUpdate = false;
  skyscraperInst.updateMatrix();
  rooftopBeaconInst.updateMatrix();
  group.add(skyscraperInst, rooftopBeaconInst);

  // Mid-Rise Brazilian Apartment Districts
  const aptPositions: { x: number; z: number; w: number; h: number; d: number; col: number; rot: number }[] = [];
  const aptPalette = [0xf8fafc, 0xe2e8f0, 0xfef3c7, 0xffedd5, 0xe0f2fe, 0xf1f5f9];
  const aptHubs = [
    { cx: 1820, cz: -300, rMin: 700, rMax: 2400, count: 175 },
    { cx: -1650, cz: 0, rMin: 200, rMax: 1800, count: 125 },
    { cx: 1100, cz: 18500, rMin: 500, rMax: 1600, count: 70 },
  ];
  for (const hub of aptHubs) {
    for (let i = 0; i < hub.count; i++) {
      const angle = i * 2.39996 + hub.cx * 0.01;
      const r = hub.rMin + ((i * 73) % (hub.rMax - hub.rMin));
      const gx = hub.cx + Math.cos(angle) * r * 0.78;
      const gz = hub.cz + Math.sin(angle) * r * 1.45;
      if (Math.abs(gx) < 560 && Math.abs(gz) < 2300) continue;
      if (Math.abs(gx - 1550) < 35 || Math.abs(gx - 2250) < 32 || Math.abs(gx + 1450) < 32) continue;
      if (!stateConfig.hasCoast && Math.abs(gx - 3450) < 210) continue;
      const h = 11 + ((i * 19) % 21);
      aptPositions.push({
        x: gx,
        z: gz,
        w: 17 + (i % 12),
        h,
        d: 17 + ((i * 7) % 12),
        col: aptPalette[i % aptPalette.length],
        rot: ((i * 17) % 8) * 0.38,
      });
    }
  }
  const aptInst = new THREE.InstancedMesh(blockGeo, cityBuildingMat, aptPositions.length);
  aptPositions.forEach((b, idx) => {
    _dummy.position.set(b.x, -0.45, b.z);
    _dummy.rotation.set(0, b.rot, 0);
    _dummy.scale.set(b.w, b.h, b.d);
    _dummy.updateMatrix();
    aptInst.setMatrixAt(idx, _dummy.matrix);
    _tmpColor.setHex(b.col);
    aptInst.setColorAt(idx, _tmpColor);
  });
  aptInst.instanceMatrix.needsUpdate = true;
  if (aptInst.instanceColor) aptInst.instanceColor.needsUpdate = true;
  aptInst.computeBoundingSphere();
  aptInst.matrixAutoUpdate = false;
  aptInst.updateMatrix();
  group.add(aptInst);

  // Crisp Brazilian Neighborhood Houses with Warm Terracotta Roofs
  const houseSpots: { x: number; z: number; rotY: number; wallCol: number; roofCol: number; scale: number }[] = [];
  const wallPalette = [0xf8fafc, 0xfef3c7, 0xffedd5, 0xfecdd3, 0xe0f2fe, 0xe2e8f0];
  const roofPalette = [0x9a3412, 0xb45309, 0xc2410c, 0x7c2d12, 0x475569];

  const addNaturalSuburb = (cx: number, cz: number, rx: number, rz: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const ang = i * 2.39996 + cx * 0.003;
      const frac = Math.sqrt((i + 0.3) / count);
      const hx = cx + Math.cos(ang) * frac * rx;
      const hz = cz + Math.sin(ang) * frac * rz;
      if (Math.abs(hx) < 520 && Math.abs(hz) < 2200) continue;
      if (Math.abs(hx + 1450) < 28 || Math.abs(hx - 1550) < 30) continue;
      if (!stateConfig.hasCoast && Math.abs(hx - 3450) < 200) continue;
      const idx = houseSpots.length;
      houseSpots.push({
        x: hx,
        z: hz,
        rotY: ang + Math.PI * 0.5,
        wallCol: wallPalette[idx % wallPalette.length],
        roofCol: roofPalette[idx % roofPalette.length],
        scale: 0.88 + ((idx * 7) % 5) * 0.09,
      });
    }
  };

  addNaturalSuburb(-1680, 200, 1150, 4200, 340);
  addNaturalSuburb(1950, 3400, 1150, 2000, 240);
  addNaturalSuburb(-10400, -14000, 750, 1400, 95);
  addNaturalSuburb(1050, 18600, 850, 1900, 130);
  addNaturalSuburb(-850, -19600, 650, 1500, 90);

  const houseWallTex = track(createHouseFacadeTexture(maxAnisotropy));
  const houseRoofTex = track(createRoofTileTexture(maxAnisotropy));

  const houseWallGeo = track(new THREE.BoxGeometry(10, 4.6, 12));
  houseWallGeo.translate(0, 2.3, 0);
  const houseRoofGeo = track(new THREE.ConeGeometry(9.9, 3.8, 4));
  houseRoofGeo.rotateY(Math.PI / 4);
  houseRoofGeo.translate(0, 6.3, 0);

  const houseWallMat = track(
    new THREE.MeshStandardMaterial({
      map: houseWallTex,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0.05,
    })
  );
  const houseRoofMat = track(
    new THREE.MeshStandardMaterial({
      map: houseRoofTex,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.05,
    })
  );
  const houseWallsInst = new THREE.InstancedMesh(houseWallGeo, houseWallMat, houseSpots.length);
  const houseRoofsInst = new THREE.InstancedMesh(houseRoofGeo, houseRoofMat, houseSpots.length);

  houseSpots.forEach((h, idx) => {
    _dummy.position.set(h.x, -0.45, h.z);
    _dummy.rotation.set(0, h.rotY, 0);
    _dummy.scale.set(h.scale, h.scale, h.scale);
    _dummy.updateMatrix();
    houseWallsInst.setMatrixAt(idx, _dummy.matrix);
    houseRoofsInst.setMatrixAt(idx, _dummy.matrix);
    _tmpColor.setHex(h.wallCol);
    houseWallsInst.setColorAt(idx, _tmpColor);
    _tmpColor.setHex(h.roofCol);
    houseRoofsInst.setColorAt(idx, _tmpColor);
  });
  houseWallsInst.instanceMatrix.needsUpdate = true;
  houseRoofsInst.instanceMatrix.needsUpdate = true;
  if (houseWallsInst.instanceColor) houseWallsInst.instanceColor.needsUpdate = true;
  if (houseRoofsInst.instanceColor) houseRoofsInst.instanceColor.needsUpdate = true;
  houseWallsInst.computeBoundingSphere();
  houseRoofsInst.computeBoundingSphere();
  houseWallsInst.matrixAutoUpdate = false;
  houseRoofsInst.matrixAutoUpdate = false;
  houseWallsInst.updateMatrix();
  houseRoofsInst.updateMatrix();
  group.add(houseWallsInst, houseRoofsInst);

  const windsockGroup = new THREE.Group();
  windsockGroup.position.set(-48, -0.45, -1350);
  const pole = new THREE.Mesh(track(new THREE.CylinderGeometry(0.14, 0.18, 8, 6)), concreteMat);
  pole.position.y = 4;
  windsockGroup.add(pole);

  const windsockPivot = new THREE.Group();
  windsockPivot.position.y = 7.8;
  const coneGeo = track(new THREE.ConeGeometry(0.65, 3.8, 8, 1, true));
  coneGeo.rotateX(Math.PI / 2);
  coneGeo.translate(0, 0, 1.9);
  const windsockCone = new THREE.Mesh(
    coneGeo,
    track(new THREE.MeshStandardMaterial({ color: 0xf97316, side: THREE.DoubleSide, roughness: 0.7 }))
  );
  windsockPivot.add(windsockCone);
  windsockGroup.add(windsockPivot);
  group.add(windsockGroup);

  // 7. 3D Boarding Stairs & Articulated Human Passengers/Crew Miniatures
  const boardingGroup = new THREE.Group();
  boardingGroup.position.set(-14, 0, -1445);
  group.add(boardingGroup);

  const stairMat = track(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.25 }));
  const railMat = track(new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 }));
  const rampBase = new THREE.Mesh(track(new THREE.BoxGeometry(10, 0.4, 2.2)), stairMat);
  rampBase.position.set(5, 1.8, 0);
  rampBase.rotation.z = 0.35;
  boardingGroup.add(rampBase);

  const rampRail = new THREE.Mesh(track(new THREE.BoxGeometry(10, 0.8, 0.1)), railMat);
  rampRail.position.set(5, 2.5, 1.05);
  rampRail.rotation.z = 0.35;
  boardingGroup.add(rampRail);

  const boardingPeople: BoardingPersonRig[] = [];
  const skinTones = [0xf1c27d, 0xe0ac69, 0xc68642, 0x8d5524, 0xffdbac, 0xd49664];
  const hairTones = [0x1c1917, 0x451a03, 0x78350f, 0x0f172a, 0x92400e, 0x374151];
  const jacketColors = [0x0f172a, 0x0f766e, 0x1e3a8a, 0x7c2d12, 0x334155, 0xd97706];
  const pantColors = [0x0f172a, 0x1e293b, 0x334155, 0x1e3a5f, 0x1c1917, 0x1e293b];

  const headGeo = track(new THREE.SphereGeometry(0.118, 12, 10));
  const hairGeo = track(new THREE.SphereGeometry(0.125, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56));
  const neckGeo = track(new THREE.CylinderGeometry(0.048, 0.056, 0.11, 8));
  const torsoGeo = track(new THREE.CapsuleGeometry(0.135, 0.30, 6, 12));
  const hipGeo = track(new THREE.SphereGeometry(0.135, 10, 8));
  const armLimbGeo = track(new THREE.CapsuleGeometry(0.044, 0.36, 4, 8));
  const handGeo = track(new THREE.SphereGeometry(0.042, 7, 7));
  const legLimbGeo = track(new THREE.CapsuleGeometry(0.062, 0.48, 5, 10));
  const shoeGeo = track(new THREE.CapsuleGeometry(0.055, 0.11, 4, 8));
  shoeGeo.rotateX(Math.PI / 2);
  const capDomeGeo = track(new THREE.SphereGeometry(0.128, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.44));
  const capVisorGeo = track(new THREE.CylinderGeometry(0.13, 0.13, 0.025, 10, 1, false, -0.65, 1.3));
  const darkMat = track(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.72 }));
  const shirtWhiteMat = track(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 }));

  for (let p = 0; p < 6; p++) {
    const pGroup = new THREE.Group();
    const isPilot = p === 0;
    const isGroundCrew = p === 5;
    const pSkinMat = track(new THREE.MeshStandardMaterial({ color: skinTones[p], roughness: 0.65 }));
    const pHairMat = track(new THREE.MeshStandardMaterial({ color: hairTones[p], roughness: 0.8 }));
    const coatMat = track(new THREE.MeshStandardMaterial({ color: jacketColors[p], roughness: 0.72 }));
    const pPantsMat = track(new THREE.MeshStandardMaterial({ color: pantColors[p], roughness: 0.78 }));

    const torso = new THREE.Mesh(torsoGeo, isPilot ? darkMat : coatMat);
    torso.scale.set(1.18, 1.0, 0.74);
    torso.position.y = 1.12;
    pGroup.add(torso);

    if (isPilot) {
      const collar = new THREE.Mesh(neckGeo, shirtWhiteMat);
      collar.scale.set(1.25, 0.65, 1.25);
      collar.position.set(0, 1.40, 0.02);
      pGroup.add(collar);
    }

    const hips = new THREE.Mesh(hipGeo, pPantsMat);
    hips.scale.set(1.08, 0.68, 0.76);
    hips.position.y = 0.84;
    pGroup.add(hips);

    const neck = new THREE.Mesh(neckGeo, pSkinMat);
    neck.position.y = 1.47;
    pGroup.add(neck);

    const head = new THREE.Mesh(headGeo, pSkinMat);
    head.scale.set(0.95, 1.08, 1.0);
    head.position.y = 1.61;
    pGroup.add(head);

    if (isPilot || isGroundCrew) {
      const capColor = isPilot ? darkMat : coatMat;
      const capDome = new THREE.Mesh(capDomeGeo, capColor);
      capDome.position.set(0, 1.635, -0.005);
      capDome.rotation.x = -0.15;
      pGroup.add(capDome);

      const visor = new THREE.Mesh(capVisorGeo, darkMat);
      visor.position.set(0, 1.635, 0.055);
      visor.rotation.x = 0.14;
      pGroup.add(visor);
    } else {
      const hair = new THREE.Mesh(hairGeo, pHairMat);
      hair.position.set(0, 1.625, -0.015);
      hair.rotation.x = -0.28;
      pGroup.add(hair);
    }

    const buildArm = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.195, 1.35, 0);
      const sleeve = new THREE.Mesh(armLimbGeo, isPilot ? darkMat : coatMat);
      sleeve.position.y = -0.22;
      pivot.add(sleeve);
      const hand = new THREE.Mesh(handGeo, pSkinMat);
      hand.position.y = -0.45;
      pivot.add(hand);
      pGroup.add(pivot);
      return pivot;
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    const buildLeg = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.088, 0.78, 0);
      const leg = new THREE.Mesh(legLimbGeo, pPantsMat);
      leg.position.y = -0.34;
      pivot.add(leg);
      const shoe = new THREE.Mesh(shoeGeo, darkMat);
      shoe.position.set(0, -0.71, 0.045);
      pivot.add(shoe);
      pGroup.add(pivot);
      return pivot;
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const hScale = 0.94 + (p % 4) * 0.035;
    pGroup.scale.setScalar(hScale);
    pGroup.rotation.y = Math.PI / 2;
    boardingGroup.add(pGroup);
    boardingPeople.push({
      group: pGroup,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      phase: p * 1.15,
      speed: 0.24,
    });
  }

  // 8. Volumetric Cumulus Cloud Clusters (72 Instanced Billboards)
  const cloudTex = track(createCloudAlphaTexture(cumulusCloudUrl));
  const cloudMat = track(
    new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      alphaTest: 0.05,
      opacity: 0.9,
      depthWrite: false,
      side: THREE.FrontSide,
    })
  );
  const cloudGeo = track(new THREE.PlaneGeometry(1, 1));
  const cloudSprites = new THREE.InstancedMesh(cloudGeo, cloudMat, CLOUD_COUNT);
  const cloudOffsets: { x: number; y: number; z: number; sx: number; sy: number }[] = [];

  for (let i = 0; i < CLOUD_COUNT; i++) {
    const clusterIdx = Math.floor(i / 2);
    const subOffset = (i % 2) * 320;
    const cx = ((clusterIdx * 7919) % 24000) - 12000 + subOffset;
    const cz = ((clusterIdx * 6271) % 24000) - 12000 + ((i % 2) * 210);
    const cy = 1220 + (clusterIdx % 5) * 190 + (i % 2) * 95;
    const sx = 720 + (i % 4) * 240;
    const sy = sx * (0.45 + (i % 3) * 0.06);
    cloudOffsets.push({ x: cx, y: cy, z: cz, sx, sy });
    _dummy.position.set(cx, cy, cz);
    _dummy.scale.set(sx, sy, 1);
    _dummy.updateMatrix();
    cloudSprites.setMatrixAt(i, _dummy.matrix);
  }
  cloudSprites.instanceMatrix.needsUpdate = true;
  cloudSprites.computeBoundingSphere();
  cloudSprites.frustumCulled = false;
  group.add(cloudSprites);

  // 9. Rain / Snow Particles
  const precipGeo = track(new THREE.BufferGeometry());
  const precipPos = new Float32Array(PRECIP_COUNT * 3);
  for (let i = 0; i < PRECIP_COUNT; i++) {
    precipPos[i * 3] = (Math.random() - 0.5) * 160;
    precipPos[i * 3 + 1] = (Math.random() - 0.5) * 80;
    precipPos[i * 3 + 2] = (Math.random() - 0.5) * 160;
  }
  precipGeo.setAttribute('position', new THREE.BufferAttribute(precipPos, 3));
  const precipMat = track(
    new THREE.PointsMaterial({
      color: 0xcbd5e1,
      size: 0.55,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    })
  );
  const precipPoints = new THREE.Points(precipGeo, precipMat);
  precipPoints.frustumCulled = false;
  scene.add(precipPoints);

  // 10. Sculpted Organic Vultures (Urubus) & Bird Flocks
  const birdPaths: WorldRig['birdPaths'] = [];
  for (let i = 0; i < 24; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const cx = side * (420 + (i * 190) % 2100);
    const cz = -2200 + ((i * 397) % 4400);
    const cy = Math.max(45, terrainHeightAt(cx, cz)) + 65 + (i % 6) * 28;
    birdPaths.push({
      cx,
      cy,
      cz,
      radius: 110 + (i % 5) * 45,
      speed: 0.14 + (i % 4) * 0.03,
      phase: i * 0.85,
      wingScale: 1.55 + (i % 3) * 0.25,
      flapFreq: 2.8,
      isVulture: true,
    });
  }
  for (let i = 0; i < 32; i++) {
    const cx = (i % 2 === 0 ? -1 : 1) * (160 + (i * 95) % 950);
    const cz = -1800 + ((i * 211) % 3600);
    const cy = Math.max(18, terrainHeightAt(cx, cz)) + 24 + (i % 5) * 12;
    birdPaths.push({
      cx,
      cy,
      cz,
      radius: 55 + (i % 4) * 26,
      speed: 0.26 + (i % 3) * 0.05,
      phase: i * 0.62,
      wingScale: 0.72 + (i % 3) * 0.14,
      flapFreq: 7.5 + (i % 3) * 1.1,
      isVulture: false,
    });
  }

  const birdBodyGeo = track(createAvianBodyGeometry());
  const birdWingGeoL = track(createAvianWingGeometry(-1));
  const birdWingGeoR = track(createAvianWingGeometry(1));

  const birdMat = track(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }));
  const birdCount = birdPaths.length;
  const birdBodyInst = new THREE.InstancedMesh(birdBodyGeo, birdMat, birdCount);
  const birdWingLInst = new THREE.InstancedMesh(birdWingGeoL, birdMat, birdCount);
  const birdWingRInst = new THREE.InstancedMesh(birdWingGeoR, birdMat, birdCount);
  birdBodyInst.frustumCulled = false;
  birdWingLInst.frustumCulled = false;
  birdWingRInst.frustumCulled = false;

  for (let i = 0; i < birdCount; i++) {
    _tmpColor.setHex(birdPaths[i].isVulture ? 0x1c1917 : i % 3 === 0 ? 0xf8fafc : 0x64748b);
    birdBodyInst.setColorAt(i, _tmpColor);
    birdWingLInst.setColorAt(i, _tmpColor);
    birdWingRInst.setColorAt(i, _tmpColor);
  }
  if (birdBodyInst.instanceColor) birdBodyInst.instanceColor.needsUpdate = true;
  if (birdWingLInst.instanceColor) birdWingLInst.instanceColor.needsUpdate = true;
  if (birdWingRInst.instanceColor) birdWingRInst.instanceColor.needsUpdate = true;
  group.add(birdBodyInst, birdWingLInst, birdWingRInst);

  const dispose = () => {
    for (const d of disposables) d.dispose();
  };

  return {
    group,
    skyDome,
    skyShaderMat,
    sunLight,
    hemiLight,
    sunDisc,
    runwayMat,
    cityBuildingMat,
    waterNormalTex,
    streetLampMat,
    rooftopBeaconMat,
    towerRadar,
    windsockPivot,
    windsockCone,
    papi18Mats,
    papi36Mats,
    alsfStrobes,
    cloudSprites,
    cloudMat,
    cloudOffsets,
    lastCloudCamQuat: new THREE.Quaternion(),
    lastCloudBaseOffset: -99999,
    lastSunUpdatePos: new THREE.Vector3(99999, 99999, 99999),
    precipPoints,
    precipMat,
    precipGeo,
    lightningLight,
    boardingGroup,
    boardingPeople,
    birdBodyInst,
    birdWingLInst,
    birdWingRInst,
    birdPaths,
    isSoftwareGl,
    isMobileViewport,
    dispose,
  };
}

export function updateAirportWorld(
  world: WorldRig,
  scene: THREE.Scene,
  camera: THREE.Camera,
  weather: WeatherState,
  aircraftPos: THREE.Vector3,
  isParkedAtStart: boolean,
  elapsed: number,
  dt: number
) {
  world.skyDome.position.copy(camera.position);

  // Subtle animated ocean/river surface ripples (zero GC allocation!)
  world.waterNormalTex.offset.x = (elapsed * 0.015) % 1;
  world.waterNormalTex.offset.y = (elapsed * 0.022) % 1;

  const hour = weather.timeOfDayHours;
  const sunAngle = ((hour - 6) / 12) * Math.PI;
  const sunElev = Math.sin(sunAngle);
  const sunHoriz = Math.cos(sunAngle);

  _sunDir.set(sunHoriz * 0.72, sunElev, -0.45).normalize();
  world.skyShaderMat.uniforms.uSunDir.value.copy(_sunDir);

  const maxShadowAlt = world.isMobileViewport ? 110 : 320;
  world.sunLight.castShadow = !world.isSoftwareGl && aircraftPos.y < maxShadowAlt;
  if (world.sunLight.castShadow && world.lastSunUpdatePos.distanceToSquared(aircraftPos) > 64) {
    world.lastSunUpdatePos.copy(aircraftPos);
    world.sunLight.position.set(
      aircraftPos.x + sunHoriz * 200,
      Math.max(22, sunElev * 220),
      aircraftPos.z + 80
    );
    world.sunLight.target.position.copy(aircraftPos);
  }

  world.sunDisc.position.set(
    aircraftPos.x + _sunDir.x * 16000,
    _sunDir.y * 16000,
    aircraftPos.z + _sunDir.z * 16000
  );
  world.sunDisc.visible = sunElev > -0.1;

  const stormDarken = weather.precipitation === 'STORM' ? 0.65 : weather.cloudCoverage * 0.25;
  const topCol = world.skyShaderMat.uniforms.uTopColor.value as THREE.Color;
  const horCol = world.skyShaderMat.uniforms.uHorizonColor.value as THREE.Color;

  if (sunElev > 0.25) {
    topCol.copy(_skyDayTop);
    horCol.copy(_skyDayHorizon);
    _tmpColor.copy(_fogDay);
    world.skyShaderMat.uniforms.uNightFactor.value = 0;
  } else if (sunElev > -0.08) {
    const t = THREE.MathUtils.clamp((sunElev + 0.08) / 0.33, 0, 1);
    topCol.copy(_skyDuskTop).lerp(_skyDayTop, t);
    horCol.copy(_skyDuskHorizon).lerp(_skyDayHorizon, t);
    _tmpColor.copy(_fogDusk).lerp(_fogDay, t);
    world.skyShaderMat.uniforms.uNightFactor.value = (1 - t) * 0.35;
  } else {
    const t = THREE.MathUtils.clamp((sunElev + 0.35) / 0.27, 0, 1);
    topCol.copy(_skyNightTop).lerp(_skyDuskTop, t);
    horCol.copy(_skyNightHorizon).lerp(_skyDuskHorizon, t);
    _tmpColor.copy(_fogNight).lerp(_fogDusk, t);
    world.skyShaderMat.uniforms.uNightFactor.value = 1 - t * 0.65;
  }

  topCol.lerp(_skyStormTint, stormDarken);
  horCol.lerp(_skyStormTint, stormDarken);
  _tmpColor.lerp(_fogStorm, stormDarken);
  world.skyShaderMat.uniforms.uCloudMix.value = THREE.MathUtils.clamp(0.35 + weather.cloudCoverage * 0.6, 0.2, 0.88);

  scene.background = _tmpColor;

  const fogDensity = THREE.MathUtils.clamp(1.8 / Math.max(220, weather.visibilityM), 0.000028, 0.011);
  if (!(scene.fog instanceof THREE.FogExp2)) {
    scene.fog = new THREE.FogExp2(_tmpColor.getHex(), fogDensity);
  } else {
    scene.fog.color.copy(_tmpColor);
    scene.fog.density = fogDensity;
  }

  const dayFactor = THREE.MathUtils.clamp((sunElev + 0.15) / 0.65, 0, 1);
  world.sunLight.intensity = dayFactor * (2.05 - stormDarken * 1.1);
  world.hemiLight.intensity = 0.38 + dayFactor * 0.65;
  world.sunLight.color.setHex(sunElev < 0.22 ? 0xffb370 : 0xfff6e5);

  const cityGlow = THREE.MathUtils.clamp(1.15 - dayFactor * 0.95, 0.14, 1.15);
  world.cityBuildingMat.emissiveIntensity = cityGlow;
  world.streetLampMat.color.setHex(dayFactor < 0.55 ? 0xfef08a : 0x94a3b8);
  const beaconOn = (elapsed % 1.4) < 0.5;
  world.rooftopBeaconMat.color.setHex(beaconOn ? 0xff2a2a : 0x450a0a);

  world.towerRadar.rotation.y += dt * 1.4;
  const windToRad = ((weather.windDirectionDeg + 180) * Math.PI) / 180;
  world.windsockPivot.rotation.y = -windToRad;
  const droop = THREE.MathUtils.clamp(1 - weather.windSpeedKt / 22, 0.05, 0.85);
  world.windsockCone.rotation.x = droop * 0.9 + Math.sin(elapsed * 7) * 0.06;

  const activeStrobe = Math.floor(elapsed * 14) % world.alsfStrobes.length;
  for (let i = 0; i < world.alsfStrobes.length; i++) {
    const m = world.alsfStrobes[i].material as THREE.MeshBasicMaterial;
    m.color.setHex(i === world.alsfStrobes.length - 1 - activeStrobe ? 0xffffff : 0x334155);
  }

  const updatePapi = (aimZ: number, approachFromNorth: boolean, mats: THREE.MeshBasicMaterial[]) => {
    const distM = approachFromNorth ? aimZ - aircraftPos.z : aircraftPos.z - aimZ;
    const angleDeg = distM > 60 ? (Math.atan2(aircraftPos.y, distM) * 180) / Math.PI : 3.0;
    const thresholds = [2.5, 2.85, 3.15, 3.5];
    for (let i = 0; i < 4; i++) {
      mats[i].color.setHex(angleDeg > thresholds[i] ? 0xf8fafc : 0xef4444);
    }
  };
  updatePapi(AIRPORT_INFO.rwy18AimPointZ, true, world.papi18Mats);
  updatePapi(AIRPORT_INFO.rwy36AimPointZ, false, world.papi36Mats);

  const cloudBaseOffset = Math.max(250, weather.cloudCeilingFt * 0.3048) - 1250;
  world.cloudSprites.visible = weather.cloudCoverage > 0.08;
  world.cloudMat.opacity = THREE.MathUtils.clamp(weather.cloudCoverage * 0.92, 0.25, 0.92);
  world.cloudMat.color.copy(horCol).lerp(_skyDayHorizon, 0.45);
  if (world.cloudSprites.visible) {
    const quatChanged = world.lastCloudCamQuat.angleTo(camera.quaternion) > 0.035;
    const altChanged = Math.abs(world.lastCloudBaseOffset - cloudBaseOffset) > 12;
    if (quatChanged || altChanged) {
      world.lastCloudCamQuat.copy(camera.quaternion);
      world.lastCloudBaseOffset = cloudBaseOffset;
      const visibleCount = Math.max(14, Math.floor(CLOUD_COUNT * Math.min(1, weather.cloudCoverage + 0.22)));
      world.cloudSprites.count = visibleCount;
      for (let i = 0; i < visibleCount; i++) {
        const c = world.cloudOffsets[i];
        _dummy.position.set(c.x, c.y + cloudBaseOffset, c.z);
        _dummy.quaternion.copy(camera.quaternion);
        _dummy.scale.set(c.sx, c.sy, 1);
        _dummy.updateMatrix();
        world.cloudSprites.setMatrixAt(i, _dummy.matrix);
      }
      world.cloudSprites.instanceMatrix.needsUpdate = true;
    }
  }

  world.boardingGroup.visible = isParkedAtStart;
  if (isParkedAtStart) {
    for (const p of world.boardingPeople) {
      const t = (elapsed * p.speed + p.phase) % 1;
      const walkX = t * 9.5;
      const stride = Math.sin(elapsed * 7.2 + p.phase);
      const walkY = Math.max(0, (walkX - 0.5) * 0.36) + Math.abs(stride) * 0.035;
      p.group.position.set(walkX, walkY, (p.phase % 0.6) - 0.25);
      p.leftLeg.rotation.x = stride * 0.42;
      p.rightLeg.rotation.x = -stride * 0.42;
      p.leftArm.rotation.x = -stride * 0.34;
      p.rightArm.rotation.x = stride * 0.34;
    }
  }

  const hideBirds = weather.precipitation === 'STORM';
  world.birdBodyInst.visible = !hideBirds;
  world.birdWingLInst.visible = !hideBirds;
  world.birdWingRInst.visible = !hideBirds;
  if (!hideBirds) {
    for (let i = 0; i < world.birdPaths.length; i++) {
      const bp = world.birdPaths[i];
      const ang = bp.phase + elapsed * bp.speed;
      const bx = bp.cx + Math.cos(ang) * bp.radius;
      const bz = bp.cz + Math.sin(ang) * bp.radius;
      const by = bp.cy + Math.sin(elapsed * 0.7 + bp.phase) * (bp.isVulture ? 4.5 : 2.2);
      const headingY = -ang;
      const glideCycle = bp.isVulture ? Math.max(0, Math.sin(elapsed * 0.4 + bp.phase)) : 1;
      const flap = Math.sin(elapsed * bp.flapFreq + bp.phase) * (bp.isVulture ? 0.36 * glideCycle : 0.62);

      _dummy.position.set(bx, by, bz);
      _dummy.rotation.set(0, headingY, 0.24);
      _dummy.scale.setScalar(bp.wingScale);
      _dummy.updateMatrix();
      world.birdBodyInst.setMatrixAt(i, _dummy.matrix);

      _wingDummy.position.set(bx, by, bz);
      _wingDummy.rotation.order = 'YXZ';
      _wingDummy.rotation.set(0, headingY, 0.24 + flap);
      _wingDummy.scale.setScalar(bp.wingScale);
      _wingDummy.updateMatrix();
      world.birdWingLInst.setMatrixAt(i, _wingDummy.matrix);

      _wingDummy.rotation.set(0, headingY, 0.24 - flap);
      _wingDummy.updateMatrix();
      world.birdWingRInst.setMatrixAt(i, _wingDummy.matrix);
    }
    world.birdBodyInst.instanceMatrix.needsUpdate = true;
    world.birdWingLInst.instanceMatrix.needsUpdate = true;
    world.birdWingRInst.instanceMatrix.needsUpdate = true;
  }

  const showPrecip = weather.precipitation !== 'NONE' && weather.precipitationIntensity > 0.05;
  world.precipPoints.visible = showPrecip;
  if (showPrecip) {
    const isSnow = weather.precipitation === 'SNOW';
    world.precipMat.size = isSnow ? 0.9 : 0.42;
    world.precipMat.color.setHex(isSnow ? 0xf8fafc : 0x93c5fd);
    world.precipMat.opacity = THREE.MathUtils.clamp(weather.precipitationIntensity * 0.85, 0.2, 0.85);
    world.precipPoints.position.copy(aircraftPos);

    const pAttr = world.precipGeo.attributes.position as THREE.BufferAttribute;
    const fallSpeed = isSnow ? 8 : 38;
    for (let i = 0; i < PRECIP_COUNT; i++) {
      let py = pAttr.getY(i) - fallSpeed * dt;
      if (py < -40) py = 40;
      pAttr.setY(i, py);
    }
    pAttr.needsUpdate = true;
  }

  if (weather.precipitation === 'STORM' && Math.sin(elapsed * 17.3) * Math.cos(elapsed * 7.1) > 0.975) {
    world.lightningLight.intensity = 450000;
    world.lightningLight.position.set(aircraftPos.x + (Math.random() - 0.5) * 1500, 1200, aircraftPos.z - 800);
  } else {
    world.lightningLight.intensity *= 0.72;
  }
}
