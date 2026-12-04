import React from 'react';
import { AIRPORT_INFO } from '../data/airport';
import type {
  AircraftSpec,
  AircraftTelemetry,
  AutopilotState,
  AutobrakeMode,
  CockpitSwitches,
} from '../types/sim';

interface CockpitPanelProps {
  spec: AircraftSpec;
  telemetry: AircraftTelemetry;
  switches: CockpitSwitches;
  autopilot: AutopilotState;
  throttle: number;
  onUpdateSwitches: (patch: Partial<CockpitSwitches>) => void;
  onToggleEngineIgn: (index: number) => void;
  onToggleFuelValve: (index: number) => void;
  onUpdateAutopilot: (patch: Partial<AutopilotState>) => void;
  onSetThrottle: (val: number) => void;
  onAutoStartAll: () => void;
}

export const CockpitPanel: React.FC<CockpitPanelProps> = ({
  spec,
  telemetry,
  switches,
  autopilot,
  throttle,
  onUpdateSwitches,
  onToggleEngineIgn,
  onToggleFuelValve,
  onUpdateAutopilot,
  onSetThrottle,
  onAutoStartAll,
}) => {
  const SwitchBtn = ({
    label,
    active,
    onClick,
    tone = 'emerald',
    disabled = false,
  }: {
    label: string;
    active: boolean;
    onClick: () => void;
    tone?: 'emerald' | 'amber' | 'sky' | 'red' | 'purple';
    disabled?: boolean;
  }) => {
    const activeColors: Record<string, string> = {
      emerald: 'bg-emerald-600/25 border-emerald-400 text-emerald-300',
      amber: 'bg-amber-500/25 border-amber-400 text-amber-300',
      sky: 'bg-sky-500/25 border-sky-400 text-sky-300',
      red: 'bg-red-500/25 border-red-400 text-red-300',
      purple: 'bg-purple-500/25 border-purple-400 text-purple-300',
    };
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className={`px-2.5 py-2 rounded border text-[11px] font-mono-tech font-medium transition-colors whitespace-nowrap shrink-0 ${
          disabled
            ? 'bg-slate-900/40 border-slate-800 text-slate-600 cursor-not-allowed'
            : active
            ? activeColors[tone]
            : 'bg-slate-900/80 border-slate-700 text-slate-400 hover:border-slate-500 hover:text-slate-200'
        }`}
      >
        {label}
      </button>
    );
  };

  const navPresets = [
    { label: 'ILS 18 (110.30)', freq: AIRPORT_INFO.ils18FreqMhz },
    { label: 'ILS 36 (111.70)', freq: AIRPORT_INFO.ils36FreqMhz },
    { label: 'VOR SBAS (114.20)', freq: AIRPORT_INFO.vorFreqMhz },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
      {/* Column 1: Electrical, Engines & Lighting */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-display font-semibold text-slate-200 tracking-wide">
            Elétrica, Motores e Luzes
          </span>
          <button
            type="button"
            onClick={onAutoStartAll}
            className="px-2.5 py-1 rounded bg-amber-500/20 border border-amber-500/60 text-amber-300 hover:bg-amber-500/30 font-mono-tech text-[11px] whitespace-nowrap"
          >
            Partida Rápida
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <SwitchBtn
            label="BAT MASTER"
            active={switches.battery}
            tone="sky"
            onClick={() => onUpdateSwitches({ battery: !switches.battery })}
          />
          <SwitchBtn
            label="AVIÔNICOS"
            active={switches.avionics}
            tone="sky"
            onClick={() => onUpdateSwitches({ avionics: !switches.avionics })}
          />
          <SwitchBtn
            label="APU START"
            active={switches.apu}
            tone="amber"
            onClick={() => onUpdateSwitches({ apu: !switches.apu })}
          />
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] text-slate-400 font-mono-tech">Ignição & Corte de Combustível</div>
          <div className="grid grid-cols-2 gap-1.5">
            {Array.from({ length: spec.engines }).map((_, idx) => (
              <div key={idx} className="flex items-center gap-1 bg-slate-900/70 p-1 rounded border border-slate-800">
                <button
                  type="button"
                  onClick={() => onToggleEngineIgn(idx)}
                  className={`flex-1 px-2 py-1.5 rounded text-[11px] font-mono-tech ${
                    switches.engineIgn[idx] ? 'bg-emerald-600/30 text-emerald-300' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  IGN {idx + 1}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFuelValve(idx)}
                  className={`px-2 py-1.5 rounded text-[11px] font-mono-tech ${
                    switches.fuelValve[idx] ? 'bg-sky-600/30 text-sky-300' : 'bg-red-900/40 text-red-300'
                  }`}
                >
                  {switches.fuelValve[idx] ? 'FUEL' : 'CUT'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <SwitchBtn
            label="NAV"
            active={switches.navLights}
            onClick={() => onUpdateSwitches({ navLights: !switches.navLights })}
          />
          <SwitchBtn
            label="BEACON"
            active={switches.beaconLights}
            tone="red"
            onClick={() => onUpdateSwitches({ beaconLights: !switches.beaconLights })}
          />
          <SwitchBtn
            label="STROBE"
            active={switches.strobeLights}
            tone="amber"
            onClick={() => onUpdateSwitches({ strobeLights: !switches.strobeLights })}
          />
          <SwitchBtn
            label="POUSO"
            active={switches.landingLights}
            tone="amber"
            onClick={() => onUpdateSwitches({ landingLights: !switches.landingLights })}
          />
          <SwitchBtn
            label="TÁXI"
            active={switches.taxiLights}
            tone="sky"
            onClick={() => onUpdateSwitches({ taxiLights: !switches.taxiLights })}
          />
          <SwitchBtn
            label="ANTI-GELO"
            active={switches.antiIce}
            tone="sky"
            onClick={() => onUpdateSwitches({ antiIce: !switches.antiIce })}
          />
        </div>
      </div>

      {/* Column 2: Flight Surfaces, Gear, Brakes & Throttle */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 space-y-3">
        <div className="font-display font-semibold text-slate-200 tracking-wide">
          Comandos, Manetes e Trem
        </div>

        <div>
          <div className="flex justify-between text-[11px] font-mono-tech text-slate-400 mb-1">
            <span>MANETE DE POTÊNCIA</span>
            <span className="text-amber-300 font-semibold">{Math.round(throttle * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(throttle * 100)}
            onChange={(e) => onSetThrottle(Number(e.target.value) / 100)}
            className="w-full accent-amber-400 cursor-pointer"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] font-mono-tech text-slate-400 mb-1">
            <span>MANETE DE FLAPS</span>
            <span className="text-amber-300 font-semibold">
              {switches.flapsDetent === 0 ? 'UP (0°)' : switches.flapsDetent === 4 ? 'FULL (40°)' : `${switches.flapsDetent * 10}°`}
            </span>
          </div>
          <div
            className="relative h-10 rounded-md bg-slate-950 border border-slate-700 px-3 flex items-center touch-none cursor-ew-resize select-none"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              const rect = e.currentTarget.getBoundingClientRect();
              const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const detent = Math.round(norm * 4);
              if (detent !== switches.flapsDetent) onUpdateSwitches({ flapsDetent: detent });
            }}
            onPointerMove={(e) => {
              if (e.buttons === 0 && e.pointerType === 'mouse') return;
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const norm = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              const detent = Math.round(norm * 4);
              if (detent !== switches.flapsDetent) onUpdateSwitches({ flapsDetent: detent });
            }}
          >
            <div className="w-full h-1.5 bg-slate-800 rounded-full relative">
              {[0, 1, 2, 3, 4].map((d) => (
                <div
                  key={d}
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2 h-3 rounded-sm bg-slate-700 border border-slate-500"
                  style={{ left: `${d * 25}%` }}
                />
              ))}
              <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-6 h-7 rounded bg-gradient-to-b from-slate-100 via-slate-300 to-slate-500 border-2 border-slate-950 shadow flex items-center justify-center pointer-events-none transition-[left] duration-75"
                style={{ left: `${switches.flapsDetent * 25}%` }}
              >
                <div className="w-1 h-4 rounded bg-amber-600" />
              </div>
            </div>
          </div>
          <div className="flex justify-between text-[9px] font-mono-tech text-slate-500 mt-1 px-1">
            <span>UP</span>
            <span>10°</span>
            <span>20°</span>
            <span>30°</span>
            <span>FULL</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <SwitchBtn
            label={spec.retractableGear ? (switches.gearDown ? 'TREM: BAIXADO' : 'TREM: RECOLH.') : 'TREM FIXO'}
            active={switches.gearDown}
            disabled={!spec.retractableGear}
            onClick={() => onUpdateSwitches({ gearDown: !switches.gearDown })}
          />
          <SwitchBtn
            label={switches.parkingBrake ? 'FREIO ESTAC: ON' : 'FREIO ESTAC: OFF'}
            active={switches.parkingBrake}
            tone="red"
            onClick={() => onUpdateSwitches({ parkingBrake: !switches.parkingBrake })}
          />
          <SwitchBtn
            label="SPOILERS"
            active={switches.spoilersDeployed}
            disabled={!spec.hasSpoilers}
            tone="amber"
            onClick={() => onUpdateSwitches({ spoilersDeployed: !switches.spoilersDeployed })}
          />
          <SwitchBtn
            label="REVERSO"
            active={switches.reverserActive}
            disabled={!spec.hasReverseThrust}
            tone="amber"
            onClick={() => onUpdateSwitches({ reverserActive: !switches.reverserActive })}
          />
        </div>

        <div className="bg-slate-900/70 border border-slate-800 rounded p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono-tech">
            <span className="text-slate-400">COMBUSTÍVEL</span>
            <span className={telemetry.warnings.lowFuel ? 'text-red-400 font-bold' : 'text-emerald-300 font-semibold'}>
              {Math.round(telemetry.fuelKg)} kg ({Math.round((telemetry.fuelKg / spec.maxFuelKg) * 100)}%)
            </span>
          </div>
          <div className="w-full h-1.5 bg-slate-800 rounded overflow-hidden">
            <div
              className={`h-full transition-all ${
                switches.fuelDumpActive
                  ? 'bg-amber-400'
                  : telemetry.warnings.lowFuel
                  ? 'bg-red-500'
                  : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, (telemetry.fuelKg / spec.maxFuelKg) * 100)}%` }}
            />
          </div>
          <SwitchBtn
            label={switches.fuelDumpActive ? 'DESPEJANDO COMB. (JETTISON)' : 'DESPEJAR COMBUSTÍVEL'}
            active={switches.fuelDumpActive}
            tone="red"
            onClick={() => onUpdateSwitches({ fuelDumpActive: !switches.fuelDumpActive })}
          />
        </div>

        <div>
          <div className="text-[11px] font-mono-tech text-slate-400 mb-1">AUTOBRAKE POUSO</div>
          <div className="grid grid-cols-4 gap-1">
            {(['OFF', 'LOW', 'MED', 'MAX'] as AutobrakeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdateSwitches({ autobrake: mode })}
                className={`py-1 rounded border text-[11px] font-mono-tech ${
                  switches.autobrake === mode
                    ? 'bg-sky-500/25 border-sky-400 text-sky-300'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Column 3: MCP Autopilot & Navigation Radios */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-display font-semibold text-slate-200 tracking-wide">
            Piloto Automático (MCP) & Rádios
          </span>
          <SwitchBtn
            label={autopilot.master ? 'AP MASTER ON' : 'AP OFF'}
            active={autopilot.master}
            tone="purple"
            onClick={() => onUpdateAutopilot({ master: !autopilot.master })}
          />
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono-tech">
          <div className="bg-slate-900/70 p-2 rounded border border-slate-800 space-y-1">
            <div className="flex justify-between items-center">
              <button
                type="button"
                onClick={() => onUpdateAutopilot({ hdgHold: !autopilot.hdgHold })}
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  autopilot.hdgHold ? 'bg-purple-500/30 border-purple-400 text-purple-200' : 'border-slate-700 text-slate-400'
                }`}
              >
                HDG HOLD
              </button>
              <span className="text-slate-100">{String(autopilot.targetHeadingDeg).padStart(3, '0')}°</span>
            </div>
            <input
              type="range"
              min={0}
              max={359}
              value={autopilot.targetHeadingDeg}
              onChange={(e) => onUpdateAutopilot({ targetHeadingDeg: Number(e.target.value) })}
              className="w-full accent-purple-400"
            />
          </div>

          <div className="bg-slate-900/70 p-2 rounded border border-slate-800 space-y-1">
            <div className="flex justify-between items-center">
              <button
                type="button"
                onClick={() => onUpdateAutopilot({ altHold: !autopilot.altHold })}
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  autopilot.altHold ? 'bg-purple-500/30 border-purple-400 text-purple-200' : 'border-slate-700 text-slate-400'
                }`}
              >
                ALT HOLD
              </button>
              <span className="text-slate-100">{autopilot.targetAltitudeFt} ft</span>
            </div>
            <input
              type="range"
              min={500}
              max={25000}
              step={500}
              value={autopilot.targetAltitudeFt}
              onChange={(e) => onUpdateAutopilot({ targetAltitudeFt: Number(e.target.value) })}
              className="w-full accent-purple-400"
            />
          </div>

          <div className="bg-slate-900/70 p-2 rounded border border-slate-800 space-y-1">
            <div className="flex justify-between items-center">
              <button
                type="button"
                onClick={() => onUpdateAutopilot({ spdHold: !autopilot.spdHold })}
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  autopilot.spdHold ? 'bg-purple-500/30 border-purple-400 text-purple-200' : 'border-slate-700 text-slate-400'
                }`}
              >
                A/THR SPD
              </button>
              <span className="text-slate-100">
                {Math.round(autopilot.targetSpeedKt * 1.852)} km/h
              </span>
            </div>
            <input
              type="range"
              min={60}
              max={spec.cruiseSpeedKt}
              step={5}
              value={Math.min(spec.cruiseSpeedKt, autopilot.targetSpeedKt)}
              onChange={(e) => onUpdateAutopilot({ targetSpeedKt: Number(e.target.value) })}
              className="w-full accent-purple-400"
            />
          </div>

          <div className="bg-slate-900/70 p-2 rounded border border-slate-800 flex flex-col justify-between">
            <SwitchBtn
              label={autopilot.aprMode ? 'APR / ILS ON' : 'CAPTURA ILS'}
              active={autopilot.aprMode}
              tone="purple"
              onClick={() => onUpdateAutopilot({ aprMode: !autopilot.aprMode })}
            />
            <div className="text-[10px] text-slate-400 text-center mt-1">
              {autopilot.locCaptured ? 'LOC CAPTURADO' : 'AGUARD. LOC'}
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono-tech text-slate-400">
            <span>NAV1 FREQ</span>
            <span>QNH {Math.round(switches.qnhHpa)} hPa · XPDR {switches.transponderCode}</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {navPresets.map((p) => (
              <button
                key={p.freq}
                type="button"
                onClick={() => onUpdateSwitches({ nav1FreqMhz: p.freq })}
                className={`px-1.5 py-1.5 rounded border text-[10px] font-mono-tech ${
                  Math.abs(switches.nav1FreqMhz - p.freq) < 0.05
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
