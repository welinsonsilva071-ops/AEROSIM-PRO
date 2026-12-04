import { soundEngine } from '../audio/soundEngine';
import { AIRPORT_INFO, formatMetar } from '../data/airport';
import type {
  AircraftSpec,
  AircraftTelemetry,
  AtcChannel,
  AtcGuidance,
  AtcMessage,
  CockpitSwitches,
  WeatherState,
} from '../types/sim';

export type AtcIntent =
  | 'REQUEST_TAXI'
  | 'REQUEST_TAKEOFF'
  | 'REQUEST_VECTORS'
  | 'REQUEST_LANDING'
  | 'GO_AROUND'
  | 'EMERGENCY'
  | 'REQUEST_ATIS';

export function computeAtcGuidance(
  telemetry: AircraftTelemetry,
  switches: CockpitSwitches,
  currentState: AtcGuidance['clearanceState']
): AtcGuidance {
  // Determine preferred runway based on aircraft Z or ILS frequency
  const targetRunway: '18' | '36' =
    Math.abs(switches.nav1FreqMhz - AIRPORT_INFO.ils36FreqMhz) < 0.1
      ? '36'
      : Math.abs(switches.nav1FreqMhz - AIRPORT_INFO.ils18FreqMhz) < 0.1
      ? '18'
      : telemetry.z > 400
      ? '36'
      : '18';

  const thresholdZ = targetRunway === '18' ? AIRPORT_INFO.rwy18ThresholdZ : AIRPORT_INFO.rwy36ThresholdZ;
  const fafZ = targetRunway === '18' ? -7200 : 7200;

  const distThresholdM = Math.hypot(telemetry.x, telemetry.z - thresholdZ);
  const distanceToThresholdNm = distThresholdM / 1852;

  // If far from final or not aligned, vector toward FAF; otherwise vector onto runway centerline
  const alignedWithFinal =
    Math.abs(telemetry.x) < 1200 &&
    ((targetRunway === '18' && telemetry.z < thresholdZ) || (targetRunway === '36' && telemetry.z > thresholdZ));

  const targetX = 0;
  const targetZ = alignedWithFinal ? thresholdZ : fafZ;
  const dx = targetX - telemetry.x;
  const dz = targetZ - telemetry.z;
  const assignedHeadingDeg = ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360;

  const idealAltFt = Math.max(200, Math.min(4500, Math.round((distanceToThresholdNm * 318) / 100) * 100));
  const assignedAltitudeFt = telemetry.onGround ? 3000 : alignedWithFinal ? idealAltFt : 2500;

  let instructionSummary = 'Aguardando contato com a Torre';
  if (currentState === 'TAKEOFF') {
    instructionSummary = `Decolagem autorizada Pista ${targetRunway} · Suba para ${assignedAltitudeFt} ft`;
  } else if (currentState === 'VECTORS') {
    instructionSummary = `Voe proa ${String(Math.round(assignedHeadingDeg)).padStart(3, '0')}° · Mantenha ${assignedAltitudeFt} ft até interceptar ILS ${targetRunway}`;
  } else if (currentState === 'LANDING') {
    instructionSummary = `Autorizado pouso Pista ${targetRunway} · Distância ${distanceToThresholdNm.toFixed(1)} NM`;
  } else if (currentState === 'GO_AROUND') {
    instructionSummary = `Arremeta! Suba para 3000 ft na proa ${targetRunway === '18' ? '180' : '360'}°`;
  } else if (currentState === 'TAXI') {
    instructionSummary = `Autorizado táxi e alinhamento Pista ${targetRunway}`;
  }

  return {
    clearanceState: currentState,
    targetRunway,
    assignedHeadingDeg: Math.round(assignedHeadingDeg),
    assignedAltitudeFt,
    distanceToThresholdNm,
    instructionSummary,
  };
}

export function speakAtcPortuguese(text: string, enabled: boolean) {
  if (!enabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    soundEngine.playRadioSquelch();
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'pt-BR';
    utter.rate = 1.07;
    utter.pitch = 0.92;
    utter.volume = 0.85;
    const voices = window.speechSynthesis.getVoices();
    const ptVoice = voices.find((v) => v.lang.toLowerCase().startsWith('pt'));
    if (ptVoice) utter.voice = ptVoice;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis failures
  }
}

export function parsePilotVoiceTranscript(transcript: string): AtcIntent {
  const t = transcript.toLowerCase();
  if (t.includes('emerg') || t.includes('mayday') || t.includes('pan')) return 'EMERGENCY';
  if (t.includes('arremet')) return 'GO_AROUND';
  if (t.includes('pouso') || t.includes('pousar') || t.includes('aterris')) return 'REQUEST_LANDING';
  if (t.includes('vetor') || t.includes('aprox') || t.includes('ils') || t.includes('rumo')) return 'REQUEST_VECTORS';
  if (t.includes('decol')) return 'REQUEST_TAKEOFF';
  if (t.includes('tempo') || t.includes('atis') || t.includes('vento') || t.includes('metar')) return 'REQUEST_ATIS';
  if (t.includes('táxi') || t.includes('taxi') || t.includes('alinhar')) return 'REQUEST_TAXI';
  return 'REQUEST_VECTORS';
}

