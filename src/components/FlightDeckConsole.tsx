import React, { useRef } from 'react';
import {
  Compass,
  Droplets,
  Lightbulb,
  PlaneLanding,
  RotateCcw,
  Smartphone,
} from 'lucide-react';
import type { DeviceTiltState } from '../hooks/useDeviceTilt';
import type {
  AircraftSpec,
  AircraftTelemetry,
  AutopilotState,
  CockpitSwitches,
  ControlInputs,
} from '../types/sim';

interface FlightDeckConsoleProps {
  spec: AircraftSpec;
  telemetry: AircraftTelemetry;
  switches: CockpitSwitches;
  autopilot: AutopilotState;
  inputs: ControlInputs;
  assistedFlight: boolean;
  tilt: DeviceTiltState;
  compactLandscape?: boolean;
  rotatedLandscape?: boolean;
  onToggleAssistedFlight: () => void;
  onSetThrottle: (val: number) => void;
  onSetStick: (patch: Partial<ControlInputs>) => void;
  onUpdateSwitches: (patch: Partial<CockpitSwitches>) => void;
  onUpdateAutopilot: (patch: Partial<AutopilotState>) => void;
  onLevelWings: () => void;
}

const FLAP_LABELS = ['UP', '10°', '20°', '30°', 'FULL'] as const;

