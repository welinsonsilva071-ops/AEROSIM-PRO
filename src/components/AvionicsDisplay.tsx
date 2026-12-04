import React from 'react';
import { AIRPORT_INFO, NAV_WAYPOINTS } from '../data/airport';
import type {
  AircraftSpec,
  AircraftTelemetry,
  AutopilotState,
  CockpitSwitches,
  WeatherState,
} from '../types/sim';

interface AvionicsDisplayProps {
  spec: AircraftSpec;
  telemetry: AircraftTelemetry;
  switches: CockpitSwitches;
  autopilot: AutopilotState;
  weather: WeatherState;
}

export const AvionicsDisplay: React.FC<AvionicsDisplayProps> = ({
  spec,
  telemetry,
  switches,
  autopilot,
  weather,
}) => {
  const powered = switches.battery && switches.avionics;

  if (!powered) {
    return (
      <div className="flex items-center justify-center h-44 bg-[#070b12] border border-slate-700/80 rounded-lg text-slate-500 font-mono-tech text-xs">
        SISTEMA DE AVIÔNICOS SEM ENERGIA — ATIVE BATERIA E AVIÔNICOS NO PAINEL ELÉTRICO
      </div>
    );
  }

  // Horizon offset in SVG (2.2px per degree)
  const pitchPx = Math.max(-55, Math.min(55, telemetry.pitchDeg * 2.2));
  const rollDeg = telemetry.rollDeg;

  // Radar ND scale: 12 NM radius = 70px
  const ndScale = 70 / (12 * 1852);
  const hdgRad = (telemetry.headingDeg * Math.PI) / 180;

  const projectToNd = (wx: number, wz: number) => {
    const dx = wx - telemetry.x;
    const dz = wz - telemetry.z;
    // Rotate by -heading so aircraft nose (heading) points UP (-Y in SVG)
    const rx = dx * Math.cos(hdgRad) + dz * Math.sin(hdgRad);
    const ry = -dx * Math.sin(hdgRad) + dz * Math.cos(hdgRad);
    return {
      x: 90 + rx * ndScale,
      y: 95 + ry * ndScale,
    };
  };

  const rwyNorth = projectToNd(0, AIRPORT_INFO.rwy18ThresholdZ);
  const rwySouth = projectToNd(0, AIRPORT_INFO.rwy36ThresholdZ);

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-slate-100">
      {/* 1. PFD - Primary Flight Display */}
      <div className="bg-[#060a10] border border-slate-700/80 rounded-lg p-2">
        <div className="flex items-center justify-between text-[11px] font-mono-tech text-slate-400 mb-1.5">
          <span>PFD · ATITUDE</span>
          <span className={autopilot.master ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
            {autopilot.master ? 'AP ON' : 'MANUAL'}
            {autopilot.locCaptured ? ' · LOC' : ''}
            {autopilot.gsCaptured ? ' · GS' : ''}
          </span>
        </div>

        <svg viewBox="0 0 240 160" className="w-full h-36 rounded bg-slate-950 border border-slate-800">
          <defs>
            <clipPath id="pfdHorizonClip">
              <rect x="44" y="10" width="152" height="128" rx="6" />
            </clipPath>
          </defs>

          {/* Artificial Horizon */}
          <g clipPath="url(#pfdHorizonClip)">
            <g transform={`translate(120, 74) rotate(${-rollDeg}) translate(0, ${pitchPx})`}>
              <rect x="-150" y="-200" width="300" height="200" fill="#165a8a" />
              <rect x="-150" y="0" width="300" height="200" fill="#6b4019" />
              <line x1="-150" y1="0" x2="150" y2="0" stroke="#ffffff" strokeWidth="1.8" />
              {[-20, -10, 10, 20].map((deg) => (
                <g key={deg} transform={`translate(0, ${-deg * 2.2})`}>
                  <line x1="-22" y1="0" x2="22" y2="0" stroke="#e2e8f0" strokeWidth="1" />
                  <text x="26" y="3" fill="#e2e8f0" fontSize="7" fontFamily="monospace">
                    {Math.abs(deg)}
                  </text>
                </g>
              ))}
            </g>

            {/* Fixed Flight Director / Boresight */}
            <path d="M95,74 L112,74 L112,80 M145,74 L128,74 L128,80" stroke="#facc15" strokeWidth="2.2" fill="none" />
            <circle cx="120" cy="74" r="2" fill="#facc15" />

            {/* ILS Localizer & Glideslope Scales */}
            {telemetry.ilsActiveRunway && (
              <>
                <line x1="85" y1="130" x2="155" y2="130" stroke="#64748b" strokeWidth="1" />
                <polygon
                  points={`${120 + telemetry.ilsLocDeviation * 30},125 ${124 + telemetry.ilsLocDeviation * 30},130 ${120 + telemetry.ilsLocDeviation * 30},135 ${116 + telemetry.ilsLocDeviation * 30},130`}
                  fill="#e879f9"
                />
                <line x1="186" y1="38" x2="186" y2="110" stroke="#64748b" strokeWidth="1" />
                <polygon
                  points={`181,${74 - telemetry.ilsGsDeviation * 30} 186,${70 - telemetry.ilsGsDeviation * 30} 191,${74 - telemetry.ilsGsDeviation * 30} 186,${78 - telemetry.ilsGsDeviation * 30}`}
                  fill="#e879f9"
                />
              </>
            )}
          </g>

          {/* Left Airspeed Tape */}
          <rect x="2" y="10" width="38" height="128" fill="#0b111c" stroke="#334155" strokeWidth="1" />
          <rect x="2" y="62" width="38" height="24" fill="#020617" stroke="#38bdf8" strokeWidth="1.2" />
          <text x="21" y="78" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="bold" fontFamily="monospace">
            {Math.round(telemetry.tasKt * 1.852)}
          </text>
          <text x="21" y="152" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
            KM/H
          </text>

          {/* Right Altitude Tape */}
          <rect x="200" y="10" width="38" height="128" fill="#0b111c" stroke="#334155" strokeWidth="1" />
          <rect x="200" y="62" width="38" height="24" fill="#020617" stroke="#4ade80" strokeWidth="1.2" />
          <text x="219" y="78" textAnchor="middle" fill="#4ade80" fontSize="11" fontWeight="bold" fontFamily="monospace">
            {Math.round(telemetry.altitudeFt)}
          </text>
          <text x="219" y="152" textAnchor="middle" fill="#94a3b8" fontSize="8" fontFamily="monospace">
            Q{Math.round(switches.qnhHpa)}
          </text>

          {/* Bottom Heading & VS */}
          <text x="120" y="152" textAnchor="middle" fill="#f8fafc" fontSize="9" fontFamily="monospace">
            HDG {String(Math.round(telemetry.headingDeg)).padStart(3, '0')}° · VS {Math.round(telemetry.verticalSpeedFpm)}
          </text>
        </svg>
      </div>

      {/* 2. ND - Navigation Display / Radar */}
      <div className="bg-[#060a10] border border-slate-700/80 rounded-lg p-2">
        <div className="flex items-center justify-between text-[11px] font-mono-tech text-slate-400 mb-1.5">
          <span>ND · RADAR {telemetry.ilsActiveRunway ? `ILS ${telemetry.ilsActiveRunway}` : 'VOR SBAS'}</span>
          <span className="text-cyan-400">DME {telemetry.dmeNm.toFixed(1)} NM</span>
        </div>

        <svg viewBox="0 0 180 160" className="w-full h-36 rounded bg-slate-950 border border-slate-800">
          {/* Range rings */}
          <circle cx="90" cy="95" r="35" fill="none" stroke="#1e293b" strokeDasharray="3 3" />
          <circle cx="90" cy="95" r="70" fill="none" stroke="#334155" />

          {/* Runway centerline on radar */}
          <line
            x1={rwyNorth.x}
            y1={rwyNorth.y}
            x2={rwySouth.x}
            y2={rwySouth.y}
            stroke="#facc15"
            strokeWidth="3"
          />

          {/* Waypoints */}
          {NAV_WAYPOINTS.map((wp) => {
            const pt = projectToNd(wp.x, wp.z);
            if (pt.x < 5 || pt.x > 175 || pt.y < 10 || pt.y > 155) return null;
            return (
              <g key={wp.id} transform={`translate(${pt.x}, ${pt.y})`}>
                <polygon points="0,-4 4,0 0,4 -4,0" fill={wp.type === 'VOR' ? '#38bdf8' : '#a855f7'} />
                <text x="6" y="3" fill="#cbd5e1" fontSize="7" fontFamily="monospace">
                  {wp.id}
                </text>
              </g>
            );
          })}

          {/* Aircraft symbol */}
          <polygon points="90,87 95,101 90,98 85,101" fill="#22c55e" />

          {/* Top info */}
          <text x="8" y="14" fill="#38bdf8" fontSize="8" fontFamily="monospace">
            GS {Math.round(telemetry.gsKt * 1.852)} km/h
          </text>
          <text x="172" y="14" textAnchor="end" fill="#f59e0b" fontSize="8" fontFamily="monospace">
            VNT {String(Math.round(weather.windDirectionDeg)).padStart(3, '0')}/{Math.round(weather.windSpeedKt)}
          </text>
        </svg>
      </div>

      {/* 3. EICAS - Engines, Fuel & Configuration */}
      <div className="bg-[#060a10] border border-slate-700/80 rounded-lg p-2.5 flex flex-col justify-between font-mono-tech">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span>EICAS · MOTORES</span>
          <span className="text-slate-300">{spec.shortName}</span>
        </div>

        <div className="grid grid-cols-2 gap-2 my-1.5">
          {Array.from({ length: spec.engines }).map((_, idx) => {
            const n1 = telemetry.n1Pct[idx];
            const egt = telemetry.egtC[idx];
            return (
              <div key={idx} className="bg-slate-900/90 border border-slate-800 rounded px-2 py-1">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>ENG {idx + 1}</span>
                  <span className="text-emerald-400 font-semibold">{n1.toFixed(0)}%</span>
                </div>
                <div className="w-full h-1.5 bg-slate-800 rounded overflow-hidden mt-1">
                  <div
                    className={`h-full ${n1 > 94 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                    style={{ width: `${Math.min(100, n1)}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">EGT {Math.round(egt)}°C</div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-1.5 text-[11px] border-t border-slate-800 pt-1.5">
          <div>
            <div className="text-slate-500 text-[10px]">
              {switches.fuelDumpActive ? 'DESPEJO' : 'COMB'}
            </div>
            <div
              className={
                switches.fuelDumpActive
                  ? 'text-amber-400 font-bold'
                  : telemetry.warnings.lowFuel
                  ? 'text-red-400 font-semibold'
                  : 'text-slate-200'
              }
            >
              {Math.round(telemetry.fuelKg)} kg
            </div>
          </div>
          <div>
            <div className="text-slate-500 text-[10px]">FLAPS</div>
            <div className="text-amber-300">{Math.round(telemetry.flapsDeg)}°</div>
          </div>
          <div>
            <div className="text-slate-500 text-[10px]">TREM</div>
            <div className={switches.gearDown ? 'text-emerald-400' : 'text-slate-400'}>
              {switches.gearDown ? 'BAIXADO' : 'RECOLH.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
