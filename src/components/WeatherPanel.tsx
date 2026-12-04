import React from 'react';
import { CloudRain } from 'lucide-react';
import { formatMetar } from '../data/airport';
import type { WeatherPresetId, WeatherState } from '../types/sim';

interface WeatherPanelProps {
  weather: WeatherState;
  onApplyPreset: (preset: WeatherPresetId) => void;
  onUpdateWeather: (patch: Partial<WeatherState>) => void;
}

export const WeatherPanel: React.FC<WeatherPanelProps> = ({
  weather,
  onApplyPreset,
  onUpdateWeather,
}) => {
  const presets: { id: WeatherPresetId; label: string }[] = [
    { id: 'CAVOK', label: 'Céu Claro' },
    { id: 'CROSSWIND', label: 'Vento Cruzado' },
    { id: 'STORM', label: 'Tempestade' },
    { id: 'FOG_CAT3', label: 'Nevoeiro CAT III' },
    { id: 'SNOW', label: 'Neve / Gelo' },
    { id: 'DYNAMIC', label: 'Ciclo Dinâmico' },
  ];

  const formatHour = (h: number) => {
    const hh = Math.floor(h) % 24;
    const mm = Math.round((h - Math.floor(h)) * 60) % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  };

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0b1018] border border-slate-800 rounded-lg px-3 py-2">
        <div className="flex items-center gap-2">
          <CloudRain className="w-4 h-4 text-sky-400" />
          <span className="font-mono-tech text-sky-300 font-medium">{formatMetar(weather)}</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onApplyPreset(p.id)}
              className={`px-2.5 py-1 rounded border text-[11px] font-medium transition-colors whitespace-nowrap ${
                weather.preset === p.id
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                  : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 bg-[#0b1018] border border-slate-800 rounded-lg p-3 font-mono-tech">
        <div>
          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
            <span>HORA LOCAL</span>
            <span className="text-slate-100">{formatHour(weather.timeOfDayHours)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={23.9}
            step={0.1}
            value={weather.timeOfDayHours}
            onChange={(e) => onUpdateWeather({ timeOfDayHours: Number(e.target.value) })}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
            <span>DIREÇÃO VENTO</span>
            <span className="text-slate-100">{String(Math.round(weather.windDirectionDeg)).padStart(3, '0')}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            value={weather.windDirectionDeg}
            onChange={(e) => onUpdateWeather({ windDirectionDeg: Number(e.target.value) })}
            className="w-full accent-sky-400"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
            <span>VELOCIDADE VENTO</span>
            <span className="text-slate-100">{Math.round(weather.windSpeedKt)} kt</span>
          </div>
          <input
            type="range"
            min={0}
            max={45}
            value={weather.windSpeedKt}
            onChange={(e) => onUpdateWeather({ windSpeedKt: Number(e.target.value) })}
            className="w-full accent-sky-400"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
            <span>VISIBILIDADE</span>
            <span className="text-slate-100">{weather.visibilityM >= 1000 ? `${(weather.visibilityM / 1000).toFixed(1)} km` : `${weather.visibilityM} m`}</span>
          </div>
          <input
            type="range"
            min={200}
            max={20000}
            step={100}
            value={weather.visibilityM}
            onChange={(e) => onUpdateWeather({ visibilityM: Number(e.target.value) })}
            className="w-full accent-sky-400"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
            <span>TURBULÊNCIA</span>
            <span className="text-slate-100">{Math.round(weather.turbulence * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(weather.turbulence * 100)}
            onChange={(e) => onUpdateWeather({ turbulence: Number(e.target.value) / 100 })}
            className="w-full accent-amber-400"
          />
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
            <span>PRECIPITAÇÃO</span>
            <span className="text-slate-100">{weather.precipitation}</span>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {(['NONE', 'RAIN', 'STORM', 'SNOW'] as WeatherState['precipitation'][]).map((pr) => (
              <button
                key={pr}
                type="button"
                onClick={() =>
                  onUpdateWeather({
                    precipitation: pr,
                    precipitationIntensity: pr === 'NONE' ? 0 : pr === 'STORM' ? 0.9 : 0.6,
                  })
                }
                className={`py-1 rounded border text-[9px] ${
                  weather.precipitation === pr
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {pr === 'NONE' ? 'SECO' : pr === 'RAIN' ? 'CHUVA' : pr === 'STORM' ? 'TEMP' : 'NEVE'}
              </button>
            ))}
          </div>
        </div>

        <div>
          <div className="flex justify-between text-[11px] text-slate-400 mb-1">
            <span>TEMPERATURA</span>
            <span className="text-slate-100">{Math.round(weather.temperatureC)} °C</span>
          </div>
          <input
            type="range"
            min={-15}
            max={40}
            value={weather.temperatureC}
            onChange={(e) => onUpdateWeather({ temperatureC: Number(e.target.value) })}
            className="w-full accent-sky-400"
          />
        </div>

        <div className="flex items-end">
          <button
            type="button"
            onClick={() => onUpdateWeather({ dynamicEvolution: !weather.dynamicEvolution })}
            className={`w-full py-2 rounded border text-[11px] transition-colors ${
              weather.dynamicEvolution
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {weather.dynamicEvolution ? 'Evolução Dinâmica: ATIVA' : 'Evolução Dinâmica: FIXA'}
          </button>
        </div>
      </div>
    </div>
  );
};
