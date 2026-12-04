export type AircraftId =
  | 'C172'
  | 'TUCANO'
  | 'ATR72'
  | 'PHENOM300'
  | 'KC390'
  | 'E195'
  | 'A320'
  | 'G650'
  | 'B777'
  | 'B747'
  | 'GRIPEN';

export type AircraftCategory =
  | 'Leve'
  | 'Militar'
  | 'Regional'
  | 'Executivo'
  | 'Carga'
  | 'Comercial'
  | 'Grande Porte';

export type CameraMode = 'cockpit' | 'instruments' | 'chase' | 'tower' | 'orbit';

export type AutobrakeMode = 'OFF' | 'LOW' | 'MED' | 'MAX';

export type WeatherPresetId = 'CAVOK' | 'CROSSWIND' | 'STORM' | 'FOG_CAT3' | 'SNOW' | 'DYNAMIC';

export type AtcChannel = 'TWR' | 'GND' | 'APP' | 'ATIS';

export type FlightPhase =
  | 'PARKED'
  | 'TAXI'
  | 'TAKEOFF_ROLL'
  | 'CLIMB'
  | 'CRUISE'
  | 'APPROACH'
  | 'LANDING'
  | 'ROLLOUT';

export interface AircraftSpec {
  id: AircraftId;
  name: string;
  shortName: string;
  category: AircraftCategory;
  engines: number;
  engineType: 'piston' | 'turbofan';
  massKg: number;
  wingAreaM2: number;
  maxThrustN: number; // total static thrust across all engines
  cruiseSpeedKt: number;
  stallSpeedCleanKt: number;
  stallSpeedFlapsKt: number;
  vrSpeedKt: number;
  vfeSpeedKt: number; // max flap extended speed
  vneSpeedKt: number; // never exceed / overspeed
  maxFuelKg: number;
  fuelBurnKgPerSecMax: number;
  retractableGear: boolean;
  hasReverseThrust: boolean;
  hasSpoilers: boolean;
  wingspanM: number;
  lengthM: number;
  gearHeightM: number;
  cockpitOffset: [number, number, number]; // eye position relative to aircraft origin
  chaseDistanceM: number;
  chaseHeightM: number;
  pitchAuthority: number;
  rollAuthority: number;
  yawAuthority: number;
  description: string;
  liveryPrimary: string;
  liveryAccent: string;
}

export interface CockpitSwitches {
  battery: boolean;
  avionics: boolean;
  apu: boolean;
  engineIgn: [boolean, boolean, boolean, boolean];
  fuelValve: [boolean, boolean, boolean, boolean];
  navLights: boolean;
  beaconLights: boolean;
  strobeLights: boolean;
  landingLights: boolean;
  taxiLights: boolean;
  antiIce: boolean;
  parkingBrake: boolean;
  gearDown: boolean;
  flapsDetent: number; // 0, 1, 2, 3, 4 (0°, 10°, 20°, 30°, 40°)
  spoilersArmed: boolean;
  spoilersDeployed: boolean;
  reverserActive: boolean;
  autobrake: AutobrakeMode;
  transponderCode: string;
  nav1FreqMhz: number; // 110.30 = ILS RWY 18, 111.70 = ILS RWY 36, 114.20 = VOR SBAS
  qnhHpa: number; // 980 - 1040
  masterCautionAck: boolean;
  fuelDumpActive: boolean;
}

export interface AutopilotState {
  master: boolean;
  hdgHold: boolean;
  targetHeadingDeg: number;
  altHold: boolean;
  targetAltitudeFt: number;
  spdHold: boolean;
  targetSpeedKt: number;
  vsMode: boolean;
  targetVsFpm: number;
  aprMode: boolean; // ILS approach capture
  locCaptured: boolean;
  gsCaptured: boolean;
}

export interface WeatherState {
  preset: WeatherPresetId;
  dynamicEvolution: boolean;
  timeOfDayHours: number; // 0 - 24
  windDirectionDeg: number; // 0 - 359 (direction wind comes FROM)
  windSpeedKt: number; // 0 - 45
  gustKt: number; // 0 - 20
  visibilityM: number; // 150 - 20000
  cloudCoverage: number; // 0 - 1
  cloudCeilingFt: number; // 300 - 12000
  precipitation: 'NONE' | 'RAIN' | 'STORM' | 'SNOW';
  precipitationIntensity: number; // 0 - 1
  turbulence: number; // 0 - 1
  temperatureC: number; // -20 to 40
  qnhHpa: number; // 985 - 1035
}

