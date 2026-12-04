import React, { useEffect, useRef, useState } from 'react';
import { Radio, Wifi } from 'lucide-react';

interface RemoteTelemetryPacket {
  aircraftName?: string;
  iasKt?: number;
  altitudeFt?: number;
  headingDeg?: number;
  vsFpm?: number;
  gearDown?: boolean;
  flapsDeg?: number;
  apMaster?: boolean;
  onGround?: boolean;
}

export const RemoteTransmitterPage: React.FC<{ sessionId: string }> = ({ sessionId }) => {
  const [wsConnected, setWsConnected] = useState(false);
  const [simConnected, setSimConnected] = useState(false);
  const [telemetry, setTelemetry] = useState<RemoteTelemetryPacket>({});
  const [throttle, setThrottle] = useState(0.25);
  const [yaw, setYaw] = useState(0);
  const [pitch, setPitch] = useState(0);
  const [roll, setRoll] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/remote?session=${sessionId}&role=remote`);
    wsRef.current = ws;

    ws.onopen = () => setWsConnected(true);
    ws.onclose = () => setWsConnected(false);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'telemetry') {
          setSimConnected(true);
          setTelemetry(msg.data || {});
        } else if (msg.type === 'peer_status' || msg.type === 'session_joined') {
          if (msg.peers?.sim > 0) setSimConnected(true);
        }
      } catch {
        // Ignore malformed packets
      }
    };

    const bc = new BroadcastChannel(`aerosim_remote_${sessionId}`);
    bcRef.current = bc;
    bc.onmessage = (ev) => {
      if (ev.data?.type === 'telemetry') {
        setSimConnected(true);
        setTelemetry(ev.data.data || {});
      }
    };

    return () => {
      ws.close();
      bc.close();
    };
  }, [sessionId]);

  const sendPayload = (payload: Record<string, unknown>) => {
    const str = JSON.stringify(payload);
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(str);
    }
    bcRef.current?.postMessage(payload);
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      sendPayload({
        type: 'rc_input',
        pitch,
        roll,
        yaw,
        throttle,
      });
    }, 50);
    return () => clearInterval(timer);
  }, [pitch, roll, yaw, throttle]);

  const sendCommand = (actionId: string) => {
    sendPayload({ type: 'switch_cmd', actionId });
  };

  const GimbalPad = ({
    title,
    xVal,
    yVal,
    yLabel,
    xLabel,
    springY,
    onMove,
  }: {
    title: string;
    xVal: number;
    yVal: number;
    yLabel: string;
    xLabel: string;
    springY: boolean;
    onMove: (x: number, y: number) => void;
  }) => {
    const padRef = useRef<HTMLDivElement | null>(null);
    const activeRef = useRef(false);

    const updateFromClient = (clientX: number, clientY: number) => {
      const el = padRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const nx = Math.max(-1, Math.min(1, ((clientX - r.left) / r.width) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, -(((clientY - r.top) / r.height) * 2 - 1)));
      onMove(nx, ny);
    };

    return (
      <div className="bg-slate-900 border border-slate-700 rounded-xl p-3 flex flex-col items-center">
        <div className="text-xs font-mono-tech text-slate-400 mb-2">{title}</div>
        <div
          ref={padRef}
          onPointerDown={(e) => {
            activeRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            updateFromClient(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (activeRef.current) updateFromClient(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            activeRef.current = false;
            onMove(0, springY ? 0 : yVal);
          }}
          className="relative w-44 h-44 rounded-full bg-slate-950 border-2 border-slate-700 touch-none cursor-crosshair"
        >
          <div className="absolute inset-x-0 top-1/2 h-px bg-slate-800" />
          <div className="absolute inset-y-0 left-1/2 w-px bg-slate-800" />
          <div
            className="absolute w-9 h-9 -ml-4.5 -mt-4.5 rounded-full bg-amber-400 border-2 border-white shadow-lg pointer-events-none"
            style={{
              left: `${(xVal + 1) * 50}%`,
              top: `${(-yVal + 1) * 50}%`,
            }}
          />
        </div>
        <div className="flex justify-between w-full text-[10px] font-mono-tech text-slate-400 mt-2">
          <span>{xLabel}: {xVal.toFixed(2)}</span>
          <span>{yLabel}: {yVal.toFixed(2)}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#070b12] text-slate-100 p-4 flex flex-col justify-between">
      <div className="max-w-4xl w-full mx-auto space-y-4">
        <header className="flex flex-wrap items-center justify-between gap-3 bg-slate-900/90 border border-slate-800 rounded-xl px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Radio className="w-5 h-5 text-amber-400" />
            <div>
              <h1 className="font-display font-bold text-base tracking-wide">AEROSIM PRO · TRANSMISSOR REMOTO</h1>
              <div className="text-xs font-mono-tech text-slate-400">
                Sessão {sessionId} · {telemetry.aircraftName || 'Aguardando telemetria'}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-3 font-mono-tech text-xs">
            <span className={wsConnected ? 'text-emerald-400' : 'text-amber-400'}>
              <Wifi className="w-3.5 h-3.5 inline mr-1" />
              {wsConnected ? 'WS Online' : 'WS Offline'}
            </span>
            <span className={simConnected ? 'text-cyan-400' : 'text-slate-500'}>
              {simConnected ? 'Simulador Vinculado' : 'Aguardando Simulador'}
            </span>
          </div>
        </header>

        {/* Live Telemetry Strip */}
        <div className="grid grid-cols-4 gap-2 font-mono-tech text-center bg-slate-900 border border-slate-800 rounded-xl p-3">
          <div>
            <div className="text-[10px] text-slate-400">VELOCIDADE</div>
            <div className="text-lg font-bold text-sky-400">{Math.round(telemetry.iasKt || 0)} kt</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">ALTITUDE</div>
            <div className="text-lg font-bold text-emerald-400">{Math.round(telemetry.altitudeFt || 0)} ft</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">PROA</div>
            <div className="text-lg font-bold text-slate-100">{String(Math.round(telemetry.headingDeg || 0)).padStart(3, '0')}°</div>
          </div>
          <div>
            <div className="text-[10px] text-slate-400">RAZÃO VS</div>
            <div className="text-lg font-bold text-amber-300">{Math.round(telemetry.vsFpm || 0)} fpm</div>
          </div>
        </div>

        {/* Dual RC Gimbals */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 justify-items-center">
          <GimbalPad
            title="MANETE & LEME (MODE 2 ESQ)"
            xVal={yaw}
            yVal={throttle * 2 - 1}
            xLabel="LEME"
            yLabel="POTÊNCIA"
            springY={false}
            onMove={(nx, ny) => {
              setYaw(nx);
              setThrottle(Math.max(0, Math.min(1, (ny + 1) / 2)));
            }}
          />
          <GimbalPad
            title="ARFAGEM & ROLAGEM (DIR)"
            xVal={roll}
            yVal={pitch}
            xLabel="ROLL"
            yLabel="PITCH"
            springY={true}
            onMove={(nx, ny) => {
              setRoll(nx);
              setPitch(ny);
            }}
          />
        </div>

        {/* Remote Command Buttons */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 font-mono-tech text-xs">
          <button type="button" onClick={() => sendCommand('gearDown')} className="py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-400">
            TREM ({telemetry.gearDown ? 'DN' : 'UP'})
          </button>
          <button type="button" onClick={() => sendCommand('flapsCycle')} className="py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400">
            FLAPS ({Math.round(telemetry.flapsDeg || 0)}°)
          </button>
          <button type="button" onClick={() => sendCommand('apMaster')} className="py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-purple-400">
            AP ({telemetry.apMaster ? 'ON' : 'OFF'})
          </button>
          <button type="button" onClick={() => sendCommand('parkingBrake')} className="py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-red-400">
            FREIO ESTAC.
          </button>
          <button type="button" onClick={() => sendCommand('reverser')} className="py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-amber-400">
            REVERSO
          </button>
          <button type="button" onClick={() => sendCommand('landingLights')} className="py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-yellow-300">
            FAROL POUSO
          </button>
        </div>
      </div>
    </div>
  );
};
