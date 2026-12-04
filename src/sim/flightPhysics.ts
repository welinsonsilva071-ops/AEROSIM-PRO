import { AIRPORT_INFO, REGIONAL_AIRPORTS, terrainHeightAt } from '../data/airport';
import type {
  AircraftSpec,
  AircraftTelemetry,
  AutopilotState,
  CockpitSwitches,
  ControlInputs,
  WeatherState,
} from '../types/sim';

const G = 9.80665;
const KT_TO_MS = 0.514444;
const MS_TO_KT = 1.94384;
const M_TO_FT = 3.28084;
const MS_TO_FPM = 196.8504;

export interface SimInternalState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  pitchRad: number;
  rollRad: number;
  headingRad: number;
  pitchRate: number;
  rollRate: number;
  yawRate: number;
  n1Pct: [number, number, number, number];
  egtC: [number, number, number, number];
  fuelKg: number;
  gearPos: number;
  flapsDeg: number;
  spoilerPos: number;
  onGround: boolean;
  wasOnGround: boolean;
  crashed: boolean;
  crashReason: string | null;
  touchdownFpm: number | null;
  lastLandingGrade: AircraftTelemetry['lastLandingGrade'];
  distanceFlownM: number;
  flightTimeSec: number;
  icingAccum: number;
  prevVy: number;
  gForce: number;
  apPitchTrim: number;
  apThrottleTrim: number;
}

export function createInitialSimState(spec: AircraftSpec, scenario: 'RUNWAY_18' | 'APPROACH_18' | 'APPROACH_36' = 'RUNWAY_18'): SimInternalState {
  const n1Idle = 22;
  if (scenario === 'APPROACH_18') {
    const startZ = -6200;
    const distFromAim = Math.abs(startZ - AIRPORT_INFO.rwy18AimPointZ);
    const altM = distFromAim * Math.tan((3.0 * Math.PI) / 180);
    const speedMs = (spec.vrSpeedKt + 24) * KT_TO_MS;
    return {
      x: 0,
      y: altM,
      z: startZ,
      vx: 0,
      vy: -speedMs * Math.sin((3.0 * Math.PI) / 180),
      vz: speedMs * Math.cos((3.0 * Math.PI) / 180),
      pitchRad: 0.045,
      rollRad: 0,
      headingRad: Math.PI, // 180 deg Southbound
      pitchRate: 0,
      rollRate: 0,
      yawRate: 0,
      n1Pct: [66, 66, 66, 66],
      egtC: [540, 540, 540, 540],
      fuelKg: spec.maxFuelKg * 0.55,
      gearPos: 1,
      flapsDeg: 20,
      spoilerPos: 0,
      onGround: false,
      wasOnGround: false,
      crashed: false,
      crashReason: null,
      touchdownFpm: null,
      lastLandingGrade: null,
      distanceFlownM: 0,
      flightTimeSec: 0,
      icingAccum: 0,
      prevVy: 0,
      gForce: 1.0,
      apPitchTrim: 0.035,
      apThrottleTrim: 0.55,
    };
  }
  if (scenario === 'APPROACH_36') {
    const startZ = 6200;
    const distFromAim = Math.abs(startZ - AIRPORT_INFO.rwy36AimPointZ);
    const altM = distFromAim * Math.tan((3.0 * Math.PI) / 180);
    const speedMs = (spec.vrSpeedKt + 24) * KT_TO_MS;
    return {
      x: 0,
      y: altM,
      z: startZ,
      vx: 0,
      vy: -speedMs * Math.sin((3.0 * Math.PI) / 180),
      vz: -speedMs * Math.cos((3.0 * Math.PI) / 180),
      pitchRad: 0.045,
      rollRad: 0,
      headingRad: 0, // 000 deg Northbound
      pitchRate: 0,
      rollRate: 0,
      yawRate: 0,
      n1Pct: [66, 66, 66, 66],
      egtC: [540, 540, 540, 540],
      fuelKg: spec.maxFuelKg * 0.55,
      gearPos: 1,
      flapsDeg: 20,
      spoilerPos: 0,
      onGround: false,
      wasOnGround: false,
      crashed: false,
      crashReason: null,
      touchdownFpm: null,
      lastLandingGrade: null,
      distanceFlownM: 0,
      flightTimeSec: 0,
      icingAccum: 0,
      prevVy: 0,
      gForce: 1.0,
      apPitchTrim: 0.035,
      apThrottleTrim: 0.55,
    };
  }

  // Default: Parked on Runway 18 threshold ready for departure
  return {
    x: 0,
    y: 0,
    z: -1440,
    vx: 0,
    vy: 0,
    vz: 0,
    pitchRad: 0,
    rollRad: 0,
    headingRad: Math.PI, // 180 deg facing South along RWY 18
    pitchRate: 0,
    rollRate: 0,
    yawRate: 0,
    n1Pct: [n1Idle, n1Idle, n1Idle, n1Idle],
    egtC: [410, 410, 410, 410],
    fuelKg: spec.maxFuelKg * 0.78,
    gearPos: 1,
    flapsDeg: 10,
    spoilerPos: 0,
    onGround: true,
    wasOnGround: true,
    crashed: false,
    crashReason: null,
    touchdownFpm: null,
    lastLandingGrade: null,
    distanceFlownM: 0,
    flightTimeSec: 0,
    icingAccum: 0,
    prevVy: 0,
    gForce: 1.0,
    apPitchTrim: 0.035,
    apThrottleTrim: 0.5,
  };
}