export interface ControlInputs {
  pitch: number; // -1 (nose down) to +1 (nose up)
  roll: number; // -1 (left) to +1 (right)
  yaw: number; // -1 (left) to +1 (right)
  throttle: number; // 0 to 1
  brake: boolean;
  trimPitch: number; // -0.5 to +0.5
}

export interface RemoteControlState {
  enabled: boolean;
  sessionId: string;
  wsConnected: boolean;
  remotePeers: number;
  gamepadConnected: boolean;
  gamepadName: string;
  lastRemotePacketAt: number;
  remoteOverrideActive: boolean;
}

export interface AircraftTelemetry {
  x: number;
  y: number; // altitude above sea level in meters
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitchDeg: number;
  rollDeg: number;
  headingDeg: number;
  iasKt: number;
  tasKt: number;
  gsKt: number;
  mach: number;
  altitudeFt: number;
  aglFt: number;
  verticalSpeedFpm: number;
  aoaDeg: number;
  gForce: number;
  n1Pct: [number, number, number, number];
  egtC: [number, number, number, number];
  fuelKg: number;
  fuelFlowKgH: number;
  fuelDumpRateKgH: number;
  gearPos: number; // 0 (up) to 1 (down)
  flapsDeg: number;
  spoilerPos: number; // 0 to 1
  onGround: boolean;
  onRunway: boolean;
  crashed: boolean;
  crashReason: string | null;
  brakingDecelMs2: number;
  touchdownFpm: number | null;
  lastLandingGrade: 'SUAVE' | 'FIRME' | 'DURO' | 'ACIDENTE' | null;
  phase: FlightPhase;
  // Navigation & ILS
  ilsLocDeviation: number; // -1 to +1 dots (-2.5 to +2.5 scale)
  ilsGsDeviation: number; // -1 to +1 dots
  ilsActiveRunway: '18' | '36' | null;
  dmeNm: number;
  vorRadialDeg: number;
  // Warnings
  warnings: {
    stall: boolean;
    overspeed: boolean;
    pullUp: boolean;
    gearUnsafe: boolean;
    lowFuel: boolean;
    icing: boolean;
    masterCaution: boolean;
    noPower: boolean;
  };
  distanceFlownNm: number;
  flightTimeSec: number;
}

export interface AtcMessage {
  id: string;
  timestamp: string;
  sender: 'TORRE' | 'PILOTO' | 'ATIS';
  channel: AtcChannel;
  text: string;
}

export interface AtcGuidance {
  clearanceState: 'NONE' | 'TAXI' | 'TAKEOFF' | 'VECTORS' | 'APPROACH' | 'LANDING' | 'GO_AROUND';
  targetRunway: '18' | '36';
  assignedHeadingDeg: number;
  assignedAltitudeFt: number;
  distanceToThresholdNm: number;
  instructionSummary: string;
}

export interface FlightLogSample {
  t: number; // elapsed flight seconds
  isoTime: string;
  lat: number;
  lon: number;
  altFt: number;
  aglFt: number;
  iasKt: number;
  gsKt: number;
  vsFpm: number;
  pitchDeg: number;
  rollDeg: number;
  headingDeg: number;
  throttlePct: number;
  n1AvgPct: number;
  flapsDeg: number;
  gearDown: boolean;
  gForce: number;
  windDirDeg: number;
  windSpdKt: number;
  onGround: boolean;
}

export interface FlightEvent {
  t: number;
  isoTime: string;
  type: 'ENGINE' | 'TAKEOFF' | 'GEAR' | 'FLAPS' | 'ATC' | 'AUTOPILOT' | 'WARNING' | 'TOUCHDOWN' | 'WEATHER' | 'CRASH' | 'FUEL';
  message: string;
}

export type GameScreenState = 'TITLE' | 'PLAYING' | 'PAUSED' | 'DEBRIEF';