export const FlightDeckConsole: React.FC<FlightDeckConsoleProps> = ({
  spec,
  telemetry,
  switches,
  autopilot,
  inputs,
  assistedFlight,
  tilt,
  compactLandscape = false,
  rotatedLandscape = false,
  onToggleAssistedFlight,
  onSetThrottle,
  onSetStick,
  onUpdateSwitches,
  onUpdateAutopilot,
  onLevelWings,
}) => {
  const throttleTrackRef = useRef<HTMLDivElement | null>(null);
  const flapsTrackRef = useRef<HTMLDivElement | null>(null);
  const yokePadRef = useRef<HTMLDivElement | null>(null);
  const throttleDragging = useRef(false);
  const flapsDragging = useRef(false);
  const yokeDragging = useRef(false);

  const updateThrottleFromPointer = (clientX: number, clientY: number) => {
    const el = throttleTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const norm = rotatedLandscape
      ? (clientX - rect.left) / Math.max(1, rect.width)
      : 1 - (clientY - rect.top) / Math.max(1, rect.height);
    onSetThrottle(Math.max(0, Math.min(1, norm)));
  };

  const updateFlapsFromPointer = (clientX: number, clientY: number) => {
    const el = flapsTrackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    // Top of gate = UP (detent 0), Bottom of gate = FULL (detent 4)
    const rawNorm = rotatedLandscape
      ? (rect.right - clientX) / Math.max(1, rect.width)
      : (clientY - rect.top) / Math.max(1, rect.height);
    const norm = Math.max(0, Math.min(1, rawNorm));
    const detent = Math.round(norm * 4);
    if (detent !== switches.flapsDetent) {
      onUpdateSwitches({ flapsDetent: detent });
    }
  };

  const updateYokeFromPointer = (clientX: number, clientY: number) => {
    const el = yokePadRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const normX = rotatedLandscape
      ? (clientY - rect.top) / Math.max(1, rect.height)
      : (clientX - rect.left) / Math.max(1, rect.width);
    const normY = rotatedLandscape
      ? (rect.right - clientX) / Math.max(1, rect.width)
      : (clientY - rect.top) / Math.max(1, rect.height);
    const rx = Math.max(-1, Math.min(1, normX * 2 - 1));
    const py = Math.max(-1, Math.min(1, -(normY * 2 - 1)));
    onSetStick({ roll: rx, pitch: py });
  };

  const throttlePct = Math.round(inputs.throttle * 100);
  const avgN1 = telemetry.n1Pct.slice(0, spec.engines).reduce((a, b) => a + b, 0) / spec.engines;
  const pitchOffsetPx = Math.max(-24, Math.min(24, telemetry.pitchDeg * 1.3));
  const powered = switches.battery && switches.avionics;
  const fuelPct = Math.max(0, Math.min(100, Math.round((telemetry.fuelKg / spec.maxFuelKg) * 100)));
  const minApSpeedKt = Math.max(55, Math.round(spec.stallSpeedCleanKt * 1.15));
  const maxApSpeedKt = Math.round(spec.vneSpeedKt * 0.92);
  const speedStepKt = Math.max(8, Math.round(spec.vneSpeedKt * 0.04));

  const handleToggleApMaster = () => {
    const nextMaster = !autopilot.master;
    if (nextMaster) {
      onUpdateAutopilot({
        master: true,
        targetHeadingDeg: autopilot.hdgHold
          ? autopilot.targetHeadingDeg
          : (Math.round(telemetry.headingDeg) + 360) % 360,
        targetAltitudeFt: autopilot.altHold
          ? autopilot.targetAltitudeFt
          : Math.max(500, Math.round(telemetry.altitudeFt / 500) * 500),
      });
    } else {
      onUpdateAutopilot({ master: false });
    }
  };

  return (
    <div
      className={`shrink-0 w-full flex flex-col bg-gradient-to-b from-[#1a2230] via-[#0e141f] to-[#070a10] border-t-2 border-slate-500/70 select-none text-slate-100 shadow-[0_-10px_28px_rgba(0,0,0,0.75)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] ${
        compactLandscape ? 'h-[46%] max-h-[178px] overflow-hidden' : ''
      }`}
    >
      {/* SOPHISTICATED GLARESHIELD MCP BAR (AUTOPILOT, LIGHTS & FUEL JETTISON) */}
      <div
        className={`shrink-0 flex items-center justify-between gap-1 px-2 sm:px-3 bg-gradient-to-r from-[#101723] via-[#172031] to-[#101723] border-b border-slate-700/90 font-mono-tech overflow-x-auto no-scrollbar ${
          compactLandscape ? 'h-7 py-0.5 text-[9px]' : 'py-1.5 text-[10px]'
        }`}
      >
        {/* Autopilot MCP Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleToggleApMaster}
            className={`px-2 py-1 rounded border font-bold tracking-wider transition-colors whitespace-nowrap ${
              autopilot.master
                ? 'bg-purple-600/40 border-purple-400 text-purple-100 shadow-[0_0_8px_rgba(168,85,247,0.45)]'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-purple-400'
            }`}
            title="Ativar / Desativar Piloto Automático"
          >
            AP {autopilot.master ? 'ON' : 'OFF'}
          </button>

          {/* HDG Selector */}
          <div className="flex items-center rounded border border-slate-700 bg-slate-950/90 overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() =>
                onUpdateAutopilot({ targetHeadingDeg: (autopilot.targetHeadingDeg + 350) % 360 })
              }
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-400"
              title="Diminuir Proa (-10°)"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => onUpdateAutopilot({ hdgHold: !autopilot.hdgHold })}
              className={`px-1.5 py-1 font-semibold whitespace-nowrap ${
                autopilot.hdgHold ? 'text-purple-300' : 'text-slate-400'
              }`}
              title="Manter Proa (HDG)"
            >
              HDG {String(autopilot.targetHeadingDeg).padStart(3, '0')}°
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateAutopilot({ targetHeadingDeg: (autopilot.targetHeadingDeg + 10) % 360 })
              }
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-400"
              title="Aumentar Proa (+10°)"
            >
              +
            </button>
          </div>

          {/* ALT Selector */}
          <div className="flex items-center rounded border border-slate-700 bg-slate-950/90 overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() =>
                onUpdateAutopilot({
                  targetAltitudeFt: Math.max(500, autopilot.targetAltitudeFt - 500),
                })
              }
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-400"
              title="Reduzir Altitude Alvo (-500 ft)"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => onUpdateAutopilot({ altHold: !autopilot.altHold })}
              className={`px-1.5 py-1 font-semibold whitespace-nowrap ${
                autopilot.altHold ? 'text-emerald-300' : 'text-slate-400'
              }`}
              title="Manter Altitude (ALT)"
            >
              ALT {autopilot.targetAltitudeFt}
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateAutopilot({
                  targetAltitudeFt: Math.min(35000, autopilot.targetAltitudeFt + 500),
                })
              }
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-400"
              title="Aumentar Altitude Alvo (+500 ft)"
            >
              +
            </button>
          </div>

          {/* V/S Selector */}
          <div className="flex items-center rounded border border-slate-700 bg-slate-950/90 overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() =>
                onUpdateAutopilot({
                  vsMode: true,
                  targetVsFpm: Math.max(-3000, autopilot.targetVsFpm - 300),
                })
              }
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-400"
              title="Reduzir Razão de Subida/Descida (-300 fpm)"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => onUpdateAutopilot({ vsMode: !autopilot.vsMode })}
              className={`px-1.5 py-1 font-semibold whitespace-nowrap ${
                autopilot.vsMode ? 'text-amber-300' : 'text-slate-400'
              }`}
              title="Modo Velocidade Vertical (V/S)"
            >
              V/S {autopilot.targetVsFpm >= 0 ? `+${autopilot.targetVsFpm}` : autopilot.targetVsFpm}
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateAutopilot({
                  vsMode: true,
                  targetVsFpm: Math.min(3500, autopilot.targetVsFpm + 300),
                })
              }
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-400"
              title="Aumentar Razão de Subida (+300 fpm)"
            >
              +
            </button>
          </div>

          {/* SPD Autothrottle Selector */}
          <div className="flex items-center rounded border border-slate-700 bg-slate-950/90 overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() =>
                onUpdateAutopilot({
                  spdHold: true,
                  targetSpeedKt: Math.max(minApSpeedKt, autopilot.targetSpeedKt - speedStepKt),
                })
              }
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-400"
              title="Reduzir Velocidade Alvo"
            >
              -
            </button>
            <button
              type="button"
              onClick={() => onUpdateAutopilot({ spdHold: !autopilot.spdHold })}
              className={`px-1.5 py-1 font-semibold whitespace-nowrap ${
                autopilot.spdHold ? 'text-sky-300' : 'text-slate-400'
              }`}
              title="Autothrottle (SPD)"
            >
              SPD {Math.round(autopilot.targetSpeedKt * 1.852)}
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdateAutopilot({
                  spdHold: true,
                  targetSpeedKt: Math.min(maxApSpeedKt, autopilot.targetSpeedKt + speedStepKt),
                })
              }
              className="px-1.5 py-1 hover:bg-slate-800 text-slate-400"
              title="Aumentar Velocidade Alvo"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={() => onUpdateAutopilot({ aprMode: !autopilot.aprMode, master: true })}
            className={`px-1.5 py-1 rounded border font-semibold whitespace-nowrap ${
              autopilot.aprMode
                ? autopilot.locCaptured
                  ? 'bg-emerald-500/30 border-emerald-400 text-emerald-200'
                  : 'bg-cyan-500/30 border-cyan-400 text-cyan-200'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
            title="Captura Automática de Pouso ILS"
          >
            {autopilot.aprMode && autopilot.locCaptured ? 'ILS CAP' : 'ILS'}
          </button>
        </div>

        {/* Aviation Lights Bar + Fuel Jettison Switch */}
        <div className="flex items-center gap-1 shrink-0">
          <Lightbulb className="w-3.5 h-3.5 text-amber-300 hidden md:block" />
          <button
            type="button"
            onClick={() => onUpdateSwitches({ navLights: !switches.navLights })}
            className={`px-1.5 py-1 rounded border font-semibold ${
              switches.navLights
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200'
                : 'bg-slate-900 border-slate-700 text-slate-500'
            }`}
            title="Luzes de Navegação (Asas)"
          >
            NAV
          </button>
          <button
            type="button"
            onClick={() => onUpdateSwitches({ beaconLights: !switches.beaconLights })}
            className={`px-1.5 py-1 rounded border font-semibold ${
              switches.beaconLights
                ? 'bg-red-500/25 border-red-400 text-red-200'
                : 'bg-slate-900 border-slate-700 text-slate-500'
            }`}
            title="Luz Anticolisão Vermelha (Beacon)"
          >
            BCN
          </button>
          <button
            type="button"
            onClick={() => onUpdateSwitches({ strobeLights: !switches.strobeLights })}
            className={`px-1.5 py-1 rounded border font-semibold ${
              switches.strobeLights
                ? 'bg-sky-500/25 border-sky-300 text-sky-100'
                : 'bg-slate-900 border-slate-700 text-slate-500'
            }`}
            title="Luzes Estroboscópicas"
          >
            STRB
          </button>
          <button
            type="button"
            onClick={() => onUpdateSwitches({ landingLights: !switches.landingLights })}
            className={`px-1.5 py-1 rounded border font-semibold ${
              switches.landingLights
                ? 'bg-amber-400/30 border-amber-300 text-amber-100'
                : 'bg-slate-900 border-slate-700 text-slate-500'
            }`}
            title="Faróis de Pouso"
          >
            FAROL
          </button>

          <span className="text-slate-700 mx-0.5">|</span>

          <button
            type="button"
            onClick={() => onUpdateSwitches({ fuelDumpActive: !switches.fuelDumpActive })}
            className={`px-2 py-1 rounded border font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
              switches.fuelDumpActive
                ? 'bg-red-600/45 border-red-400 text-red-100'
                : 'bg-slate-900 border-slate-700 text-amber-300 hover:border-red-400'
            }`}
            title="Despejar Combustível em Voo (Aliviar Peso)"
          >
            <Droplets className="w-3 h-3 shrink-0" />
            <span>{switches.fuelDumpActive ? 'DESPEJANDO' : 'DESPEJAR'}</span>
            <span className="text-slate-300">{fuelPct}%</span>
          </button>
        </div>
      </div>

      {/* Main Fixed 3-Zone Cockpit Dashboard: [Potência + Manete Flaps] [Instrumentos & Funções] [Manche Fixo] */}
      <div
        className={`grid items-stretch ${
          compactLandscape
            ? 'flex-1 min-h-0 grid-cols-[172px_1fr_174px] gap-1 px-1.5 py-1'
            : 'grid-cols-[124px_1fr_104px] sm:grid-cols-[248px_1fr_220px] lg:grid-cols-[310px_1fr_270px] gap-1.5 sm:gap-3 px-1.5 sm:px-4 py-1.5 sm:py-2'
        }`}
      >
        {/* LEFT PEDESTAL ZONE: MANETE DE POTÊNCIA + MANETE DE FLAPS */}
        <div
          className={`bg-[#080c13] border border-slate-700/90 rounded-lg flex items-stretch min-h-0 shadow-inner ${
            compactLandscape ? 'p-1 gap-1 h-full' : 'p-1.5 sm:p-2 gap-1.5 sm:gap-2'
          }`}
        >
          {/* Throttle Lever */}
          <div className="flex flex-col items-center justify-between flex-1 min-w-0 min-h-0">
            <div className="shrink-0 text-[9px] sm:text-[10px] font-mono-tech text-amber-300 font-semibold tracking-tight text-center whitespace-nowrap leading-none">
              POT {throttlePct}%
            </div>

            <div className="flex items-center justify-center gap-1 py-1 flex-1 min-h-0 w-full">
              {!compactLandscape && (
                <div className="hidden sm:flex flex-col justify-between h-28 text-[8px] font-mono-tech text-slate-400 text-right pr-0.5">
                  <span className="text-red-400 font-bold">TOGA</span>
                  <span className="text-amber-300">FLX</span>
                  <span className="text-sky-300">CLB</span>
                  <span>IDLE</span>
                </div>
              )}

              <div
                ref={throttleTrackRef}
                onPointerDown={(e) => {
                  throttleDragging.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateThrottleFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (throttleDragging.current) updateThrottleFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={() => {
                  throttleDragging.current = false;
                }}
                onPointerCancel={() => {
                  throttleDragging.current = false;
                }}
                className={`relative rounded-md bg-slate-950 border border-slate-600 cursor-ns-resize touch-none flex justify-center overflow-visible ${
                  compactLandscape ? 'w-9 h-full max-h-[70px]' : 'w-10 sm:w-11 h-24 sm:h-28'
                }`}
              >
                <div className="w-1 h-full bg-slate-800 mx-0.5 rounded" />
                {spec.engines > 1 && <div className="w-1 h-full bg-slate-800 mx-0.5 rounded" />}

                <div className="absolute inset-x-1 top-[12%] h-px bg-red-500/40 pointer-events-none" />
                <div className="absolute inset-x-1 top-[38%] h-px bg-sky-500/40 pointer-events-none" />
                <div className="absolute inset-x-1 top-[68%] h-px bg-slate-700 pointer-events-none" />

                <div
                  className={`absolute -left-1.5 -right-1.5 rounded bg-gradient-to-b from-slate-100 via-slate-300 to-slate-500 border-2 border-slate-950 shadow-lg flex items-center justify-center pointer-events-none ${
                    compactLandscape ? 'h-3.5 -mb-[7px]' : 'h-6 sm:h-7 -mb-3 sm:-mb-3.5'
                  }`}
                  style={{ bottom: `${throttlePct}%` }}
                >
                  <div className="w-6 h-1 bg-slate-900 rounded" />
                </div>
              </div>
            </div>

            <div className="shrink-0 grid grid-cols-2 gap-0.5 w-full font-mono-tech text-[9px]">
              <button
                type="button"
                onClick={() => onSetThrottle(1)}
                className={`rounded border font-bold touch-manipulation leading-none ${
                  compactLandscape ? 'h-5' : 'min-h-[26px] sm:min-h-[30px]'
                } ${
                  throttlePct >= 95
                    ? 'bg-amber-500 text-slate-950 border-amber-300'
                    : 'bg-slate-900 border-slate-700 text-amber-300'
                }`}
              >
                100
              </button>
              <button
                type="button"
                onClick={() => onSetThrottle(0)}
                className={`rounded border font-bold touch-manipulation leading-none ${
                  compactLandscape ? 'h-5' : 'min-h-[26px] sm:min-h-[30px]'
                } ${
                  throttlePct <= 5
                    ? 'bg-slate-700 text-white border-slate-400'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                IDLE
              </button>
            </div>
          </div>

          {/* Physical Gated Flaps Lever (Manete de Flaps - Drag Detents UP..FULL) */}
          <div className="flex flex-col items-center justify-between flex-1 min-w-0 min-h-0 border-l border-slate-800/90 pl-1">
            <div className="shrink-0 text-[9px] sm:text-[10px] font-mono-tech text-sky-300 font-semibold tracking-tight text-center whitespace-nowrap leading-none">
              FLAPS
            </div>

            <div className="flex items-center justify-center gap-1 py-1 flex-1 min-h-0 w-full">
              <div
                className={`flex flex-col justify-between text-[8px] font-mono-tech text-slate-400 text-right leading-none ${
                  compactLandscape ? 'h-full max-h-[70px]' : 'h-24 sm:h-28'
                }`}
              >
                <span className={switches.flapsDetent === 0 ? 'text-emerald-300 font-bold' : ''}>UP</span>
                <span className={switches.flapsDetent === 1 ? 'text-amber-300 font-bold' : ''}>10</span>
                <span className={switches.flapsDetent === 2 ? 'text-amber-300 font-bold' : ''}>20</span>
                <span className={switches.flapsDetent === 3 ? 'text-amber-300 font-bold' : ''}>30</span>
                <span className={switches.flapsDetent === 4 ? 'text-amber-300 font-bold' : ''}>F</span>
              </div>

              <div
                ref={flapsTrackRef}
                onPointerDown={(e) => {
                  flapsDragging.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  updateFlapsFromPointer(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (flapsDragging.current) updateFlapsFromPointer(e.clientX, e.clientY);
                }}
                onPointerUp={() => {
                  flapsDragging.current = false;
                }}
                onPointerCancel={() => {
                  flapsDragging.current = false;
                }}
                className={`relative rounded-md bg-slate-950 border border-slate-600 cursor-ns-resize touch-none flex justify-center overflow-visible ${
                  compactLandscape ? 'w-7 h-full max-h-[70px]' : 'w-8 sm:w-9 h-24 sm:h-28'
                }`}
                title="Arraste a Manete de Flaps (UP até FULL)"
              >
                {/* Slotted Flaps Gate */}
                <div className="w-1.5 h-full bg-slate-800 rounded" />

                {/* 5 Notched Detent Ticks */}
                {[0, 1, 2, 3, 4].map((d) => (
                  <div
                    key={d}
                    className={`absolute inset-x-1 h-0.5 pointer-events-none ${
                      switches.flapsDetent === d ? 'bg-amber-400/90' : 'bg-slate-600/70'
                    }`}
                    style={{ top: `${d * 25}%` }}
                  />
                ))}

                {/* White/Amber Physical Flaps Handle */}
                <div
                  className={`absolute -left-1.5 -right-1.5 rounded bg-gradient-to-b from-white via-slate-200 to-slate-400 border-2 border-slate-950 shadow-lg flex items-center justify-center pointer-events-none transition-[top] duration-75 ${
                    compactLandscape ? 'h-3.5 -mt-[7px]' : 'h-5 -mt-2.5'
                  }`}
                  style={{ top: `${switches.flapsDetent * 25}%` }}
                >
                  <div className="w-4 h-1 bg-amber-600 rounded" />
                </div>
              </div>
            </div>

            <div className="shrink-0 w-full h-5 flex items-center justify-center font-mono-tech text-[9px] font-bold text-amber-300 bg-slate-900/90 border border-slate-700/80 rounded truncate">
              {FLAP_LABELS[switches.flapsDetent] ?? 'UP'}
            </div>
          </div>

          {/* Desktop / Tablet extra Reverse & Brake Column (Hidden in compact phone landscape to avoid bloat) */}
          {!compactLandscape && (
            <div className="hidden sm:flex flex-col justify-between flex-1 gap-1.5 font-mono-tech text-[10px] border-l border-slate-800/80 pl-2">
              <button
                type="button"
                onClick={() => onSetThrottle(0.75)}
                className="py-1.5 px-1.5 rounded bg-slate-900 border border-slate-700 hover:border-sky-400 text-sky-300 truncate"
              >
                SUBIDA 75%
              </button>
              <button
                type="button"
                onClick={() => onSetThrottle(0.5)}
                className="py-1.5 px-1.5 rounded bg-slate-900 border border-slate-700 hover:border-sky-400 text-slate-300 truncate"
              >
                CRUZ 50%
              </button>
              <button
                type="button"
                disabled={!spec.hasReverseThrust}
                onClick={() => onUpdateSwitches({ reverserActive: !switches.reverserActive })}
                className={`py-1.5 px-1.5 rounded border font-semibold truncate ${
                  !spec.hasReverseThrust
                    ? 'bg-slate-900/40 border-slate-800 text-slate-600'
                    : switches.reverserActive
                    ? 'bg-amber-500/30 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-300'
                }`}
              >
                REV {switches.reverserActive ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => onUpdateSwitches({ parkingBrake: !switches.parkingBrake })}
                className={`py-1.5 px-1.5 rounded border font-semibold truncate ${
                  switches.parkingBrake
                    ? 'bg-red-600/30 border-red-400 text-red-200'
                    : 'bg-emerald-600/20 border-emerald-500/60 text-emerald-300'
                }`}
              >
                {switches.parkingBrake ? 'FREIO ON' : 'FREIO OFF'}
              </button>
            </div>
          )}
        </div>

        {/* CENTER ZONE: GLASS PFD + EICAS + GIROSCÓPIO + TREM/SPL/FREIO */}
        <div
          className={`bg-[#080c13] border border-slate-700/90 rounded-lg flex flex-col justify-between min-w-0 min-h-0 shadow-inner ${
            compactLandscape ? 'p-1 gap-1 h-full' : 'p-1.5 sm:p-2 gap-1.5'
          }`}
        >
          <div className={`flex items-stretch gap-2 flex-1 min-h-0 overflow-hidden ${compactLandscape ? '' : 'min-h-[68px]'}`}>
            <div className="relative flex-1 min-h-0 bg-slate-950 border border-slate-800 rounded overflow-hidden">
              {powered ? (
                <svg viewBox="0 0 220 88" className="w-full h-full block" preserveAspectRatio="xMidYMid meet">
                  <defs>
                    <clipPath id="miniPfdClip">
                      <rect x="44" y="4" width="132" height="80" rx="4" />
                    </clipPath>
                  </defs>

                  <g clipPath="url(#miniPfdClip)">
                    <g transform={`translate(110, 44) rotate(${-telemetry.rollDeg}) translate(0, ${pitchOffsetPx})`}>
                      <rect x="-130" y="-120" width="260" height="120" fill="#175c8e" />
                      <rect x="-130" y="0" width="260" height="120" fill="#6b421b" />
                      <line x1="-130" y1="0" x2="130" y2="0" stroke="#ffffff" strokeWidth="1.5" />
                      <line x1="-18" y1="-13" x2="18" y2="-13" stroke="#cbd5e1" strokeWidth="1" />
                      <line x1="-18" y1="13" x2="18" y2="13" stroke="#cbd5e1" strokeWidth="1" />
                    </g>
                    <path d="M90,44 L103,44 L103,48 M130,44 L117,44 L117,48" stroke="#facc15" strokeWidth="2" fill="none" />
                    <circle cx="110" cy="44" r="1.8" fill="#facc15" />
                  </g>

                  {/* Left Speed Box (km/h) */}
                  <rect x="2" y="6" width="38" height="76" fill="#0b111c" stroke="#1e293b" />
                  <text x="21" y="23" textAnchor="middle" fill="#64748b" fontSize="8" fontFamily="monospace">VEL</text>
                  <text x="21" y="47" textAnchor="middle" fill="#38bdf8" fontSize="12" fontWeight="bold" fontFamily="monospace">
                    {Math.round(telemetry.tasKt * 1.852)}
                  </text>
                  <text x="21" y="66" textAnchor="middle" fill="#94a3b8" fontSize="7" fontFamily="monospace">KM/H</text>

                  {/* Right Altitude Box */}
                  <rect x="180" y="6" width="38" height="76" fill="#0b111c" stroke="#1e293b" />
                  <text x="199" y="24" textAnchor="middle" fill="#64748b" fontSize="8" fontFamily="monospace">ALT</text>
                  <text x="199" y="47" textAnchor="middle" fill="#4ade80" fontSize="12" fontWeight="bold" fontFamily="monospace">
                    {Math.round(telemetry.altitudeFt)}
                  </text>
                  <text x="199" y="66" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
                    {Math.round(telemetry.verticalSpeedFpm)}
                  </text>

                  {/* Heading Box */}
                  <rect x="86" y="70" width="48" height="14" rx="2" fill="#020617" stroke="#334155" />
                  <text x="110" y="80" textAnchor="middle" fill="#f8fafc" fontSize="9" fontWeight="bold" fontFamily="monospace">
                    {String(Math.round(telemetry.headingDeg)).padStart(3, '0')}°
                  </text>
                </svg>
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[10px] font-mono-tech text-slate-500">
                  SEM ENERGIA (BATERIA)
                </div>
              )}
            </div>

            {/* Desktop EICAS Engine, Fuel & Phase Strip */}
            {!compactLandscape && (
              <div className="hidden lg:flex flex-col justify-between w-44 bg-slate-950 border border-slate-800 rounded p-2 font-mono-tech text-[10px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">N1 MOTORES</span>
                  <span className="text-emerald-300 font-bold">{avgN1.toFixed(0)}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">COMBUSTÍVEL</span>
                  <span className={switches.fuelDumpActive ? 'text-red-400 font-bold' : 'text-amber-300'}>
                    {fuelPct}% ({Math.round(telemetry.fuelKg)}kg)
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">FASE / DME</span>
                  <span className="text-sky-300">{telemetry.dmeNm.toFixed(1)} NM</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">ESTABILIDADE</span>
                  <span className={assistedFlight ? 'text-emerald-400' : 'text-slate-400'}>
                    {assistedFlight ? 'ASSIST.' : 'MANUAL'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Control Strip: Phone Tilt, Landing Gear, Spoilers & Brake (No flap buttons!) */}
          <div
            className={`shrink-0 grid font-mono-tech text-[10px] gap-1 ${
              compactLandscape ? 'grid-cols-3 h-[26px]' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {/* Phone Tilt Gyroscope Control */}
            <div className={`${compactLandscape ? 'h-full' : 'min-h-[34px]'} flex items-stretch gap-1`}>
              <button
                type="button"
                onClick={() => void tilt.toggleTilt()}
                className={`flex-1 px-1.5 rounded border flex items-center justify-center gap-1 font-semibold transition-colors ${
                  tilt.enabled
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400'
                }`}
                title="Virar e subir/descer inclinando o celular em qualquer orientação"
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{tilt.enabled ? `Giro ${tilt.rawDeg}°` : 'Inclinar'}</span>
              </button>
              {tilt.enabled && (
                <button
                  type="button"
                  onClick={tilt.calibrate}
                  className="px-1.5 rounded border bg-slate-900 border-cyan-500/60 text-cyan-200 flex items-center justify-center shrink-0"
                  title="Zerar posição do celular"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Landing Gear */}
            <button
              type="button"
              disabled={!spec.retractableGear}
              onClick={() => onUpdateSwitches({ gearDown: !switches.gearDown })}
              className={`${compactLandscape ? 'h-full' : 'min-h-[34px]'} px-1.5 rounded border flex items-center justify-center gap-1 font-semibold ${
                !spec.retractableGear
                  ? 'bg-slate-900/40 border-slate-800 text-slate-500'
                  : switches.gearDown
                  ? 'bg-emerald-600/25 border-emerald-400 text-emerald-200'
                  : 'bg-amber-500/20 border-amber-400 text-amber-200'
              }`}
            >
              <PlaneLanding className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{switches.gearDown ? 'Trem: DN' : 'Trem: UP'}</span>
            </button>

            {/* Spoilers + Parking Brake */}
            <div className={`${compactLandscape ? 'h-full' : 'min-h-[34px]'} grid grid-cols-2 gap-1`}>
              <button
                type="button"
                disabled={!spec.hasSpoilers}
                onClick={() => onUpdateSwitches({ spoilersDeployed: !switches.spoilersDeployed })}
                className={`rounded border font-bold ${
                  !spec.hasSpoilers
                    ? 'bg-slate-900/40 border-slate-800 text-slate-600'
                    : switches.spoilersDeployed
                    ? 'bg-amber-500/35 border-amber-400 text-amber-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
                title="Freio Aerodinâmico (Spoilers)"
              >
                SPL
              </button>
              <button
                type="button"
                onClick={() => onUpdateSwitches({ parkingBrake: !switches.parkingBrake })}
                className={`rounded border font-bold ${
                  switches.parkingBrake
                    ? 'bg-red-600/35 border-red-400 text-red-200'
                    : 'bg-emerald-600/20 border-emerald-500/60 text-emerald-300'
                }`}
                title="Freio de Estacionamento"
              >
                FR
              </button>
            </div>
          </div>

          {tilt.errorMsg && (
            <div className="shrink-0 text-[9px] font-mono-tech text-amber-300 text-center truncate leading-none">
              {tilt.errorMsg}
            </div>
          )}
        </div>

        {/* RIGHT ZONE: MANCHE FIXO (ALWAYS LOCKED IN PLACE) */}
        <div
          className={`bg-[#080c13] border border-slate-700/90 rounded-lg flex items-center justify-center min-h-0 shadow-inner ${
            compactLandscape ? 'p-1 gap-1 h-full' : 'p-1.5 sm:p-2 gap-2'
          }`}
        >
          <div className="flex flex-col items-center justify-between h-full min-h-0 flex-1 sm:w-auto">
            <div className="shrink-0 text-[9px] sm:text-[10px] font-mono-tech text-sky-300 font-semibold text-center whitespace-nowrap leading-none">
              MANCHE FIXO
            </div>

            <div
              ref={yokePadRef}
              onPointerDown={(e) => {
                yokeDragging.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
                updateYokeFromPointer(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (yokeDragging.current) updateYokeFromPointer(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                yokeDragging.current = false;
                onSetStick({ pitch: 0, roll: 0 });
              }}
              onPointerCancel={() => {
                yokeDragging.current = false;
                onSetStick({ pitch: 0, roll: 0 });
              }}
              className={`relative rounded-full bg-[#06090f] border-2 border-slate-500 touch-none cursor-grab active:cursor-grabbing shadow-inner shrink-0 ${
                compactLandscape ? 'w-[60px] h-[60px]' : 'w-20 h-20 sm:w-28 sm:h-28'
              }`}
            >
              <div className="absolute inset-x-2 top-1/2 h-px bg-slate-800 pointer-events-none" />
              <div className="absolute inset-y-2 left-1/2 w-px bg-slate-800 pointer-events-none" />
              <div className="absolute top-0.5 left-1/2 -translate-x-1/2 text-[7px] sm:text-[8px] font-mono-tech text-slate-400 pointer-events-none">
                SUBIR
              </div>
              <div className="absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[7px] sm:text-[8px] font-mono-tech text-slate-400 pointer-events-none">
                DESCER
              </div>

              {/* Aircraft Yoke Handle */}
              <div
                className="absolute w-9 h-7 -ml-[18px] -mt-[14px] pointer-events-none flex items-center justify-center transition-transform duration-75"
                style={{
                  left: `${(inputs.roll + 1) * 50}%`,
                  top: `${(-inputs.pitch + 1) * 50}%`,
                  transform: `rotate(${inputs.roll * 26}deg)`,
                }}
              >
                <div className="w-8 h-5 border-2 border-amber-400 border-t-0 rounded-b-lg bg-slate-900/90 flex items-center justify-center shadow">
                  <div className="w-2 h-2 rounded-full bg-amber-400" />
                </div>
              </div>
            </div>

            <div className="shrink-0 grid grid-cols-2 gap-1 w-full font-mono-tech text-[8px] sm:text-[9px]">
              <button
                type="button"
                onClick={onLevelWings}
                className={`px-1 rounded bg-sky-500/20 border border-sky-400/70 text-sky-200 flex items-center justify-center gap-0.5 font-semibold touch-manipulation leading-none overflow-hidden ${
                  compactLandscape ? 'h-5' : 'min-h-[26px] sm:min-h-[30px]'
                }`}
                title="Nivelar Asas"
              >
                <Compass className="w-2.5 h-2.5 shrink-0 hidden sm:block" />
                <span className="truncate">NIVEL</span>
              </button>
              <button
                type="button"
                onClick={onToggleAssistedFlight}
                className={`px-1 rounded border font-semibold touch-manipulation leading-none overflow-hidden ${
                  compactLandscape ? 'h-5' : 'min-h-[26px] sm:min-h-[30px]'
                } ${
                  assistedFlight
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                <span className="truncate">{assistedFlight ? 'ESTÁV' : 'LIVRE'}</span>
              </button>
            </div>
          </div>

          {/* Quick Pitch Buttons beside Fixed Yoke */}
          <div
            className={`${
              compactLandscape ? 'flex w-12 sm:w-14' : 'hidden sm:flex w-22'
            } flex-col justify-between h-full min-h-0 gap-1 font-mono-tech text-[9px] shrink-0`}
          >
            <button
              type="button"
              onPointerDown={() => onSetStick({ pitch: 0.75 })}
              onPointerUp={() => onSetStick({ pitch: 0 })}
              onPointerLeave={() => onSetStick({ pitch: 0 })}
              onPointerCancel={() => onSetStick({ pitch: 0 })}
              className="flex-1 min-h-0 rounded bg-slate-900 border border-slate-700 hover:border-sky-400 text-sky-200 font-semibold touch-manipulation leading-none"
            >
              ▲ SUBIR
            </button>
            <button
              type="button"
              onPointerDown={() => onSetStick({ pitch: -0.75 })}
              onPointerUp={() => onSetStick({ pitch: 0 })}
              onPointerLeave={() => onSetStick({ pitch: 0 })}
              onPointerCancel={() => onSetStick({ pitch: 0 })}
              className="flex-1 min-h-0 rounded bg-slate-900 border border-slate-700 hover:border-sky-400 text-sky-200 font-semibold touch-manipulation leading-none"
            >
              ▼ DESCER
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
