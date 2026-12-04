import React from 'react';
import { Download, FileJson, FileSpreadsheet, Globe, X } from 'lucide-react';
import { triggerFileDownload, type FlightLogger } from '../sim/flightLogger';
import type { AircraftSpec, AircraftTelemetry, WeatherState } from '../types/sim';

interface FlightLogModalProps {
  logger: FlightLogger;
  spec: AircraftSpec;
  telemetry: AircraftTelemetry;
  weather: WeatherState;
  onClose: () => void;
}

export const FlightLogModal: React.FC<FlightLogModalProps> = ({
  logger,
  spec,
  telemetry,
  weather,
  onClose,
}) => {
  const samples = logger.getSamples();
  const events = logger.getEvents();
  const summary = logger.getSummary(telemetry);

  const handleExportCsv = () => {
    const csv = logger.exportCSV(spec);
    triggerFileDownload(`aerosim_${spec.id}_${Date.now()}.csv`, csv, 'text/csv;charset=utf-8;');
  };

  const handleExportJson = () => {
    const json = logger.exportJSON(spec, telemetry, weather);
    triggerFileDownload(`aerosim_${spec.id}_${Date.now()}.json`, json, 'application/json');
  };

  const handleExportKml = () => {
    const kml = logger.exportKML(spec);
    triggerFileDownload(`aerosim_${spec.id}_${Date.now()}.kml`, kml, 'application/vnd.google-earth.kml+xml');
  };

  // Build SVG polyline points for Altitude & Speed profile
  const maxT = Math.max(1, samples.length > 0 ? samples[samples.length - 1].t : 1);
  const maxAlt = Math.max(500, summary.maxAltFt);
  const maxSpd = Math.max(100, summary.maxIasKt);

  const altPoints = samples
    .map((s) => `${(s.t / maxT) * 560},${130 - (s.altFt / maxAlt) * 115}`)
    .join(' ');
  const spdPoints = samples
    .map((s) => `${(s.t / maxT) * 560},${130 - (s.iasKt / maxSpd) * 115}`)
    .join(' ');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-[#0c121c] border border-slate-700 rounded-xl p-5 space-y-4 text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-lg font-bold tracking-wide">
              Caixa Preta (FDR) · Análise e Exportação de Logs
            </h2>
            <p className="text-xs text-slate-400 font-mono-tech">
              {spec.name} · {summary.sampleCount} amostras registradas a 4 Hz
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-300"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Flight Summary KPIs */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5 font-mono-tech">
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">DURAÇÃO</div>
            <div className="text-base font-semibold text-slate-100">{summary.durationSec}s</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">DISTÂNCIA</div>
            <div className="text-base font-semibold text-cyan-300">{summary.distanceNm} NM</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">ALTITUDE MÁX</div>
            <div className="text-base font-semibold text-emerald-400">{summary.maxAltFt} ft</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">VELOCIDADE MÁX</div>
            <div className="text-base font-semibold text-sky-400">
              {Math.round(summary.maxIasKt * 1.852)} km/h
            </div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">COMBUSTÍVEL</div>
            <div className="text-base font-semibold text-amber-300">{summary.fuelBurnedKg} kg</div>
          </div>
          <div className="bg-slate-900/90 border border-slate-800 rounded-lg p-2.5">
            <div className="text-[10px] text-slate-400">ÚLTIMO TOQUE</div>
            <div className="text-sm font-semibold text-emerald-300">
              {summary.touchdownFpm !== null ? `${summary.touchdownFpm} fpm · ${summary.landingGrade}` : 'Em voo'}
            </div>
          </div>
        </div>

        {/* SVG Flight Profile Chart */}
        <div className="bg-slate-950 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center justify-between text-xs font-mono-tech text-slate-400 mb-2">
            <span>Perfil de Altitude (Verde) e Velocidade IAS (Azul)</span>
            <span>Fator G Máx: {summary.maxGForce} G</span>
          </div>
          <svg viewBox="0 0 560 140" className="w-full h-36">
            <line x1="0" y1="130" x2="560" y2="130" stroke="#1e293b" />
            <line x1="0" y1="65" x2="560" y2="65" stroke="#1e293b" strokeDasharray="4 4" />
            {samples.length > 1 && (
              <>
                <polyline fill="none" stroke="#4ade80" strokeWidth="2" points={altPoints} />
                <polyline fill="none" stroke="#38bdf8" strokeWidth="1.8" points={spdPoints} />
              </>
            )}
          </svg>
        </div>

        {/* Export Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-emerald-600/20 border border-emerald-500/60 text-emerald-200 hover:bg-emerald-600/30 text-xs font-medium"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Exportar Planilha CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-sky-600/20 border border-sky-500/60 text-sky-200 hover:bg-sky-600/30 text-xs font-medium"
          >
            <FileJson className="w-4 h-4" />
            <span>Exportar Telemetria JSON</span>
          </button>
          <button
            type="button"
            onClick={handleExportKml}
            className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-amber-600/20 border border-amber-500/60 text-amber-200 hover:bg-amber-600/30 text-xs font-medium"
          >
            <Globe className="w-4 h-4" />
            <span>Exportar Rota 3D KML</span>
          </button>
        </div>

        {/* Event Log Timeline */}
        <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-3">
          <div className="flex items-center gap-2 text-xs font-display font-semibold text-slate-300 mb-2">
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Linha do Tempo de Eventos ({events.length})</span>
          </div>
          <div className="max-h-36 overflow-y-auto space-y-1 font-mono-tech text-[11px]">
            {events.length === 0 ? (
              <div className="text-slate-500">Nenhum evento registrado ainda.</div>
            ) : (
              events.slice().reverse().map((ev, i) => (
                <div key={i} className="flex items-center justify-between py-1 border-b border-slate-800/60 text-slate-300">
                  <span>
                    <strong className="text-cyan-400 mr-2">[{ev.type}]</strong>
                    {ev.message}
                  </span>
                  <span className="text-slate-500">T+{ev.t.toFixed(1)}s</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
