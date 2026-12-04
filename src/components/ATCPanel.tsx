import React, { useState } from 'react';
import { Mic, MicOff, Radio, Volume2, VolumeX } from 'lucide-react';
import { AIRPORT_INFO } from '../data/airport';
import type { AtcIntent } from '../sim/atcEngine';
import type { AtcChannel, AtcGuidance, AtcMessage } from '../types/sim';

interface ATCPanelProps {
  channel: AtcChannel;
  onChangeChannel: (ch: AtcChannel) => void;
  guidance: AtcGuidance;
  messages: AtcMessage[];
  voiceEnabled: boolean;
  onToggleVoice: () => void;
  onSendIntent: (intent: AtcIntent) => void;
  onTuneIlsFromTower: (rwy: '18' | '36') => void;
  onVoiceTranscript: (text: string) => void;
}

export const ATCPanel: React.FC<ATCPanelProps> = ({
  channel,
  onChangeChannel,
  guidance,
  messages,
  voiceEnabled,
  onToggleVoice,
  onSendIntent,
  onTuneIlsFromTower,
  onVoiceTranscript,
}) => {
  const [listening, setListening] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);

  const channels: { id: AtcChannel; label: string; freq: string }[] = [
    { id: 'TWR', label: 'Torre', freq: AIRPORT_INFO.towerFreq },
    { id: 'GND', label: 'Solo', freq: AIRPORT_INFO.groundFreq },
    { id: 'APP', label: 'Aprox.', freq: AIRPORT_INFO.approachFreq },
    { id: 'ATIS', label: 'ATIS', freq: AIRPORT_INFO.atisFreq },
  ];

  const handlePushToTalk = () => {
    setMicError(null);
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicError('Reconhecimento de voz não suportado neste navegador. Use os botões de fonia.');
      return;
    }

    try {
      const rec = new SpeechRec() as {
        lang: string;
        interimResults: boolean;
        maxAlternatives: number;
        onresult: (ev: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
        onerror: () => void;
        onend: () => void;
        start: () => void;
      };
      rec.lang = 'pt-BR';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (event) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) onVoiceTranscript(transcript);
      };
      rec.onerror = () => {
        setListening(false);
        setMicError('Microfone indisponível ou bloqueado. Use os botões de fonia abaixo.');
      };
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
      setMicError('Falha ao iniciar microfone.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs">
      {/* Left: Radio Stack & Real-Time Guidance */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-display font-semibold text-slate-200">
            <Radio className="w-4 h-4 text-cyan-400" />
            <span>Torre {AIRPORT_INFO.icao} · Fonia VHF</span>
          </div>
          <button
            type="button"
            onClick={onToggleVoice}
            className="flex items-center gap-1.5 px-2 py-1 rounded border border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500 text-[11px]"
          >
            {voiceEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-400" /> : <VolumeX className="w-3.5 h-3.5 text-slate-500" />}
            <span>{voiceEnabled ? 'Voz Torre ON' : 'Voz Muda'}</span>
          </button>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {channels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onChangeChannel(ch.id)}
              className={`py-1.5 px-1 rounded border font-mono-tech text-[10px] transition-colors ${
                channel === ch.id
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              <div>{ch.label}</div>
              <div className="text-[9px] opacity-80">{ch.freq}</div>
            </button>
          ))}
        </div>

        <div className="bg-slate-900/90 border border-slate-800 rounded p-2.5 space-y-1 font-mono-tech">
          <div className="text-[10px] text-cyan-400">ORIENTAÇÃO RADAR EM TEMPO REAL</div>
          <div className="text-slate-100 text-[11px] leading-snug">{guidance.instructionSummary}</div>
          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
            <span>PROA {String(guidance.assignedHeadingDeg).padStart(3, '0')}°</span>
            <span>ALT {guidance.assignedAltitudeFt} ft</span>
            <span>DIST {guidance.distanceToThresholdNm.toFixed(1)} NM</span>
          </div>
          <button
            type="button"
            onClick={() => onTuneIlsFromTower(guidance.targetRunway)}
            className="w-full mt-1.5 py-1 rounded bg-cyan-500/15 border border-cyan-500/50 text-cyan-300 hover:bg-cyan-500/25 text-[11px]"
          >
            Sintonizar ILS Pista {guidance.targetRunway} ({guidance.targetRunway === '18' ? '110.30' : '111.70'})
          </button>
        </div>
      </div>

      {/* Center: Quick Phraseology & Voice PTT */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-display font-semibold text-slate-200">Comunicação Piloto ↔ Torre</span>
          <button
            type="button"
            onClick={handlePushToTalk}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded border font-mono-tech text-[11px] font-semibold transition-colors ${
              listening
                ? 'bg-red-500/25 border-red-400 text-red-200'
                : 'bg-emerald-600/25 border-emerald-400 text-emerald-200 hover:bg-emerald-600/35'
            }`}
          >
            {listening ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
            <span>{listening ? 'Ouvindo PTT...' : 'Falar (PTT Voz)'}</span>
          </button>
        </div>

        {micError && <div className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-800/60 rounded px-2 py-1">{micError}</div>}

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => onSendIntent('REQUEST_TAXI')}
            className="px-2 py-2 rounded border border-slate-700 bg-slate-900 hover:border-cyan-500 text-slate-200 text-left text-[11px]"
          >
            Solicitar Táxi / Alinhamento
          </button>
          <button
            type="button"
            onClick={() => onSendIntent('REQUEST_TAKEOFF')}
            className="px-2 py-2 rounded border border-slate-700 bg-slate-900 hover:border-cyan-500 text-slate-200 text-left text-[11px]"
          >
            Solicitar Decolagem
          </button>
          <button
            type="button"
            onClick={() => onSendIntent('REQUEST_VECTORS')}
            className="px-2 py-2 rounded border border-slate-700 bg-slate-900 hover:border-cyan-500 text-slate-200 text-left text-[11px]"
          >
            Pedir Vetores para Pouso
          </button>
          <button
            type="button"
            onClick={() => onSendIntent('REQUEST_LANDING')}
            className="px-2 py-2 rounded border border-slate-700 bg-slate-900 hover:border-cyan-500 text-slate-200 text-left text-[11px]"
          >
            Autorização de Pouso
          </button>
          <button
            type="button"
            onClick={() => onSendIntent('REQUEST_ATIS')}
            className="px-2 py-2 rounded border border-slate-700 bg-slate-900 hover:border-cyan-500 text-slate-200 text-left text-[11px]"
          >
            Boletim ATIS / Tempo
          </button>
          <button
            type="button"
            onClick={() => onSendIntent('EMERGENCY')}
            className="px-2 py-2 rounded border border-red-800/70 bg-red-950/30 hover:border-red-500 text-red-300 text-left text-[11px]"
          >
            Declarar Emergência (Mayday)
          </button>
        </div>
      </div>

      {/* Right: Live ATC Transcript Log */}
      <div className="bg-[#0b1018] border border-slate-800 rounded-lg p-3 flex flex-col">
        <div className="font-display font-semibold text-slate-200 mb-2">Transcrição da Fonia</div>
        <div className="flex-1 max-h-40 overflow-y-auto space-y-1.5 pr-1 font-mono-tech text-[11px]">
          {messages.length === 0 ? (
            <div className="text-slate-500">Sem transmissões recentes. Selecione uma chamada ou use o microfone PTT.</div>
          ) : (
            messages.slice(-8).map((msg) => (
              <div
                key={msg.id}
                className={`p-1.5 rounded border ${
                  msg.sender === 'PILOTO'
                    ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                    : 'bg-cyan-950/30 border-cyan-900/50 text-cyan-200'
                }`}
              >
                <div className="flex justify-between text-[9px] opacity-75 mb-0.5">
                  <span>{msg.sender} · {msg.channel}</span>
                  <span>{msg.timestamp}</span>
                </div>
                <div className="leading-snug">{msg.text}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