function wrapAngleRad(a: number): number {
  let res = a % (Math.PI * 2);
  if (res < 0) res += Math.PI * 2;
  return res;
}

function shortestAngleDiffDeg(target: number, current: number): number {
  let diff = ((target - current + 540) % 360) - 180;
  return diff;
}

export function stepFlightPhysics(
  state: SimInternalState,
  spec: AircraftSpec,
  switches: CockpitSwitches,
  autopilot: AutopilotState,
  inputs: ControlInputs,
  weather: WeatherState,
  dt: number,
  elapsedTime: number,
  assistedStability = true
): {
  telemetry: AircraftTelemetry;
  touchdownEvent?: { fpm: number; grade: AircraftTelemetry['lastLandingGrade']; onRunway: boolean };
  crashEvent?: { reason: string };
} {
  const safeDt = Math.min(Math.max(dt, 0.001), 0.05);
  state.flightTimeSec += safeDt;

  if (state.crashed) {
    const headingDeg = (wrapAngleRad(state.headingRad) * 180) / Math.PI;
    const altFt = state.y * M_TO_FT;
    return {
      telemetry: {
        x: state.x,
        y: state.y,
        z: state.z,
        vx: 0,
        vy: 0,
        vz: 0,
        pitchDeg: (state.pitchRad * 180) / Math.PI,
        rollDeg: (state.rollRad * 180) / Math.PI,
        headingDeg,
        iasKt: 0,
        tasKt: 0,
        gsKt: 0,
        mach: 0,
        altitudeFt: altFt,
        aglFt: 0,
        verticalSpeedFpm: 0,
        aoaDeg: 0,
        gForce: 1,
        n1Pct: [0, 0, 0, 0],
        egtC: [...state.egtC] as [number, number, number, number],
        fuelKg: state.fuelKg,
        fuelFlowKgH: 0,
        fuelDumpRateKgH: 0,
        gearPos: state.gearPos,
        flapsDeg: state.flapsDeg,
        spoilerPos: state.spoilerPos,
        onGround: true,
        onRunway: false,
        crashed: true,
        crashReason: state.crashReason,
        brakingDecelMs2: 0,
        touchdownFpm: state.touchdownFpm,
        lastLandingGrade: 'ACIDENTE',
        phase: 'PARKED',
        ilsLocDeviation: 0,
        ilsGsDeviation: 0,
        ilsActiveRunway: null,
        dmeNm: Math.hypot(state.x - 180, state.z) / 1852,
        vorRadialDeg: ((Math.atan2(state.x - 180, -state.z) * 180) / Math.PI + 360) % 360,
        warnings: {
          stall: false,
          overspeed: false,
          pullUp: false,
          gearUnsafe: false,
          lowFuel: true,
          icing: false,
          masterCaution: true,
          noPower: true,
        },
        distanceFlownNm: state.distanceFlownM / 1852,
        flightTimeSec: state.flightTimeSec,
      },
    };
  }

  // 1. Electrical & Engine Spool Dynamics
  const hasPower = switches.battery;
  const avionicsPowered = hasPower && switches.avionics;
  const targetFlapsDeg = [0, 10, 20, 30, 40][Math.max(0, Math.min(4, switches.flapsDetent))];
  state.flapsDeg += (targetFlapsDeg - state.flapsDeg) * Math.min(1, safeDt * 2.2);

  const gearTarget = spec.retractableGear ? (switches.gearDown ? 1 : 0) : 1;
  state.gearPos += (gearTarget - state.gearPos) * Math.min(1, safeDt * 0.75);

  const spoilerTarget = spec.hasSpoilers && (switches.spoilersDeployed || (state.onGround && switches.spoilersArmed && inputs.throttle < 0.15)) ? 1 : 0;
  state.spoilerPos += (spoilerTarget - state.spoilerPos) * Math.min(1, safeDt * 4.0);

  let activeEngines = 0;
  let totalThrustN = 0;
  let totalFuelFlowKgS = 0;

  // Autopilot Closed-Loop Autothrottle (syncs physical throttle lever smoothly)
  let effectiveThrottle = inputs.throttle;
  const airDensityRatio = Math.max(0.25, Math.exp(-state.y / 8500) * (288.15 / (273.15 + weather.temperatureC + 15 * 0.0065 * state.y)) * (weather.qnhHpa / 1013.25));
  const currentTasPre = Math.hypot(state.vx, state.vy, state.vz) * MS_TO_KT;
  const currentIasPre = currentTasPre * Math.sqrt(airDensityRatio);

  if (autopilot.master && autopilot.spdHold && avionicsPowered && !state.onGround) {
    // Match targetSpeedKt against displayed speed (TAS at altitude or IAS below 10,000ft)
    const refSpeedKt = state.y > 3000 ? currentTasPre : currentIasPre;
    const spdErr = autopilot.targetSpeedKt - refSpeedKt;
    state.apThrottleTrim = Math.max(0.08, Math.min(0.95, state.apThrottleTrim + spdErr * 0.0022 * safeDt));
    const apThr = Math.max(0.05, Math.min(1.0, state.apThrottleTrim + spdErr * 0.018));
    effectiveThrottle = apThr;
    inputs.throttle += (apThr - inputs.throttle) * Math.min(1, safeDt * 4.0);
  } else {
    state.apThrottleTrim = effectiveThrottle;
  }

  for (let i = 0; i < 4; i++) {
    if (i >= spec.engines) {
      state.n1Pct[i] = 0;
      state.egtC[i] = weather.temperatureC;
      continue;
    }
    const engCanRun =
      state.fuelKg > 0.5 &&
      switches.fuelValve[i] &&
      (switches.engineIgn[i] || (switches.apu && switches.battery));
    const targetN1 = engCanRun ? 22 + effectiveThrottle * 78 : 0;
    const spoolRate = spec.engineType === 'piston' ? 3.5 : 1.35;
    state.n1Pct[i] += (targetN1 - state.n1Pct[i]) * Math.min(1, safeDt * spoolRate);
    const targetEgt = engCanRun ? 380 + (state.n1Pct[i] / 100) * 490 - weather.temperatureC * 0.5 : weather.temperatureC + 15;
    state.egtC[i] += (targetEgt - state.egtC[i]) * Math.min(1, safeDt * 1.1);

    if (state.n1Pct[i] > 15) {
      activeEngines++;
      const thrustPerEng = (spec.maxThrustN / spec.engines) * Math.pow(state.n1Pct[i] / 100, 1.55) * Math.pow(airDensityRatio, 0.7);
      totalThrustN += thrustPerEng;
      totalFuelFlowKgS += (spec.fuelBurnKgPerSecMax / spec.engines) * (0.12 + 0.88 * Math.pow(state.n1Pct[i] / 100, 1.4));
    }
  }

  let fuelDumpRateKgS = 0;
  if (switches.fuelDumpActive && switches.battery && state.fuelKg > spec.maxFuelKg * 0.04) {
    fuelDumpRateKgS = spec.maxFuelKg * 0.016;
  }
  state.fuelKg = Math.max(0, state.fuelKg - (totalFuelFlowKgS + fuelDumpRateKgS) * safeDt);
  const totalMassKg = spec.massKg + state.fuelKg * 0.45;

  // Reverse thrust (on ground only)
  const reverserFactor = spec.hasReverseThrust && switches.reverserActive && state.onGround && activeEngines > 0 ? -0.45 : 1.0;
  const netThrustN = totalThrustN * reverserFactor;

  // 2. Wind & Atmospheric Calculations
  const gustWave = Math.sin(elapsedTime * 1.1) * 0.5 + Math.sin(elapsedTime * 2.7) * 0.5;
  const effWindKt = Math.max(0, weather.windSpeedKt + weather.gustKt * Math.max(0, gustWave));
  const effWindMs = effWindKt * KT_TO_MS;
  // Wind FROM windDirectionDeg pushes air TOWARD windDirectionDeg + 180
  const windToRad = ((weather.windDirectionDeg + 180) * Math.PI) / 180;
  const windVx = Math.sin(windToRad) * effWindMs;
  const windVz = -Math.cos(windToRad) * effWindMs;

  // Relative air velocity
  const relVx = state.vx - windVx;
  const relVy = state.vy;
  const relVz = state.vz - windVz;
  const tasMs = Math.hypot(relVx, relVy, relVz);
  const tasKt = tasMs * MS_TO_KT;
  const iasKt = tasKt * Math.sqrt(airDensityRatio);

  // Icing check
  const inIcingConditions = weather.temperatureC <= 2 && (weather.precipitation !== 'NONE' || (state.y * M_TO_FT > weather.cloudCeilingFt && weather.cloudCoverage > 0.6));
  if (inIcingConditions && !switches.antiIce && !state.onGround) {
    state.icingAccum = Math.min(1, state.icingAccum + safeDt * 0.03);
  } else {
    state.icingAccum = Math.max(0, state.icingAccum - safeDt * 0.08);
  }

  // 3. Navigation & ILS Guidance (evaluated before Autopilot)
  const headingDeg = (wrapAngleRad(state.headingRad) * 180) / Math.PI;
  const dmeM = Math.hypot(state.x - 180, state.z);
  const dmeNm = dmeM / 1852;
  const vorRadialDeg = ((Math.atan2(state.x - 180, -state.z) * 180) / Math.PI + 360) % 360;

  let ilsActiveRunway: '18' | '36' | null = null;
  if (Math.abs(switches.nav1FreqMhz - AIRPORT_INFO.ils18FreqMhz) < 0.08) ilsActiveRunway = '18';
  else if (Math.abs(switches.nav1FreqMhz - AIRPORT_INFO.ils36FreqMhz) < 0.08) ilsActiveRunway = '36';

  let ilsLocDeviation = 0;
  let ilsGsDeviation = 0;
  if (ilsActiveRunway === '18') {
    const distToAim = Math.max(150, AIRPORT_INFO.rwy18AimPointZ - state.z);
    // Localizer: lateral offset relative to RWY 18 centerline (x = 0, flying +Z)
    const locAngleDeg = (Math.atan2(-state.x, distToAim) * 180) / Math.PI;
    ilsLocDeviation = Math.max(-1.2, Math.min(1.2, locAngleDeg / 2.5));
    const idealAltM = Math.max(0, distToAim * Math.tan((3.0 * Math.PI) / 180));
    const gsAngleErrDeg = ((state.y - idealAltM) / distToAim) * (180 / Math.PI);
    ilsGsDeviation = Math.max(-1.2, Math.min(1.2, -gsAngleErrDeg / 0.7));
  } else if (ilsActiveRunway === '36') {
    const distToAim = Math.max(150, state.z - AIRPORT_INFO.rwy36AimPointZ);
    const locAngleDeg = (Math.atan2(state.x, distToAim) * 180) / Math.PI;
    ilsLocDeviation = Math.max(-1.2, Math.min(1.2, locAngleDeg / 2.5));
    const idealAltM = Math.max(0, distToAim * Math.tan((3.0 * Math.PI) / 180));
    const gsAngleErrDeg = ((state.y - idealAltM) / distToAim) * (180 / Math.PI);
    ilsGsDeviation = Math.max(-1.2, Math.min(1.2, -gsAngleErrDeg / 0.7));
  }

  // 4. Autopilot & Control Surface Inputs
  let cmdPitch = inputs.pitch + inputs.trimPitch;
  let cmdRoll = inputs.roll;
  let cmdYaw = inputs.yaw;

  const altFt = state.y * M_TO_FT;
  const vsFpm = state.vy * MS_TO_FPM;

  if (autopilot.master && avionicsPowered && !state.onGround) {
    const manualStick = Math.abs(inputs.pitch) > 0.42 || Math.abs(inputs.roll) > 0.42;
    if (!manualStick) {
      // Lateral AP (HDG / ILS Localizer Capture)
      let desiredHdg = autopilot.targetHeadingDeg;
      if (autopilot.aprMode && ilsActiveRunway) {
        const rwyHdg = ilsActiveRunway === '18' ? 180 : 0;
        const interceptAngle = Math.max(-35, Math.min(35, ilsLocDeviation * 32));
        desiredHdg = (rwyHdg + interceptAngle + 360) % 360;
        autopilot.locCaptured = Math.abs(ilsLocDeviation) < 0.85;
      } else {
        autopilot.locCaptured = false;
      }

      if (autopilot.hdgHold || (autopilot.aprMode && ilsActiveRunway)) {
        const hdgErr = shortestAngleDiffDeg(desiredHdg, headingDeg);
        const maxBankRad = autopilot.aprMode && ilsActiveRunway ? 0.36 : 0.48;
        const targetRollRad = Math.max(-maxBankRad, Math.min(maxBankRad, (hdgErr * 1.15 * Math.PI) / 180));
        const rollErr = targetRollRad - state.rollRad;
        cmdRoll = Math.max(-0.75, Math.min(0.75, rollErr * 2.8 - state.rollRate * 0.35));
      } else {
        // Wing leveler
        cmdRoll = Math.max(-0.5, Math.min(0.5, -state.rollRad * 2.1 - state.rollRate * 0.3));
      }

      // Vertical AP (ILS Glideslope / V/S Mode / ALT Hold with integral pitch trim)
      let targetVs = 0;
      const aglMNow = Math.max(0, state.y - Math.max(0, terrainHeightAt(state.x, state.z)));
      if (autopilot.aprMode && ilsActiveRunway && Math.abs(ilsGsDeviation) < 1.05) {
        autopilot.gsCaptured = true;
        if (aglMNow < 15) {
          // Autoland gentle flare
          targetVs = -160;
        } else {
          const nomGsFpm = -Math.max(420, iasKt * 5.25);
          targetVs = nomGsFpm + ilsGsDeviation * 620;
        }
      } else {
        autopilot.gsCaptured = false;
        const altErrFt = autopilot.targetAltitudeFt - altFt;
        if (autopilot.vsMode) {
          if (autopilot.altHold && Math.abs(altErrFt) < 240 && Math.sign(altErrFt) === Math.sign(autopilot.targetVsFpm)) {
            targetVs = Math.max(-1800, Math.min(1800, altErrFt * 2.4));
          } else {
            targetVs = autopilot.targetVsFpm;
          }
        } else if (autopilot.altHold) {
          targetVs = Math.max(-2200, Math.min(2200, altErrFt * 2.4));
        }
      }

      const vsErr = targetVs - vsFpm;
      // Integral pitch trim adapts automatically to any aircraft weight, flaps & airspeed!
      state.apPitchTrim = Math.max(-0.18, Math.min(0.24, state.apPitchTrim + vsErr * 0.000035 * safeDt));
      const desiredPitchRad = Math.max(-0.24, Math.min(0.28, state.apPitchTrim + vsErr * 0.00014));
      cmdPitch = Math.max(-0.78, Math.min(0.78, (desiredPitchRad - state.pitchRad) * 3.4 - state.pitchRate * 0.45));
    } else {
      state.apPitchTrim = state.pitchRad;
    }
  } else {
    state.apPitchTrim = Math.max(-0.12, Math.min(0.2, state.pitchRad));
  }

  // 5. Aircraft Local Axes
  const sinH = Math.sin(state.headingRad);
  const cosH = Math.cos(state.headingRad);
  const sinP = Math.sin(state.pitchRad);
  const cosP = Math.cos(state.pitchRad);

  // Forward unit vector in world
  const fwdX = sinH * cosP;
  const fwdY = sinP;
  const fwdZ = -cosH * cosP;

  // Speed along forward axis
  const forwardAirspeedMs = relVx * fwdX + relVy * fwdY + relVz * fwdZ;
  const controlAuthorityScale = Math.min(1, Math.max(0.15, iasKt / Math.max(45, spec.vrSpeedKt * 0.85)));

  // Aerodynamic Angle of Attack (AoA)
  let aoaRad = 0;
  if (tasMs > 8) {
    const horizAirspeed = Math.max(4, Math.hypot(relVx, relVz));
    const flightPathAngle = Math.atan2(relVy, horizAirspeed);
    aoaRad = state.pitchRad - flightPathAngle;
  }
  const aoaDeg = (aoaRad * 180) / Math.PI;

  // Turbulence perturbation in flight
  const turbScale = !state.onGround ? weather.turbulence * (0.4 + 0.6 * Math.min(1, iasKt / 200)) : 0;
  const turbPitch = Math.sin(elapsedTime * 3.9) * turbScale * 0.08;
  const turbRoll = Math.cos(elapsedTime * 4.7) * turbScale * 0.14;

  // Rotational kinematics
  if (state.onGround) {
    // Nose-wheel steering on ground
    const groundSpeedMs = Math.hypot(state.vx, state.vz);
    const steerInput = Math.abs(cmdYaw) > 0.05 ? cmdYaw : cmdRoll * 0.65;
    const steerRate = steerInput * Math.min(1, groundSpeedMs / 8) * 0.55;
    state.headingRad = wrapAngleRad(state.headingRad + steerRate * safeDt);

    // Rotation at VR (smooth nose-up authority when pulling yoke back)
    const canRotate = iasKt >= spec.vrSpeedKt * 0.65;
    const rotScale = canRotate ? Math.min(1, (iasKt - spec.vrSpeedKt * 0.62) / Math.max(12, spec.vrSpeedKt * 0.35)) : 0;
    const targetGroundPitch = canRotate ? Math.max(-0.02, cmdPitch * 0.28 * rotScale) : 0;
    state.pitchRad += (targetGroundPitch - state.pitchRad) * Math.min(1, safeDt * 4.5);
    state.rollRad += (0 - state.rollRad) * Math.min(1, safeDt * 6.0);
  } else {
    let targetRollRate: number;
    let targetPitchRate: number;

    if (assistedStability && !autopilot.master) {
      // Smooth Fly-By-Wire Attitude Demand: tilt/stick smoothly commands bank (±36°) & pitch (-16°..+22°)
      const maxBankRad = 0.62; // ~35.5 deg smooth coordinated turn limit
      const desiredRollRad = cmdRoll * maxBankRad;
      targetRollRate = (desiredRollRad - state.rollRad) * (1.85 + Math.min(1, spec.rollAuthority) * 0.45) + turbRoll * 0.6;

      const desiredPitchRad =
        Math.abs(cmdPitch) < 0.04
          ? state.vy < -1.5
            ? 0.075
            : 0.035
          : 0.035 + (cmdPitch > 0 ? cmdPitch * 0.36 : cmdPitch * 0.28);
      targetPitchRate = (desiredPitchRad - state.pitchRad) * 1.9 + turbPitch * 0.6;

      if (cmdPitch > 0 && aoaDeg > 13.5) {
        targetPitchRate *= Math.max(0.1, 1 - (aoaDeg - 13.5) * 0.22);
      }
    } else {
      targetRollRate = cmdRoll * spec.rollAuthority * 0.65 * controlAuthorityScale + turbRoll;
      targetPitchRate = cmdPitch * spec.pitchAuthority * 0.68 * Math.max(0.45, controlAuthorityScale) + turbPitch;
    }

    // Bank angle induces realistic turn rate (coordinated turn)
    const bankTurnRate = tasMs > 15 ? (G * Math.tan(Math.max(-0.95, Math.min(0.95, state.rollRad)))) / tasMs : 0;
    const targetYawRate = bankTurnRate + cmdYaw * spec.yawAuthority * 0.35;

    state.rollRate += (targetRollRate - state.rollRate) * Math.min(1, safeDt * 6.0);
    state.pitchRate += (targetPitchRate - state.pitchRate) * Math.min(1, safeDt * 5.5);
    state.yawRate += (targetYawRate - state.yawRate) * Math.min(1, safeDt * 4.5);

    state.rollRad = Math.max(-1.15, Math.min(1.15, state.rollRad + state.rollRate * safeDt));
    state.pitchRad = Math.max(-0.52, Math.min(0.52, state.pitchRad + state.pitchRate * safeDt));
    state.headingRad = wrapAngleRad(state.headingRad + state.yawRate * safeDt);
  }

  // 6. Lift, Drag, Weight, Ground Reaction Forces
  const rho = 1.225 * airDensityRatio;
  const qDyn = 0.5 * rho * Math.max(0, forwardAirspeedMs) * Math.max(0, forwardAirspeedMs);

  // Calibrate wing high-lift factor to aircraft's published Vr & mass so Vr rotation lifts cleanly
  const vrMs = spec.vrSpeedKt * KT_TO_MS;
  const nominalWeightN = (spec.massKg + spec.maxFuelKg * 0.35) * G;
  const refQ = 0.5 * 1.225 * vrMs * vrMs;
  const wingClCalibration = Math.max(1.0, Math.min(1.65, nominalWeightN / Math.max(1, refQ * spec.wingAreaM2 * 1.28)));

  const flapsFactor = state.flapsDeg / 40;
  const stallAoADeg = (assistedStability ? 19.5 : 16.5) - state.icingAccum * 3.0;
  // Positive AoA & positive pitch input produce crisp aerodynamic lift
  const effectiveAoA = Math.max(-6, aoaDeg + (state.onGround ? Math.max(0, cmdPitch) * 3.5 : 0));
  let cl = (0.30 + effectiveAoA * 0.095 + flapsFactor * 0.78 - state.spoilerPos * 0.35) * wingClCalibration;
  if (effectiveAoA > stallAoADeg) {
    const postStall = effectiveAoA - stallAoADeg;
    cl = Math.max(0.75 * wingClCalibration, cl - postStall * 0.048);
  }
  cl *= 1 - state.icingAccum * 0.18;

  // Ground effect boost when < 1 wingspan AGL
  const groundEffect = state.y < spec.wingspanM ? 1 + 0.18 * (1 - state.y / spec.wingspanM) : 1;
  const liftN = Math.max(0, qDyn * spec.wingAreaM2 * cl * groundEffect);

  const baseCd0 = spec.engineType === 'turbofan' ? (spec.vneSpeedKt > 700 ? 0.011 : 0.0135) : 0.022;
  const speedOfSoundPre = 340.29 * Math.sqrt(Math.max(0.6, (273.15 + weather.temperatureC) / 288.15));
  const machPre = tasMs / speedOfSoundPre;
  const waveCd =
    spec.engineType === 'turbofan' && machPre > 0.72
      ? Math.pow((machPre - 0.72) / 0.16, 2) * (spec.vneSpeedKt > 700 ? 0.004 : 0.024)
      : 0;
  const cd0 = baseCd0 + waveCd + flapsFactor * 0.045 + state.gearPos * (spec.retractableGear ? 0.018 : 0.01) + state.spoilerPos * 0.085 + state.icingAccum * 0.022;
  const cd = cd0 + (cl * cl) / (Math.PI * 8.2);
  const dragN = qDyn * spec.wingAreaM2 * cd;

  // Thrust vector
  const thrustFx = fwdX * netThrustN;
  const thrustFy = fwdY * netThrustN;
  const thrustFz = fwdZ * netThrustN;

  // Lift vector (tilted by bank angle & perpendicular to flight path roughly)
  const cosR = Math.cos(state.rollRad);
  const sinR = Math.sin(state.rollRad);
  // Right wing unit vector in horizontal plane
  const rightX = cosH;
  const rightZ = sinH;

  const liftFx = (rightX * sinR - fwdX * sinP * cosR) * liftN;
  const liftFy = cosR * cosP * liftN;
  const liftFz = (rightZ * sinR - fwdZ * sinP * cosR) * liftN;

  // Drag opposes relative air velocity
  let dragFx = 0;
  let dragFy = 0;
  let dragFz = 0;
  if (tasMs > 0.2) {
    dragFx = -(relVx / tasMs) * dragN;
    dragFy = -(relVy / tasMs) * dragN;
    dragFz = -(relVz / tasMs) * dragN;
  }

  let totalFx = thrustFx + liftFx + dragFx;
  let totalFy = thrustFy + liftFy + dragFy - totalMassKg * G;
  let totalFz = thrustFz + liftFz + dragFz;

  // Weather runway condition friction (check main SBAS runway + all regional airports)
  const runwayWetFactor = weather.precipitation === 'SNOW' ? 0.45 : weather.precipitation !== 'NONE' ? 0.72 : 1.0;
  const onMainRunway =
    Math.abs(state.x) <= AIRPORT_INFO.runwayWidthM / 2 + 4 &&
    state.z >= AIRPORT_INFO.rwy18ThresholdZ - 40 &&
    state.z <= AIRPORT_INFO.rwy36ThresholdZ + 40;
  const onRegionalRunway = REGIONAL_AIRPORTS.some(
    (ap) =>
      Math.abs(state.x - ap.x) <= ap.runwayWidthM / 2 + 4 &&
      Math.abs(state.z - ap.z) <= ap.runwayLengthM / 2 + 30
  );
  const onRunway = onMainRunway || onRegionalRunway;

  let brakingDecelMs2 = 0;
  if (state.onGround) {
    // Align ground velocity smoothly toward nose (tire lateral grip)
    const groundSpd = Math.hypot(state.vx, state.vz);
    if (groundSpd > 0.1) {
      const noseDirX = sinH;
      const noseDirZ = -cosH;
      const dotFwd = state.vx * noseDirX + state.vz * noseDirZ;
      const targetVx = noseDirX * dotFwd;
      const targetVz = noseDirZ * dotFwd;
      const grip = Math.min(1, safeDt * 7.5 * runwayWetFactor);
      state.vx += (targetVx - state.vx) * grip;
      state.vz += (targetVz - state.vz) * grip;
    }

    // Rolling resistance + wheel brakes / autobrake / parking brake
    const baseMu = onRunway ? 0.018 : 0.085; // grass has higher rolling resistance
    let brakeMu = 0;
    if (switches.parkingBrake && groundSpd < 15) brakeMu = 0.55;
    else if (inputs.brake) brakeMu = 0.48;
    else if (switches.autobrake !== 'OFF' && inputs.throttle < 0.12 && groundSpd > 6) {
      brakeMu = switches.autobrake === 'MAX' ? 0.45 : switches.autobrake === 'MED' ? 0.30 : 0.18;
    }
    const effectiveMu = (baseMu + brakeMu) * runwayWetFactor;
    const normalForceN = Math.max(0, totalMassKg * G - liftN);
    const frictionN = normalForceN * effectiveMu;
    if (groundSpd > 0.05) {
      brakingDecelMs2 = frictionN / totalMassKg;
      totalFx -= (state.vx / groundSpd) * frictionN;
      totalFz -= (state.vz / groundSpd) * frictionN;
    }

    // Keep on ground unless lift exceeds weight and nose pitched up
    if (totalFy < 0) {
      totalFy = 0;
      if (state.vy < 0) state.vy = 0;
    }
  }

  // Integrate acceleration
  const ax = totalFx / totalMassKg;
  const ay = totalFy / totalMassKg;
  const az = totalFz / totalMassKg;

  state.vx += ax * safeDt;
  state.vy += ay * safeDt;
  state.vz += az * safeDt;

  // Parking brake full hold at low speed
  if (state.onGround && switches.parkingBrake && Math.hypot(state.vx, state.vz) < 2.0 && netThrustN < totalMassKg * 2.2) {
    state.vx = 0;
    state.vz = 0;
  }

  const prevX = state.x;
  const prevZ = state.z;
  state.x += state.vx * safeDt;
  state.y += state.vy * safeDt;
  state.z += state.vz * safeDt;

  // G-force calculation
  const instAccelY = (state.vy - state.prevVy) / safeDt;
  state.prevVy = state.vy;
  state.gForce = state.gForce * 0.85 + ((instAccelY + G) / G) * 0.15;

  // Ground & Terrain Collision + Touchdown / Crash Explosion Detection
  state.wasOnGround = state.onGround;
  let touchdownEvent: { fpm: number; grade: AircraftTelemetry['lastLandingGrade']; onRunway: boolean } | undefined;
  let crashEvent: { reason: string } | undefined;

  const terrainY = terrainHeightAt(state.x, state.z);
  const groundSurfaceY = onRunway ? 0 : Math.max(-0.2, terrainY);
  const aglMeters = Math.max(0, state.y - groundSurfaceY);

  if (state.y <= groundSurfaceY + 0.04) {
    const horizSpd = Math.hypot(state.vx, state.vz);
    const impactFpm = Math.abs(state.vy * MS_TO_FPM);
    let reason: string | null = null;

    if (!state.wasOnGround) {
      if (groundSurfaceY > 5.0) {
        reason = 'Colisão contra terreno montanhoso';
      } else if (state.vy < -7.5) {
        reason = `Impacto violento no solo (${Math.round(impactFpm)} fpm)`;
      } else if (!switches.gearDown && spec.retractableGear && horizSpd > 15) {
        reason = 'Pouso sem trem de pouso baixado';
      } else if (Math.abs(state.rollRad) > 0.65 || state.pitchRad < -0.26 || Math.abs(state.pitchRad) > 0.65) {
        reason = 'Impacto com atitude crítica de asa ou nariz';
      }
    } else if (groundSurfaceY > state.y + 3.0 && horizSpd > 15) {
      reason = 'Colisão contra encosta montanhosa em alta velocidade';
    }

    if (reason) {
      state.crashed = true;
      state.crashReason = reason;
      state.touchdownFpm = impactFpm;
      state.lastLandingGrade = 'ACIDENTE';
      state.y = Math.max(0, groundSurfaceY);
      state.vx = 0;
      state.vy = 0;
      state.vz = 0;
      state.n1Pct = [0, 0, 0, 0];
      crashEvent = { reason };
    } else {
      if (!state.wasOnGround && state.vy < -0.3) {
        state.touchdownFpm = impactFpm;
        const grade: AircraftTelemetry['lastLandingGrade'] =
          impactFpm < 180 ? 'SUAVE' : impactFpm < 360 ? 'FIRME' : impactFpm < 650 ? 'DURO' : 'ACIDENTE';
        state.lastLandingGrade = grade;
        touchdownEvent = { fpm: Math.round(impactFpm), grade, onRunway };
      }
      state.y = groundSurfaceY;
      state.vy = Math.max(0, state.vy);
      state.onGround = true;
      state.rollRad *= 0.85;
    }
  } else {
    state.onGround = false;
  }

  state.distanceFlownM += Math.hypot(state.x - prevX, state.z - prevZ);

  // Derived telemetry
  const gsKt = Math.hypot(state.vx, state.vz) * MS_TO_KT;
  const speedOfSoundMs = 340.29 * Math.sqrt(Math.max(0.6, (273.15 + weather.temperatureC) / 288.15));
  const mach = tasMs / speedOfSoundMs;
  const effectiveStallKt = spec.stallSpeedCleanKt - (spec.stallSpeedCleanKt - spec.stallSpeedFlapsKt) * flapsFactor;

  const stallWarn = !state.onGround && (iasKt < effectiveStallKt * 1.08 || aoaDeg > stallAoADeg - 1.5);
  const overspeedWarn = iasKt > spec.vneSpeedKt || (state.flapsDeg > 12 && iasKt > spec.vfeSpeedKt);
  const pullUpWarn = !state.onGround && !state.crashed && aglMeters * M_TO_FT < 650 && vsFpm < -1300 && !switches.gearDown;
  const gearUnsafeWarn = !state.onGround && !state.crashed && aglMeters * M_TO_FT < 550 && vsFpm < -350 && !switches.gearDown && spec.retractableGear;
  const lowFuelWarn = state.fuelKg < spec.maxFuelKg * 0.1;
  const icingWarn = state.icingAccum > 0.25;
  const masterCaution = (stallWarn || overspeedWarn || pullUpWarn || gearUnsafeWarn || lowFuelWarn || icingWarn) && !switches.masterCautionAck;

  let phase: AircraftTelemetry['phase'] = 'CRUISE';
  if (state.onGround) {
    if (gsKt < 4) phase = 'PARKED';
    else if (state.touchdownFpm !== null && gsKt > 12) phase = 'ROLLOUT';
    else if ((onRunway || gsKt > 32) && effectiveThrottle > 0.65) phase = 'TAKEOFF_ROLL';
    else phase = 'TAXI';
  } else if (altFt < 1500 && vsFpm > 250) {
    phase = 'CLIMB';
  } else if (altFt < 3000 && vsFpm < -250) {
    phase = altFt < 400 ? 'LANDING' : 'APPROACH';
  } else if (vsFpm > 350) {
    phase = 'CLIMB';
  }

  return {
    telemetry: {
      x: state.x,
      y: state.y,
      z: state.z,
      vx: state.vx,
      vy: state.vy,
      vz: state.vz,
      pitchDeg: (state.pitchRad * 180) / Math.PI,
      rollDeg: (state.rollRad * 180) / Math.PI,
      headingDeg,
      iasKt,
      tasKt,
      gsKt,
      mach,
      altitudeFt: altFt,
      aglFt: aglMeters * M_TO_FT,
      verticalSpeedFpm: vsFpm,
      aoaDeg,
      gForce: state.gForce,
      n1Pct: [...state.n1Pct] as [number, number, number, number],
      egtC: [...state.egtC] as [number, number, number, number],
      fuelKg: state.fuelKg,
      fuelFlowKgH: totalFuelFlowKgS * 3600,
      fuelDumpRateKgH: fuelDumpRateKgS * 3600,
      gearPos: state.gearPos,
      flapsDeg: state.flapsDeg,
      spoilerPos: state.spoilerPos,
      onGround: state.onGround,
      onRunway,
      crashed: state.crashed,
      crashReason: state.crashReason,
      brakingDecelMs2,
      touchdownFpm: state.touchdownFpm,
      lastLandingGrade: state.lastLandingGrade,
      phase,
      ilsLocDeviation,
      ilsGsDeviation,
      ilsActiveRunway,
      dmeNm,
      vorRadialDeg,
      warnings: {
        stall: stallWarn,
        overspeed: overspeedWarn,
        pullUp: pullUpWarn,
        gearUnsafe: gearUnsafeWarn,
        lowFuel: lowFuelWarn,
        icing: icingWarn,
        masterCaution,
        noPower: !avionicsPowered,
      },
      distanceFlownNm: state.distanceFlownM / 1852,
      flightTimeSec: state.flightTimeSec,
    },
    touchdownEvent,
    crashEvent,
  };
}