export function generateAtcExchange(
  intent: AtcIntent,
  channel: AtcChannel,
  spec: AircraftSpec,
  telemetry: AircraftTelemetry,
  switches: CockpitSwitches,
  weather: WeatherState,
  guidance: AtcGuidance
): { pilotMsg: AtcMessage; towerMsg: AtcMessage; nextClearance: AtcGuidance['clearanceState'] } {
  const callsign = `${spec.shortName} Alfa`;
  const nowStr = new Date().toLocaleTimeString('pt-BR', { hour12: false });
  const windStr = `vento ${String(Math.round(weather.windDirectionDeg)).padStart(3, '0')} graus com ${Math.round(weather.windSpeedKt)} nós`;
  const qnhStr = `QNH ${Math.round(weather.qnhHpa)}`;
  const rwy = guidance.targetRunway;

  let pilotText = '';
  let towerText = '';
  let nextClearance: AtcGuidance['clearanceState'] = guidance.clearanceState;

  switch (intent) {
    case 'REQUEST_TAXI':
      pilotText = `Torre ${AIRPORT_INFO.icao}, ${callsign}, pronto para táxi e alinhamento pista ${rwy}.`;
      towerText = `${callsign}, Torre ${AIRPORT_INFO.icao}. Táxi autorizado e mantenha posição na cabeceira ${rwy}, ${qnhStr}.`;
      nextClearance = 'TAXI';
      break;
    case 'REQUEST_TAKEOFF':
      pilotText = `Torre ${AIRPORT_INFO.icao}, ${callsign}, cabeceira ${rwy}, pronto para decolagem.`;
      if (telemetry.flapsDeg < 5) {
        towerText = `${callsign}, autorizado decolagem pista ${rwy}, ${windStr}, ${qnhStr}. Atenção: verifique configuração de flaps.`;
      } else {
        towerText = `${callsign}, autorizado decolagem pista ${rwy}, ${windStr}, ${qnhStr}. Boa decolagem, reporte cruzando 1500 pés.`;
      }
      nextClearance = 'TAKEOFF';
      break;
    case 'REQUEST_VECTORS': {
      const hdgStr = String(Math.round(guidance.assignedHeadingDeg)).padStart(3, '0');
      const ilsFreq = rwy === '18' ? AIRPORT_INFO.ils18FreqMhz.toFixed(2) : AIRPORT_INFO.ils36FreqMhz.toFixed(2);
      pilotText = `Aproximação ${AIRPORT_INFO.icao}, ${callsign}, solicita vetores para pouso pista ${rwy}.`;
      towerText = `${callsign}, contato radar positivo a ${guidance.distanceToThresholdNm.toFixed(1)} milhas. Voe proa ${hdgStr}, desça para ${guidance.assignedAltitudeFt} pés, ILS pista ${rwy} frequência ${ilsFreq}.`;
      nextClearance = 'VECTORS';
      break;
    }
    case 'REQUEST_LANDING':
      pilotText = `Torre ${AIRPORT_INFO.icao}, ${callsign}, na final pista ${rwy}, solicita pouso.`;
      if (spec.retractableGear && !switches.gearDown) {
        towerText = `${callsign}, ATENÇÃO! Trem de pouso recolhido! Baixe o trem antes de pousar. Pista ${rwy} livre, ${windStr}.`;
      } else {
        towerText = `${callsign}, autorizado pouso pista ${rwy}, ${windStr}, ${qnhStr}. Pista seca ou conforme boletim.`;
      }
      nextClearance = 'LANDING';
      break;
    case 'GO_AROUND':
      pilotText = `Torre ${AIRPORT_INFO.icao}, ${callsign}, arremetendo pista ${rwy}!`;
      towerText = `${callsign}, ciente arremetida! Mantenha proa da pista, suba para 3000 pés e reporte no través.`;
      nextClearance = 'GO_AROUND';
      break;
    case 'EMERGENCY':
      pilotText = `MAYDAY, Torre ${AIRPORT_INFO.icao}, ${callsign}, declarando emergência a bordo, solicita pouso imediato!`;
      towerText = `${callsign}, Torre ${AIRPORT_INFO.icao} copiou MAYDAY! Acione transponder 7700. Todas as pistas liberadas, autorizado pouso imediato pista ${rwy}, ${windStr}, ${qnhStr}. Equipes em alerta.`;
      nextClearance = 'LANDING';
      break;
    case 'REQUEST_ATIS':
      pilotText = `${AIRPORT_INFO.icao} Informação, ${callsign}, solicita boletim meteorológico ATIS.`;
      towerText = `ATIS ${AIRPORT_INFO.icao}: ${formatMetar(weather)}. Pista em uso ${rwy}. ${windStr}, visibilidade ${Math.round(weather.visibilityM)} metros, ${qnhStr}.`;
      break;
  }

  return {
    pilotMsg: {
      id: `p_${Date.now()}_${Math.random()}`,
      timestamp: nowStr,
      sender: 'PILOTO',
      channel,
      text: pilotText,
    },
    towerMsg: {
      id: `t_${Date.now()}_${Math.random()}`,
      timestamp: nowStr,
      sender: intent === 'REQUEST_ATIS' ? 'ATIS' : 'TORRE',
      channel: intent === 'REQUEST_ATIS' ? 'ATIS' : channel,
      text: towerText,
    },
    nextClearance,
  };
}
