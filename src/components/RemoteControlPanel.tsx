import React, { useState } from 'react';
import { Copy, Gamepad2, RadioReceiver } from 'lucide-react';
import type { ControlInputs, RemoteControlState } from '../types/sim';

interface RemoteControlPanelProps {
  remoteState: RemoteControlState;
  currentInputs: ControlInputs;
  onToggleRemoteEnabled: () => void;
  onSetVirtualStick: (patch: Partial<ControlInputs>) => void;
}

export const RemoteControlPanel: React.FC<RemoteControlPanelProps> = ({
  remoteState,
  currentInputs,
  onToggleRemoteEnabled,
  onSetVirtualStick,
}) => {
  const [copied, setCopied] = useState(false);

  const remoteUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?mode=remote&session=${remoteState.sessionId}`
      : '';

  const copyLink = () => {
    if (!remoteUrl) return;
    navigator.clipboard?.writeText(remoteUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
      {/* 1. Hardware Gamepad / Joystick / HOTAS */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-semibold text-slate-200">
            <Gamepad2 className="w-4 h-4 text-emerald-400" />
            <span>Controle Hardware / HOTAS</span>
          </div>
          <span className={`font-mono-tech text-[10px] ${remoteState.gamepadConnected ? 'text-emerald-400' : 'text-slate-500'}`}>
            {remoteState.gamepadConnected ? 'CONECTADO' : 'AGUARDANDO USB/BT'}
          </span>
        </div>

        <div className="bg-slate-900/80 border border-slate-800 rounded p-2 font-mono-tech text-[11px] text-slate-300">
          {remoteState.gamepadConnected
            ? remoteState.gamepadName
            : 'Conecte um controle Xbox, PlayStation ou manche USB e mova qualquer eixo para ativar.'}
        </div>

        <div className="grid grid-cols-2 gap-2 font-mono-tech text-[10px]">
          <div className="bg-slate-900 p-1.5 rounded border border-slate-800">
            <div className="text-slate-400">ARFAGEM (PITCH)</div>
            <div className="text-sky-300">{currentInputs.pitch.toFixed(2)}</div>
          </div>
          <div className="bg-slate-900 p-1.5 rounded border border-slate-800">
            <div className="text-slate-400">ROLAGEM (ROLL)</div>
            <div className="text-sky-300">{currentInputs.roll.toFixed(2)}</div>
          </div>
          <div className="bg-slate-900 p-1.5 rounded border border-slate-800">
            <div className="text-slate-400">LEME (YAW)</div>
            <div className="text-sky-300">{currentInputs.yaw.toFixed(2)}</div>
          </div>
          <div className="bg-slate-900 p-1.5 rounded border border-slate-800">
            <div className="text-slate-400">MANETE</div>
            <div className="text-amber-300">{Math.round(currentInputs.throttle * 100)}%</div>
          </div>
        </div>
      </div>

      {/* 2. WebSocket Remote Flight Control Link */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-semibold text-slate-200">
            <RadioReceiver className="w-4 h-4 text-amber-400" />
            <span>Link Remoto WebSocket / RC</span>
          </div>
          <button
            type="button"
            onClick={onToggleRemoteEnabled}
            className={`px-2.5 py-1 rounded border font-mono-tech text-[10px] ${
              remoteState.enabled
                ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            {remoteState.enabled ? 'RECEPTOR ON' : 'RECEPTOR OFF'}
          </button>
        </div>

        <div className="font-mono-tech text-[11px] bg-slate-900/80 border border-slate-800 rounded p-2 space-y-1">
          <div className="flex justify-between text-slate-400">
            <span>Sessão: <strong className="text-slate-100">{remoteState.sessionId}</strong></span>
            <span className={remoteState.wsConnected ? 'text-emerald-400' : 'text-amber-400'}>
              {remoteState.wsConnected ? `Online (${remoteState.remotePeers} remotos)` : 'Conectando...'}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 truncate">{remoteUrl}</div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={copyLink}
            className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded border border-slate-700 bg-slate-900 hover:border-amber-400 text-slate-200 text-[11px]"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{copied ? 'Link Copiado!' : 'Copiar Link Controle Remoto'}</span>
          </button>
          <a
            href={`/?mode=remote&session=${remoteState.sessionId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-2 rounded border border-amber-500/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 text-[11px] font-medium whitespace-nowrap"
          >
            Abrir Transmissor
          </a>
        </div>
      </div>

      {/* 3. Integrated Dual-Axis Remote Sliders (for direct touch/mouse RC piloting) */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-display font-semibold text-slate-200">Rádio Controle Virtual</span>
          <button
            type="button"
            onClick={() => onSetVirtualStick({ pitch: 0, roll: 0, yaw: 0 })}
            className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900 text-slate-300 text-[10px] font-mono-tech"
          >
            Centralizar
          </button>
        </div>

        <div className="space-y-1.5 font-mono-tech text-[10px]">
          <div>
            <div className="flex justify-between text-slate-400">
              <span>ARFAGEM (UP/DN)</span>
              <span>{currentInputs.pitch.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              value={Math.round(currentInputs.pitch * 100)}
              onChange={(e) => onSetVirtualStick({ pitch: Number(e.target.value) / 100 })}
              className="w-full accent-amber-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-400">
              <span>ROLAGEM (ESQ/DIR)</span>
              <span>{currentInputs.roll.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              value={Math.round(currentInputs.roll * 100)}
              onChange={(e) => onSetVirtualStick({ roll: Number(e.target.value) / 100 })}
              className="w-full accent-amber-400"
            />
          </div>
          <div>
            <div className="flex justify-between text-slate-400">
              <span>LEME / DIREÇÃO SOLO</span>
              <span>{currentInputs.yaw.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min={-100}
              max={100}
              value={Math.round(currentInputs.yaw * 100)}
              onChange={(e) => onSetVirtualStick({ yaw: Number(e.target.value) / 100 })}
              className="w-full accent-sky-400"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
