import type { WeatherPresetId, WeatherState } from '../types/sim';
import { BRAZIL_STATES_MAP, type BrazilStateAirport } from './brazilStates';

let activeStateConfig: BrazilStateAirport = BRAZIL_STATES_MAP['SP'];

export const AIRPORT_INFO = {
  icao: activeStateConfig.icao,
  name: activeStateConfig.airportName,
  elevationFt: activeStateConfig.elevationFt,
  runwayLengthM: 3200,
  runwayWidthM: 48,
  // Runway runs along Z axis from -1600 (North end / RWY 18 threshold) to +1600 (South end / RWY 36 threshold)
  rwy18ThresholdZ: -1600,
  rwy18AimPointZ: -1300,
  rwy36ThresholdZ: 1600,
  rwy36AimPointZ: 1300,
  ils18FreqMhz: 110.3,
  ils36FreqMhz: 111.7,
  vorFreqMhz: 114.2,
  towerFreq: '118.10',
  groundFreq: '121.90',
  approachFreq: '119.70',
  atisFreq: '127.80',
  originLat: activeStateConfig.lat,
  originLon: activeStateConfig.lon,
};

export function getActiveBrazilianState(): BrazilStateAirport {
  return activeStateConfig;
}

export function setActiveBrazilianState(uf: string): BrazilStateAirport {
  const next = BRAZIL_STATES_MAP[uf] ?? BRAZIL_STATES_MAP['SP'];
  activeStateConfig = next;
  AIRPORT_INFO.icao = next.icao;
  AIRPORT_INFO.name = next.airportName;
  AIRPORT_INFO.elevationFt = next.elevationFt;
  AIRPORT_INFO.originLat = next.lat;
  AIRPORT_INFO.originLon = next.lon;
  return next;
}

export interface RegionalAirport {
  icao: string;
  name: string;
  x: number;
  z: number;
  runwayLengthM: number;
  runwayWidthM: number;
}

export const REGIONAL_AIRPORTS: RegionalAirport[] = [
  { icao: 'SBOW', name: 'Aeroporto Regional Oeste', x: -11500, z: -14000, runwayLengthM: 2000, runwayWidthM: 36 },
  { icao: 'SBCS', name: 'Aeroporto Litoral Sul', x: 2200, z: 18500, runwayLengthM: 2200, runwayWidthM: 38 },
  { icao: 'SBNT', name: 'Aeroporto Norte da Serra', x: -1800, z: -19500, runwayLengthM: 2000, runwayWidthM: 36 },
];

export interface NavWaypoint {
  id: string;
  name: string;
  x: number;
  z: number;
  altFt: number;
  type: 'VOR' | 'IAF' | 'FAF' | 'FIX';
}

export const NAV_WAYPOINTS: NavWaypoint[] = [
  { id: 'SBAS', name: 'VOR Aeroporto', x: 180, z: 0, altFt: 0, type: 'VOR' },
  { id: 'FI18', name: 'Final ILS 18', x: 0, z: -7200, altFt: 1800, type: 'FAF' },
  { id: 'IA18', name: 'Aprox. Norte 18', x: 0, z: -13500, altFt: 3500, type: 'IAF' },
  { id: 'FI36', name: 'Final ILS 36', x: 0, z: 7200, altFt: 1800, type: 'FAF' },
  { id: 'IA36', name: 'Aprox. Sul 36', x: 0, z: 13500, altFt: 3500, type: 'IAF' },
  { id: 'SBOW', name: 'Aeroporto Oeste', x: -11500, z: -14000, altFt: 0, type: 'VOR' },
  { id: 'SBCS', name: 'Aeroporto Litoral Sul', x: 2200, z: 18500, altFt: 0, type: 'VOR' },
  { id: 'SBNT', name: 'Aeroporto Norte', x: -1800, z: -19500, altFt: 0, type: 'VOR' },
];


export const WEATHER_PRESETS: Record<WeatherPresetId, Omit<WeatherState, 'preset' | 'dynamicEvolution'>> = {
  CAVOK: {
    timeOfDayHours: 10.5,
    windDirectionDeg: 185,
    windSpeedKt: 6,
    gustKt: 0,
    visibilityM: 20000,
    cloudCoverage: 0.2,
    cloudCeilingFt: 8500,
    precipitation: 'NONE',
    precipitationIntensity: 0,
    turbulence: 0.05,
    temperatureC: 23,
    qnhHpa: 1015,
  },
  CROSSWIND: {
    timeOfDayHours: 16.5,
    windDirectionDeg: 270,
    windSpeedKt: 22,
    gustKt: 10,
    visibilityM: 14000,
    cloudCoverage: 0.45,
    cloudCeilingFt: 4200,
    precipitation: 'NONE',
    precipitationIntensity: 0,
    turbulence: 0.45,
    temperatureC: 19,
    qnhHpa: 1009,
  },
  STORM: {
    timeOfDayHours: 18.2,
    windDirectionDeg: 235,
    windSpeedKt: 28,
    gustKt: 14,
    visibilityM: 3200,
    cloudCoverage: 0.92,
    cloudCeilingFt: 1100,
    precipitation: 'STORM',
    precipitationIntensity: 0.9,
    turbulence: 0.8,
    temperatureC: 17,
    qnhHpa: 998,
  },
  FOG_CAT3: {
    timeOfDayHours: 6.2,
    windDirectionDeg: 175,
    windSpeedKt: 4,
    gustKt: 0,
    visibilityM: 450,
    cloudCoverage: 0.85,
    cloudCeilingFt: 300,
    precipitation: 'NONE',
    precipitationIntensity: 0,
    turbulence: 0.1,
    temperatureC: 11,
    qnhHpa: 1018,
  },
  SNOW: {
    timeOfDayHours: 14.0,
    windDirectionDeg: 210,
    windSpeedKt: 16,
    gustKt: 6,
    visibilityM: 2200,
    cloudCoverage: 0.88,
    cloudCeilingFt: 1600,
    precipitation: 'SNOW',
    precipitationIntensity: 0.75,
    turbulence: 0.35,
    temperatureC: -4,
    qnhHpa: 1004,
  },
  DYNAMIC: {
    timeOfDayHours: 15.0,
    windDirectionDeg: 200,
    windSpeedKt: 12,
    gustKt: 4,
    visibilityM: 12000,
    cloudCoverage: 0.5,
    cloudCeilingFt: 3800,
    precipitation: 'RAIN',
    precipitationIntensity: 0.25,
    turbulence: 0.25,
    temperatureC: 20,
    qnhHpa: 1011,
  },
};

export function formatMetar(w: WeatherState): string {
  const now = new Date();
  const dd = String(now.getUTCDate()).padStart(2, '0');
  const hh = String(now.getUTCHours()).padStart(2, '0');
  const mm = String(now.getUTCMinutes()).padStart(2, '0');
  const dir = String(Math.round(w.windDirectionDeg) % 360).padStart(3, '0');
  const spd = String(Math.round(w.windSpeedKt)).padStart(2, '0');
  const gst = w.gustKt >= 3 ? `G${String(Math.round(w.windSpeedKt + w.gustKt)).padStart(2, '0')}` : '';
  const vis = w.visibilityM >= 10000 ? '9999' : String(Math.round(w.visibilityM / 50) * 50).padStart(4, '0');
  const wx =
    w.precipitation === 'STORM'
      ? '+TSRA '
      : w.precipitation === 'RAIN'
      ? 'RA '
      : w.precipitation === 'SNOW'
      ? 'SN '
      : w.visibilityM < 1000
      ? 'FG '
      : '';
  const sky =
    w.cloudCoverage < 0.15
      ? 'SKC'
      : w.cloudCoverage < 0.45
      ? `SCT${String(Math.round(w.cloudCeilingFt / 100)).padStart(3, '0')}`
      : w.cloudCoverage < 0.8
      ? `BKN${String(Math.round(w.cloudCeilingFt / 100)).padStart(3, '0')}`
      : `OVC${String(Math.round(w.cloudCeilingFt / 100)).padStart(3, '0')}`;
  const temp = w.temperatureC < 0 ? `M${String(Math.abs(Math.round(w.temperatureC))).padStart(2, '0')}` : String(Math.round(w.temperatureC)).padStart(2, '0');
  const dewNum = Math.round(w.temperatureC - (w.precipitation !== 'NONE' ? 1 : 5));
  const dew = dewNum < 0 ? `M${String(Math.abs(dewNum)).padStart(2, '0')}` : String(dewNum).padStart(2, '0');
  const qnh = `Q${Math.round(w.qnhHpa)}`;

  return `${AIRPORT_INFO.icao} ${dd}${hh}${mm}Z ${dir}${spd}${gst}KT ${vis} ${wx}${sky} ${temp}/${dew} ${qnh}`;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function terrainHeightAt(x: number, z: number): number {
  const absX = Math.abs(x);
  const absZ = Math.abs(z);

  // Coastal ocean/bay seabed drops cleanly 24m below sea level on coastal states
  if (activeStateConfig.hasCoast && x > 9600) return -24.0;

  // Flat airport valley corridor (6.4km wide all along ILS approaches, 12km around airport basin)
  if (absX < 3200) return -0.45;
  if (absX < 6000 && absZ < 6200) return -0.45;

  // Flat regional plateau for SBOW Western Airport (-11500, -14000)
  const distSbow = Math.hypot(x + 11500, z + 14000);
  if (distSbow < 2200) return -0.45;
  const sbowMask = smoothstep(2200, 3600, distSbow);

  const valleyBlendX = smoothstep(3200, 7000, absX);
  const basinBlend = absZ < 6200 ? smoothstep(5400, 8800, absX) : 1;
  const airportMask = valleyBlendX * basinBlend * sbowMask;
  const coastFade = activeStateConfig.hasCoast && x > 6800 ? 1 - smoothstep(6800, 9600, x) : 1;

  const nx = x * 0.00019;
  const nz = z * 0.00019;
  const ridge1 = 1 - Math.abs(Math.sin(nx * 1.35 + Math.cos(nz * 1.15)));
  const ridge2 = 1 - Math.abs(Math.cos(nx * 2.8 - Math.sin(nz * 2.5)));
  const hills = Math.sin(nx * 5.0) * Math.cos(nz * 4.6) * 0.5 + 0.5;
  const mScale = activeStateConfig.mountainScale;
  const rawHeight = (ridge1 * 1120 + ridge2 * 520 + hills * 220 - 40) * mScale;

  const coastDrop = activeStateConfig.hasCoast && x > 6800 ? smoothstep(7600, 9600, x) * -24.0 : 0;
  return Math.max(-24.0, -0.45 + rawHeight * airportMask * coastFade + coastDrop);
}
