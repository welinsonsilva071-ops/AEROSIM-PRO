import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  ClipboardCheck,
  FileDown,
  MapPin,
  Pause,
  Plane,
  Play,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { soundEngine } from './audio/soundEngine';
import { ATCPanel } from './components/ATCPanel';
import { AvionicsDisplay } from './components/AvionicsDisplay';
import { CockpitPanel } from './components/CockpitPanel';
import { FlightDeckConsole } from './components/FlightDeckConsole';
import { FlightLogModal } from './components/FlightLogModal';
import { FlightSimViewport } from './components/FlightSimViewport';
import { PreFlightModal } from './components/PreFlightModal';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { RemoteControlPanel } from './components/RemoteControlPanel';
import { RemoteTransmitterPage } from './components/RemoteTransmitterPage';
import { WeatherPanel } from './components/WeatherPanel';

const GAME_ICON_IMG = '/src/assets/images/aerosim_app_icon_1796396719298.jpg';
const GAME_COVER_IMG = '/src/assets/images/aerosim_cover_art_1796396719154.jpg';
import { AIRCRAFT_CATALOG, AIRCRAFT_LIST } from './data/aircraft';
import { AIRPORT_INFO, setActiveBrazilianState, WEATHER_PRESETS } from './data/airport';
import { BRAZIL_STATES, BRAZIL_STATES_MAP } from './data/brazilStates';
import {
  computeAtcGuidance,
  generateAtcExchange,
  parsePilotVoiceTranscript,
  speakAtcPortuguese,
  type AtcIntent,
} from './sim/atcEngine';
import { FlightLogger } from './sim/flightLogger';
import {
  createInitialSimState,
  stepFlightPhysics,
  type SimInternalState,
} from './sim/flightPhysics';
import { useDeviceTilt } from './hooks/useDeviceTilt';
import type {
  AircraftId,
  AircraftTelemetry,
  AtcChannel,
  AtcGuidance,
  AtcMessage,
  AutopilotState,
  CameraMode,
  CockpitSwitches,
  ControlInputs,
  GameScreenState,
  RemoteControlState,
  WeatherPresetId,
  WeatherState,
} from './types/sim';

type AuxTab = 'avionics' | 'cockpit' | 'atc' | 'weather' | 'remote';
type StartScenario = 'RUNWAY_18' | 'APPROACH_18' | 'APPROACH_36';

function createDefaultSwitches(specId: AircraftId, scenario: StartScenario): CockpitSwitches {
  const isAirborne = scenario !== 'RUNWAY_18';
  const spec = AIRCRAFT_CATALOG[specId];
  return {
    battery: true,
    avionics: true,
    apu: false,
    engineIgn: [true, spec.engines >= 2, spec.engines >= 3, spec.engines >= 4],
    fuelValve: [true, true, true, true],
    navLights: true,
    beaconLights: true,
    strobeLights: isAirborne,
    landingLights: isAirborne,
    taxiLights: !isAirborne,
    antiIce: false,
    parkingBrake: !isAirborne,
    gearDown: true,
    flapsDetent: isAirborne ? 2 : 1,
    spoilersArmed: isAirborne,
    spoilersDeployed: false,
    reverserActive: false,
    autobrake: isAirborne ? 'MED' : 'OFF',
    transponderCode: '1200',
    nav1FreqMhz: scenario === 'APPROACH_36' ? AIRPORT_INFO.ils36FreqMhz : AIRPORT_INFO.ils18FreqMhz,
    qnhHpa: 1015,
    masterCautionAck: false,
    fuelDumpActive: false,
  };
}

function createDefaultAutopilot(specId: AircraftId, scenario: StartScenario): AutopilotState {
  const spec = AIRCRAFT_CATALOG[specId];
  return {
    master: false,
    hdgHold: true,
    targetHeadingDeg: scenario === 'APPROACH_36' ? 360 : 180,
    altHold: true,
    targetAltitudeFt: 3500,
    spdHold: false,
    targetSpeedKt: Math.round(spec.cruiseSpeedKt * 0.65),
    vsMode: false,
    targetVsFpm: 800,
    aprMode: scenario !== 'RUNWAY_18',
    locCaptured: false,
    gsCaptured: false,
  };
}

function createDefaultWeather(preset: WeatherPresetId = 'CAVOK'): WeatherState {
  return {
    preset,
    dynamicEvolution: preset === 'DYNAMIC',
    ...WEATHER_PRESETS[preset],
  };
}

export default function App() {
  const urlParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  if (urlParams.get('mode') === 'remote') {
    const remoteSess = (urlParams.get('session') || 'AERO01').toUpperCase();
    return <RemoteTransmitterPage sessionId={remoteSess} />;
  }

  return <FlightSimulatorApp />;
}

function FlightSimulatorApp() {
  const [screenState, setScreenState] = useState<GameScreenState>('TITLE');
  const [selectedUf, setSelectedUf] = useState<string>('SP');
  const [aircraftId, setAircraftId] = useState<AircraftId>('B747');
  const [scenario, setScenario] = useState<StartScenario>('RUNWAY_18');
  const [cameraMode, setCameraMode] = useState<CameraMode>('cockpit');
  const [auxDrawerOpen, setAuxDrawerOpen] = useState(false);
  const [activeAuxTab, setActiveAuxTab] = useState<AuxTab>('atc');
  const [muted, setMuted] = useState(false);
  const [assistedFlight, setAssistedFlight] = useState(true);
  const [showPreFlightModal, setShowPreFlightModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [viewportMetrics, setViewportMetrics] = useState(() => {
    if (typeof window === 'undefined') return { w: 1280, h: 720 };
    return { w: window.innerWidth, h: window.innerHeight };
  });

  useEffect(() => {
    const syncViewport = () => {
      setViewportMetrics({ w: window.innerWidth, h: window.innerHeight });
    };
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
    };
  }, []);

  const compactLandscape = viewportMetrics.w > viewportMetrics.h && viewportMetrics.h <= 540;
  const isPortraitMobile = viewportMetrics.w < 640 && viewportMetrics.h >= viewportMetrics.w;

  const tilt = useDeviceTilt();
  const tiltRef = useRef(tilt);
  tiltRef.current = tilt;

  const activeBrazilState = BRAZIL_STATES_MAP[selectedUf] ?? BRAZIL_STATES_MAP['SP'];
  const spec = AIRCRAFT_CATALOG[aircraftId];

  const simStateRef = useRef<SimInternalState>(createInitialSimState(spec, scenario));
  const switchesRef = useRef<CockpitSwitches>(createDefaultSwitches(aircraftId, scenario));
  const autopilotRef = useRef<AutopilotState>(createDefaultAutopilot(aircraftId, scenario));
  const weatherRef = useRef<WeatherState>(createDefaultWeather('CAVOK'));
  const assistedRef = useRef(assistedFlight);
  assistedRef.current = assistedFlight;

  const inputsRef = useRef<ControlInputs>({
    pitch: 0,
    roll: 0,
    yaw: 0,
    throttle: 0,
    brake: false,
    trimPitch: 0,
  });
  const virtualStickRef = useRef<Partial<ControlInputs>>({});
  const remoteStickRef = useRef<Partial<ControlInputs> | null>(null);
  const heldKeysRef = useRef<Record<string, boolean>>({});
  const loggerRef = useRef<FlightLogger>(new FlightLogger());

  const initialStep = useMemo(
    () =>
      stepFlightPhysics(
        createInitialSimState(spec, scenario),
        spec,
        switchesRef.current,
        autopilotRef.current,
        inputsRef.current,
        weatherRef.current,
        0.016,
        0,
        true
      ).telemetry,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const telemetryRef = useRef<AircraftTelemetry>(initialStep);

  const [telemetryUi, setTelemetryUi] = useState<AircraftTelemetry>(initialStep);
  const [switchesUi, setSwitchesUi] = useState<CockpitSwitches>(switchesRef.current);
  const [autopilotUi, setAutopilotUi] = useState<AutopilotState>(autopilotRef.current);
  const [weatherUi, setWeatherUi] = useState<WeatherState>(weatherRef.current);
  const [inputsUi, setInputsUi] = useState<ControlInputs>(inputsRef.current);
  const lastUiSyncRef = useRef(0);

  const [atcChannel, setAtcChannel] = useState<AtcChannel>('TWR');
  const [atcVoiceEnabled, setAtcVoiceEnabled] = useState(true);
  const [atcClearance, setAtcClearance] = useState<AtcGuidance['clearanceState']>('NONE');
  const [atcMessages, setAtcMessages] = useState<AtcMessage[]>([]);
  const [atcGuidance, setAtcGuidance] = useState<AtcGuidance>(() =>
    computeAtcGuidance(initialStep, switchesRef.current, 'NONE')
  );

  const sessionId = useMemo(() => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let s = 'AER';
    for (let i = 0; i < 3; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }, []);
  const [remoteState, setRemoteState] = useState<RemoteControlState>({
    enabled: true,
    sessionId,
    wsConnected: false,
    remotePeers: 0,
    gamepadConnected: false,
    gamepadName: '',
    lastRemotePacketAt: 0,
    remoteOverrideActive: false,
  });
  const wsRef = useRef<WebSocket | null>(null);
  const bcRef = useRef<BroadcastChannel | null>(null);

  const resetSimulation = useCallback(
    (nextAircraftId: AircraftId, nextScenario: StartScenario) => {
      const nextSpec = AIRCRAFT_CATALOG[nextAircraftId];
      const nextSim = createInitialSimState(nextSpec, nextScenario);
      const nextSw = createDefaultSwitches(nextAircraftId, nextScenario);
      const nextAp = createDefaultAutopilot(nextAircraftId, nextScenario);
      const isAir = nextScenario !== 'RUNWAY_18';

      simStateRef.current = nextSim;
      switchesRef.current = nextSw;
      autopilotRef.current = nextAp;
      inputsRef.current = {
        pitch: 0,
        roll: 0,
        yaw: 0,
        throttle: isAir ? 0.55 : 0,
        brake: false,
        trimPitch: 0,
      };
      virtualStickRef.current = {};
      loggerRef.current.reset(nextSim.fuelKg);
      loggerRef.current.addEvent(
        0,
        'ENGINE',
        `Sessão iniciada: ${nextSpec.name} (${nextScenario === 'RUNWAY_18' ? 'Cabeceira Pista 18' : nextScenario})`
      );

      const { telemetry } = stepFlightPhysics(
        simStateRef.current,
        nextSpec,
        switchesRef.current,
        autopilotRef.current,
        inputsRef.current,
        weatherRef.current,
        0.016,
        0,
        assistedRef.current
      );
      telemetryRef.current = telemetry;
      setTelemetryUi(telemetry);
      setSwitchesUi({ ...nextSw });
      setAutopilotUi({ ...nextAp });
      setInputsUi({ ...inputsRef.current });
      setAtcClearance('NONE');
      setAtcMessages([]);
    },
    []
  );

  const handleSelectState = (uf: string) => {
    setSelectedUf(uf);
    setActiveBrazilianState(uf);
    resetSimulation(aircraftId, scenario);
  };

  const handleSelectAircraft = (id: AircraftId) => {
    setAircraftId(id);
    resetSimulation(id, scenario);
  };

  const handleSelectScenario = (sc: StartScenario) => {
    setScenario(sc);
    resetSimulation(aircraftId, sc);
  };

  const updateSwitches = useCallback((patch: Partial<CockpitSwitches>) => {
    soundEngine.playSwitchClick();
    const next = { ...switchesRef.current, ...patch };
    switchesRef.current = next;
    setSwitchesUi(next);
    if (patch.gearDown !== undefined) {
      soundEngine.playHydraulicActuator();
      loggerRef.current.addEvent(
        telemetryRef.current.flightTimeSec,
        'GEAR',
        patch.gearDown ? 'Trem de pouso comandado PARA BAIXO' : 'Trem de pouso comandado PARA CIMA'
      );
    }
    if (patch.flapsDetent !== undefined) {
      soundEngine.playHydraulicActuator();
      loggerRef.current.addEvent(
        telemetryRef.current.flightTimeSec,
        'FLAPS',
        `Flaps ajustados para ${patch.flapsDetent * 10}°`
      );
    }
    if (patch.fuelDumpActive !== undefined) {
      loggerRef.current.addEvent(
        telemetryRef.current.flightTimeSec,
        'FUEL',
        patch.fuelDumpActive ? 'Despejo de combustível (Fuel Jettison) ATIVADO' : 'Despejo de combustível DESATIVADO'
      );
    }
  }, []);

  const updateAutopilot = useCallback((patch: Partial<AutopilotState>) => {
    soundEngine.playSwitchClick();
    const next = { ...autopilotRef.current, ...patch };
    autopilotRef.current = next;
    setAutopilotUi(next);
    if (patch.master !== undefined) {
      loggerRef.current.addEvent(
        telemetryRef.current.flightTimeSec,
        'AUTOPILOT',
        patch.master ? 'Piloto Automático ATIVADO' : 'Piloto Automático DESATIVADO'
      );
    }
  }, []);

  const handle3DOrRemoteAction = useCallback(
    (actionId: string) => {
      const sw = switchesRef.current;
      switch (actionId) {
        case 'battery':
          updateSwitches({ battery: !sw.battery });
          break;
        case 'avionics':
          updateSwitches({ avionics: !sw.avionics });
          break;
        case 'engineIgn': {
          const allOn = sw.engineIgn[0];
          updateSwitches({ engineIgn: [!allOn, !allOn, !allOn, !allOn] });
          break;
        }
        case 'gearDown':
          if (AIRCRAFT_CATALOG[aircraftId].retractableGear) {
            updateSwitches({ gearDown: !sw.gearDown });
          }
          break;
        case 'flapsCycle':
          updateSwitches({ flapsDetent: (sw.flapsDetent + 1) % 5 });
          break;
        case 'parkingBrake':
          updateSwitches({ parkingBrake: !sw.parkingBrake });
          break;
        case 'apMaster':
          updateAutopilot({ master: !autopilotRef.current.master });
          break;
        case 'landingLights':
          updateSwitches({ landingLights: !sw.landingLights });
          break;
        case 'reverser':
          if (AIRCRAFT_CATALOG[aircraftId].hasReverseThrust) {
            updateSwitches({ reverserActive: !sw.reverserActive });
          }
          break;
      }
    },
    [aircraftId, updateAutopilot, updateSwitches]
  );

  useEffect(() => {
    if (!remoteState.enabled) {
      wsRef.current?.close();
      wsRef.current = null;
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws/remote?session=${sessionId}&role=sim`);
    wsRef.current = ws;

    ws.onopen = () => setRemoteState((s) => ({ ...s, wsConnected: true }));
    ws.onclose = () => setRemoteState((s) => ({ ...s, wsConnected: false }));

    const handlePacket = (raw: unknown) => {
      try {
        const msg = typeof raw === 'string' ? JSON.parse(raw) : (raw as Record<string, unknown>);
        if (msg.type === 'rc_input') {
          remoteStickRef.current = {
            pitch: Number(msg.pitch) || 0,
            roll: Number(msg.roll) || 0,
            yaw: Number(msg.yaw) || 0,
            throttle: typeof msg.throttle === 'number' ? msg.throttle : undefined,
          };
          setRemoteState((s) => ({ ...s, lastRemotePacketAt: performance.now(), remoteOverrideActive: true }));
        } else if (msg.type === 'switch_cmd' && typeof msg.actionId === 'string') {
          handle3DOrRemoteAction(msg.actionId);
        } else if (msg.type === 'peer_status' || msg.type === 'session_joined') {
          const peers = msg.peers as { remote?: number } | undefined;
          setRemoteState((s) => ({ ...s, remotePeers: peers?.remote ?? s.remotePeers }));
        }
      } catch {
        // Ignore malformed packets
      }
    };

    ws.onmessage = (ev) => handlePacket(ev.data);

    const bc = new BroadcastChannel(`aerosim_remote_${sessionId}`);
    bcRef.current = bc;
    bc.onmessage = (ev) => handlePacket(ev.data);

    return () => {
      ws.close();
      bc.close();
    };
  }, [remoteState.enabled, sessionId, handle3DOrRemoteAction]);

  const startFlight = useCallback(() => {
    soundEngine.init();
    setScreenState('PLAYING');
    if (scenario === 'RUNWAY_18') {
      setShowPreFlightModal(true);
    }
  }, [scenario]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      heldKeysRef.current[e.code] = true;

      if (screenState === 'TITLE' && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        startFlight();
        return;
      }

      if (e.code === 'Escape') {
        if (showPreFlightModal) {
          setShowPreFlightModal(false);
          return;
        }
        setScreenState((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev));
        return;
      }

      if (screenState !== 'PLAYING') return;

      if (e.code === 'KeyG') {
        handle3DOrRemoteAction('gearDown');
      } else if (e.code === 'KeyF') {
        updateSwitches({ flapsDetent: Math.min(4, switchesRef.current.flapsDetent + 1) });
      } else if (e.code === 'KeyV') {
        updateSwitches({ flapsDetent: Math.max(0, switchesRef.current.flapsDetent - 1) });
      } else if (e.code === 'KeyB') {
        handle3DOrRemoteAction('parkingBrake');
      } else if (e.code === 'KeyR') {
        handle3DOrRemoteAction('reverser');
      } else if (e.code === 'KeyP') {
        handle3DOrRemoteAction('apMaster');
      } else if (e.code === 'KeyH') {
        setAuxDrawerOpen((o) => !o);
      } else if (e.code === 'KeyC') {
        const order: CameraMode[] = ['cockpit', 'instruments', 'chase', 'tower', 'orbit'];
        setCameraMode((prev) => order[(order.indexOf(prev) + 1) % order.length]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current[e.code] = false;
    };

    const onBlur = () => {
      heldKeysRef.current = {};
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [screenState, showPreFlightModal, startFlight, handle3DOrRemoteAction, updateSwitches]);

  const handleAtcIntent = useCallback(
    (intent: AtcIntent) => {
      const guidance = computeAtcGuidance(telemetryRef.current, switchesRef.current, atcClearance);
      const { pilotMsg, towerMsg, nextClearance } = generateAtcExchange(
        intent,
        atcChannel,
        spec,
        telemetryRef.current,
        switchesRef.current,
        weatherRef.current,
        guidance
      );
      setAtcClearance(nextClearance);
      setAtcMessages((prev) => [...prev.slice(-16), pilotMsg, towerMsg]);
      speakAtcPortuguese(towerMsg.text, atcVoiceEnabled);
      loggerRef.current.addEvent(telemetryRef.current.flightTimeSec, 'ATC', towerMsg.text);

      if (intent === 'EMERGENCY') {
        updateSwitches({ transponderCode: '7700' });
      }
    },
    [atcChannel, atcClearance, atcVoiceEnabled, spec, updateSwitches]
  );

  const handleStepSimulation = useCallback(
    (dt: number, elapsed: number) => {
      const keys = heldKeysRef.current;
      const inp = inputsRef.current;
      const wx = weatherRef.current;

      if (wx.dynamicEvolution) {
        wx.timeOfDayHours = (wx.timeOfDayHours + dt * 0.025) % 24;
        wx.windDirectionDeg = (wx.windDirectionDeg + Math.sin(elapsed * 0.08) * dt * 2.5 + 360) % 360;
        wx.windSpeedKt = Math.max(2, Math.min(35, wx.windSpeedKt + Math.cos(elapsed * 0.11) * dt * 0.6));
      }

      let gpPitch = 0;
      let gpRoll = 0;
      let gpYaw = 0;
      let gpConnected = false;
      let gpName = '';

      if (typeof navigator !== 'undefined' && navigator.getGamepads) {
        const pads = navigator.getGamepads();
        for (const pad of pads) {
          if (pad && pad.connected) {
            gpConnected = true;
            gpName = pad.id;
            const dz = (v: number) => (Math.abs(v) < 0.08 ? 0 : v);
            gpRoll = dz(pad.axes[0] || 0);
            gpPitch = -dz(pad.axes[1] || 0);
            gpYaw = dz(pad.axes[2] || 0);
            if (pad.axes.length > 3 && Math.abs(pad.axes[3]) > 0.1) {
              inp.throttle = Math.max(0, Math.min(1, (-pad.axes[3] + 1) / 2));
            }
            break;
          }
        }
      }

      const kbPitch = (keys['KeyS'] || keys['ArrowDown'] ? 1 : 0) - (keys['KeyW'] || keys['ArrowUp'] ? 1 : 0);
      const kbRoll = (keys['KeyD'] || keys['ArrowRight'] ? 1 : 0) - (keys['KeyA'] || keys['ArrowLeft'] ? 1 : 0);
      const kbYaw = (keys['KeyE'] ? 1 : 0) - (keys['KeyQ'] ? 1 : 0);

      if (keys['ShiftLeft'] || keys['ShiftRight'] || keys['Equal']) {
        inp.throttle = Math.min(1, inp.throttle + dt * 0.45);
      }
      if (keys['ControlLeft'] || keys['ControlRight'] || keys['Minus']) {
        inp.throttle = Math.max(0, inp.throttle - dt * 0.45);
      }
      inp.brake = Boolean(keys['Space']);

      const remoteActive =
        remoteStickRef.current && performance.now() - remoteState.lastRemotePacketAt < 2500;
      const vStick = virtualStickRef.current;
      const tiltActive = tiltRef.current.enabled && tiltRef.current.hasReading;

      const targetPitch = remoteActive
        ? remoteStickRef.current!.pitch ?? 0
        : kbPitch !== 0
        ? kbPitch
        : gpPitch !== 0
        ? gpPitch
        : Math.abs(vStick.pitch ?? 0) > 0.04
        ? vStick.pitch ?? 0
        : tiltActive
        ? tiltRef.current.pitchInput
        : 0;

      const targetRoll = remoteActive
        ? remoteStickRef.current!.roll ?? 0
        : kbRoll !== 0
        ? kbRoll
        : gpRoll !== 0
        ? gpRoll
        : Math.abs(vStick.roll ?? 0) > 0.04
        ? vStick.roll ?? 0
        : tiltActive
        ? tiltRef.current.rollInput
        : 0;

      const targetYaw = remoteActive
        ? remoteStickRef.current!.yaw ?? 0
        : kbYaw !== 0
        ? kbYaw
        : gpYaw !== 0
        ? gpYaw
        : vStick.yaw ?? 0;

      if (remoteActive && typeof remoteStickRef.current?.throttle === 'number') {
        inp.throttle = remoteStickRef.current.throttle;
      }

      inp.pitch += (targetPitch - inp.pitch) * Math.min(1, dt * 5.2);
      inp.roll += (targetRoll - inp.roll) * Math.min(1, dt * 5.2);
      inp.yaw += (targetYaw - inp.yaw) * Math.min(1, dt * 6.0);

      const { telemetry, touchdownEvent, crashEvent } = stepFlightPhysics(
        simStateRef.current,
        spec,
        switchesRef.current,
        autopilotRef.current,
        inp,
        wx,
        dt,
        elapsed,
        assistedRef.current
      );
      telemetryRef.current = telemetry;

      soundEngine.updateLoop(telemetry, spec, wx, false);
      loggerRef.current.recordSample(telemetry, inp, switchesRef.current, wx, spec);

      if (crashEvent) {
        soundEngine.playExplosion();
        loggerRef.current.addEvent(telemetry.flightTimeSec, 'CRASH', `ACIDENTE: ${crashEvent.reason}`);
        setCameraMode('chase');
        setTelemetryUi(telemetry);
        setInputsUi({ ...inp });
      } else if (touchdownEvent) {
        soundEngine.playTouchdown(touchdownEvent.fpm > 380);
        loggerRef.current.addEvent(
          telemetry.flightTimeSec,
          'TOUCHDOWN',
          `Toque ${touchdownEvent.onRunway ? 'na pista' : 'fora da pista'}: ${touchdownEvent.fpm} fpm (${touchdownEvent.grade})`
        );
      }

      const now = performance.now();
      if (now - lastUiSyncRef.current > 120) {
        lastUiSyncRef.current = now;
        setTelemetryUi(telemetry);
        setInputsUi({ ...inp });
        setAutopilotUi({ ...autopilotRef.current });
        if (wx.dynamicEvolution) setWeatherUi({ ...wx });
        setAtcGuidance(computeAtcGuidance(telemetry, switchesRef.current, atcClearance));

        if (gpConnected !== remoteState.gamepadConnected || gpName !== remoteState.gamepadName) {
          setRemoteState((s) => ({ ...s, gamepadConnected: gpConnected, gamepadName: gpName }));
        }

        if (remoteState.enabled && (remoteState.remotePeers > 0 || bcRef.current)) {
          const pkt = {
            type: 'telemetry',
            data: {
              aircraftName: spec.shortName,
              iasKt: telemetry.iasKt,
              altitudeFt: telemetry.altitudeFt,
              headingDeg: telemetry.headingDeg,
              vsFpm: telemetry.verticalSpeedFpm,
              gearDown: switchesRef.current.gearDown,
              flapsDeg: telemetry.flapsDeg,
              apMaster: autopilotRef.current.master,
              onGround: telemetry.onGround,
            },
          };
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify(pkt));
          }
          bcRef.current?.postMessage(pkt);
        }
      }
    },
    [spec, atcClearance, remoteState.enabled, remoteState.remotePeers, remoteState.gamepadConnected, remoteState.gamepadName, remoteState.lastRemotePacketAt]
  );

  useEffect(() => {
    if (screenState !== 'PLAYING') {
      soundEngine.updateLoop(telemetryRef.current, spec, weatherRef.current, true);
    }
  }, [screenState, spec]);

  const cameraLabels: Record<CameraMode, string> = {
    cockpit: 'Cockpit (Horizonte)',
    instruments: 'Painel Zoom',
    chase: 'Câmera Externa',
    tower: 'Torre de Controle',
    orbit: 'Órbita 360°',
  };

  const handleAutoConfigurePreFlight = () => {
    updateSwitches({
      battery: true,
      avionics: true,
      apu: true,
      engineIgn: [true, true, true, true],
      fuelValve: [true, true, true, true],
      flapsDetent: 1,
      navLights: true,
      beaconLights: true,
      strobeLights: true,
      landingLights: true,
      parkingBrake: false,
    });
  };

  return (
    <div className="relative flex flex-col w-full h-[100dvh] overflow-hidden bg-[#090d14] touch-manipulation">
      {/* SLIM TOP FLIGHT BAR (PLAYING ONLY) */}
      {screenState === 'PLAYING' && (
        <header
          className={`shrink-0 bg-[#080c14] border-b border-slate-800 flex items-center justify-between gap-2 z-20 pl-[max(0.5rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] ${
            compactLandscape ? 'h-8 py-0.5' : 'h-11 sm:px-4'
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-3 font-mono-tech text-[10px] sm:text-xs min-w-0 truncate">
            <span className="font-display font-bold text-amber-400 shrink-0">{spec.shortName}</span>
            <span className="hidden sm:inline text-slate-400 shrink-0">{activeBrazilState.icao}</span>
            <span className="text-sky-300 tabular-nums shrink-0 font-semibold">
              {Math.round(telemetryUi.tasKt * 1.852)} km/h
            </span>
            <span className="hidden md:inline text-slate-400 tabular-nums shrink-0">
              ({Math.round(telemetryUi.iasKt)} kt)
            </span>
            <span className="text-emerald-300 tabular-nums shrink-0">{Math.round(telemetryUi.altitudeFt)} ft</span>
            <span className="text-slate-200 tabular-nums shrink-0">{String(Math.round(telemetryUi.headingDeg)).padStart(3, '0')}°</span>
            <span className="hidden lg:inline text-slate-400 truncate">· {telemetryUi.phase}</span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            <button
              type="button"
              onClick={() => {
                const order: CameraMode[] = ['cockpit', 'instruments', 'chase', 'tower', 'orbit'];
                setCameraMode((prev) => order[(order.indexOf(prev) + 1) % order.length]);
              }}
              className={`flex items-center gap-1 rounded bg-slate-900 border border-slate-700 hover:border-amber-400 font-mono-tech text-slate-200 whitespace-nowrap shrink-0 ${
                compactLandscape ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 sm:px-2.5 py-1.5 text-[11px]'
              }`}
              title="Trocar Câmera (C)"
            >
              <Camera className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden md:inline">{cameraLabels[cameraMode]}</span>
              <span className="md:hidden">{cameraMode === 'orbit' ? '360°' : 'Câm'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveAuxTab('atc');
                setAuxDrawerOpen(true);
              }}
              className={`flex items-center gap-1 rounded bg-slate-900 border border-slate-700 hover:border-sky-400 font-mono-tech text-slate-200 whitespace-nowrap shrink-0 ${
                compactLandscape ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 sm:px-2.5 py-1.5 text-[11px]'
              }`}
              title="Torre de Controle ATC"
            >
              <Radio className="w-3.5 h-3.5 text-sky-400" />
              <span>Torre</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveAuxTab('cockpit');
                setAuxDrawerOpen(true);
              }}
              className={`flex items-center gap-1 rounded bg-slate-900 border border-slate-700 hover:border-amber-400 font-mono-tech text-slate-200 whitespace-nowrap shrink-0 ${
                compactLandscape ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 sm:px-2.5 py-1.5 text-[11px]'
              }`}
              title="Sistemas, Clima, Radar & Controle Remoto"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Sistemas</span>
              <span className="sm:hidden">Sist</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPreFlightModal(true)}
              className={`flex items-center gap-1 rounded bg-slate-900 border border-slate-700 hover:border-sky-400 font-mono-tech text-slate-200 whitespace-nowrap shrink-0 ${
                compactLandscape ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1.5 text-[11px]'
              }`}
              title="Checklist & Embarque"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden lg:inline">Checklist</span>
            </button>

            <button
              type="button"
              onClick={() => setShowLogModal(true)}
              className={`flex items-center gap-1 rounded bg-slate-900 border border-slate-700 hover:border-emerald-400 font-mono-tech text-slate-200 whitespace-nowrap shrink-0 ${
                compactLandscape ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1.5 text-[11px]'
              }`}
              title="Caixa Preta / Exportar Log"
            >
              <FileDown className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden lg:inline">Caixa Preta</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !muted;
                setMuted(next);
                soundEngine.setMuted(next);
              }}
              className={`rounded bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 shrink-0 ${
                compactLandscape ? 'p-1' : 'p-1.5'
              }`}
              aria-label="Alternar Áudio"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
            </button>

            <button
              type="button"
              onClick={() => setScreenState('PAUSED')}
              className={`rounded bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 shrink-0 ${
                compactLandscape ? 'p-1' : 'p-1.5'
              }`}
              aria-label="Pausar Simulação"
            >
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>
        </header>
      )}

      {/* UPPER WINDSHIELD VIEWPORT ("O VIDRO DO AVIÃO" - ALWAYS CLEAR & UNOBSTRUCTED) */}
      <div className="relative flex-1 min-h-0 w-full overflow-hidden">
        <FlightSimViewport
          spec={spec}
          stateConfig={activeBrazilState}
          cameraMode={cameraMode}
          screenState={screenState}
          telemetryRef={telemetryRef}
          switchesRef={switchesRef}
          autopilotRef={autopilotRef}
          inputsRef={inputsRef}
          weatherRef={weatherRef}
          onSwitchAction={handle3DOrRemoteAction}
          onStepSimulation={handleStepSimulation}
        />

        {/* Subtle Cockpit Windshield Frame Vignette in Cockpit View */}
        {screenState === 'PLAYING' && cameraMode === 'cockpit' && (
          <div className="pointer-events-none absolute inset-0 border-x-[6px] border-t-[6px] border-[#0a0f18]/80 shadow-[inset_0_0_28px_rgba(0,0,0,0.45)]" />
        )}

        {/* Critical Warnings Banner at Top of Windshield (Only when triggered) */}
        {screenState === 'PLAYING' &&
          (telemetryUi.warnings.stall ||
            telemetryUi.warnings.pullUp ||
            telemetryUi.warnings.overspeed ||
            telemetryUi.warnings.gearUnsafe ||
            telemetryUi.warnings.icing) && (
            <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 z-20 flex flex-wrap justify-center gap-1.5 font-mono-tech text-[11px] font-bold">
              {telemetryUi.warnings.pullUp && (
                <div className="px-2.5 py-0.5 rounded bg-red-600 text-white border border-red-300">TERRAIN · PULL UP</div>
              )}
              {telemetryUi.warnings.stall && (
                <div className="px-2.5 py-0.5 rounded bg-red-600 text-white border border-red-300">ALERTA DE STALL</div>
              )}
              {telemetryUi.warnings.overspeed && (
                <div className="px-2.5 py-0.5 rounded bg-amber-600 text-white border border-amber-300">SOBREVELOCIDADE</div>
              )}
              {telemetryUi.warnings.gearUnsafe && (
                <div className="px-2.5 py-0.5 rounded bg-red-700 text-white border border-red-300">BAIXAR TREM</div>
              )}
              {telemetryUi.warnings.icing && (
                <div className="px-2.5 py-0.5 rounded bg-sky-700 text-white border border-sky-300">GELO · ANTI-ICE</div>
              )}
            </div>
          )}

        {/* Discreet ATC instruction subtitle at top-left of windshield when not docked */}
        {screenState === 'PLAYING' && atcMessages.length > 0 && !telemetryUi.crashed && (
          <div className="pointer-events-none absolute bottom-1.5 left-2 z-10 px-2 py-0.5 rounded bg-black/55 text-[10px] font-mono-tech text-sky-200 max-w-[90vw] truncate">
            ATC: {atcGuidance.instructionSummary}
          </div>
        )}

        {/* CRASH & EXPLOSION DEBRIEF OVERLAY */}
        {screenState === 'PLAYING' && telemetryUi.crashed && (
          <div className="absolute inset-x-0 bottom-3 z-25 flex justify-center px-4 pointer-events-none">
            <div className="pointer-events-auto w-full max-w-md bg-[#110a0c]/95 border-2 border-red-500/80 rounded-xl p-4 shadow-2xl text-slate-100 space-y-3">
              <div className="flex items-center gap-2.5 text-red-400">
                <AlertTriangle className="w-6 h-6 shrink-0" />
                <div>
                  <h3 className="font-display text-lg font-bold tracking-wide text-red-300">
                    AERONAVE DESTRUÍDA · EXPLOSÃO NO IMPACTO
                  </h3>
                  <p className="text-xs font-mono-tech text-slate-300">
                    {telemetryUi.crashReason ?? 'Impacto severo com o terreno'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center font-mono-tech text-[11px] bg-black/45 rounded-lg p-2 border border-red-900/50">
                <div>
                  <div className="text-slate-400 text-[10px]">IMPACTO</div>
                  <div className="text-red-300 font-bold">
                    {telemetryUi.touchdownFpm ? `${Math.round(telemetryUi.touchdownFpm)} fpm` : 'CRÍTICO'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400 text-[10px]">DISTÂNCIA</div>
                  <div className="text-slate-200 font-bold">{telemetryUi.distanceFlownNm.toFixed(1)} NM</div>
                </div>
                <div>
                  <div className="text-slate-400 text-[10px]">DURAÇÃO</div>
                  <div className="text-slate-200 font-bold">{Math.round(telemetryUi.flightTimeSec)} s</div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    resetSimulation(aircraftId, scenario);
                    setCameraMode('cockpit');
                  }}
                  className="py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar Voo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowLogModal(true)}
                  className="py-2 px-3 rounded-lg bg-slate-900 border border-emerald-500/60 text-emerald-300 hover:bg-slate-800 font-medium"
                >
                  Caixa Preta
                </button>
                <button
                  type="button"
                  onClick={() => {
                    resetSimulation(aircraftId, scenario);
                    setScreenState('TITLE');
                  }}
                  className="py-2 px-3 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 hover:bg-slate-800 font-medium"
                >
                  Hangar
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FIXED COCKPIT DASHBOARD DIRECTLY BELOW WINDSHIELD ("PAINEL FIXO EMBAIXO DO VIDRO") */}
      {screenState === 'PLAYING' && (
        <FlightDeckConsole
          spec={spec}
          telemetry={telemetryUi}
          switches={switchesUi}
          autopilot={autopilotUi}
          inputs={inputsUi}
          assistedFlight={assistedFlight}
          tilt={tilt}
          compactLandscape={compactLandscape}
          onToggleAssistedFlight={() => setAssistedFlight((a) => !a)}
          onSetThrottle={(val) => {
            inputsRef.current.throttle = val;
            setInputsUi({ ...inputsRef.current });
          }}
          onSetStick={(patch) => {
            virtualStickRef.current = { ...virtualStickRef.current, ...patch };
          }}
          onUpdateSwitches={updateSwitches}
          onUpdateAutopilot={updateAutopilot}
          onLevelWings={() => {
            simStateRef.current.rollRad = 0;
            simStateRef.current.rollRate = 0;
            simStateRef.current.pitchRad = 0.04;
            virtualStickRef.current = { pitch: 0, roll: 0 };
          }}
        />
      )}

      {/* PROFESSIONAL AVIATION STUDIO START / HANGAR BRIEFING SCREEN */}
      {screenState === 'TITLE' && (
        <div
          className={`pointer-events-none absolute inset-0 z-30 flex ${
            isPortraitMobile ? 'flex-col justify-end' : 'flex-row justify-between items-stretch'
          }`}
        >
          {/* Top/Right Transparent Hangar Showcase Area — touch passes straight through to 3D Canvas */}
          {isPortraitMobile && (
            <div className="flex-1 min-h-[28dvh] flex items-start justify-between p-3">
              <div className="bg-[#070b12]/80 border border-slate-700/70 rounded-lg px-2.5 py-1.5">
                <div className="font-display font-bold text-sm tracking-wider text-white">AEROSIM PRO</div>
                <div className="text-[10px] font-mono-tech text-amber-300">
                  {activeBrazilState.icao} · {activeBrazilState.cityName} ({activeBrazilState.uf})
                </div>
              </div>
              <div className="bg-[#070b12]/75 border border-slate-700/60 rounded-lg px-2 py-1 text-[10px] font-mono-tech text-slate-300">
                Arraste para girar 360°
              </div>
            </div>
          )}

          {/* Primary Hangar Briefing Console */}
          <aside
            className={`pointer-events-auto flex flex-col bg-[#070b12]/94 border-slate-700/80 shadow-2xl ${
              isPortraitMobile
                ? 'max-h-[70dvh] w-full rounded-t-2xl border-t pb-[env(safe-area-inset-bottom)]'
                : compactLandscape
                ? 'h-full w-[56%] max-w-[430px] border-r pl-[env(safe-area-inset-left)]'
                : 'h-full w-full sm:w-[420px] lg:w-[470px] border-r'
            }`}
          >
            {/* Brand & Airport Header */}
            <div
              className={`shrink-0 border-b border-slate-800/90 flex items-center justify-between gap-2 ${
                compactLandscape ? 'px-3 py-2' : 'px-4 sm:px-5 py-3'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={GAME_ICON_IMG}
                  alt="Ícone AeroSim Pro"
                  referrerPolicy="no-referrer"
                  className={`${
                    compactLandscape ? 'w-8 h-8' : 'w-10 h-10'
                  } rounded-xl border border-amber-400/60 object-cover shrink-0 shadow`}
                />
                <div className="min-w-0">
                  <h1
                    className={`font-display font-bold tracking-wider text-white truncate ${
                      compactLandscape ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
                    }`}
                  >
                    AEROSIM PRO
                  </h1>
                  <p className="text-[10px] font-mono-tech text-amber-300/90 truncate">
                    {activeBrazilState.icao} · {activeBrazilState.cityName.toUpperCase()} ({activeBrazilState.uf}) ·{' '}
                    {activeBrazilState.elevationFt} FT
                  </p>
                </div>
              </div>
              <PWAInstallButton compact />
            </div>

            {/* Scrollable Configuration Area */}
            <div
              className={`flex-1 overflow-y-auto space-y-3 ${
                compactLandscape ? 'px-3 py-2' : 'px-4 sm:px-5 py-3'
              }`}
            >
              {/* Game Key Art / Home Screen Image */}
              <div
                className={`relative w-full rounded-xl overflow-hidden border border-slate-700/80 shadow-lg bg-slate-900 ${
                  compactLandscape ? 'h-20' : 'h-28 sm:h-36'
                }`}
              >
                <img
                  src={GAME_COVER_IMG}
                  alt="AeroSim Pro — Aeronave sobre montanhas e pista iluminada no Brasil"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#070b12]/90 via-[#070b12]/20 to-transparent flex items-end justify-between px-3 py-2">
                  <span className="text-[10px] font-mono-tech text-amber-300 font-semibold tracking-wide">
                    SIMULADOR DE VOO 3D BRASIL · {AIRCRAFT_LIST.length} AERONAVES
                  </span>
                  <span className="text-[10px] font-mono-tech text-sky-200 hidden sm:inline">
                    CABINE &amp; TORRE ATC
                  </span>
                </div>
              </div>

              {/* 1. Brazilian State / Airport */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono-tech text-slate-400">
                  <label htmlFor="brazil-state-select" className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    <span>AEROPORTO NO BRASIL (27 ESTADOS)</span>
                  </label>
                  <span className="text-emerald-300">
                    {activeBrazilState.hasCoast ? 'Litoral' : 'Planalto'}
                  </span>
                </div>
                <select
                  id="brazil-state-select"
                  value={selectedUf}
                  onChange={(e) => handleSelectState(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-400 focus:border-amber-400 focus:outline-none text-xs font-medium text-slate-100"
                >
                  {BRAZIL_STATES.map((st) => (
                    <option key={st.uf} value={st.uf}>
                      {st.uf} — {st.stateName} · {st.cityName} ({st.icao})
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Fleet Selection */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] font-mono-tech text-slate-400">
                  <span>AERONAVE SELECIONADA</span>
                  <span className="text-sky-300 font-semibold">
                    {spec.shortName} · Máx {Math.round(spec.vneSpeedKt * 1.852)} km/h
                  </span>
                </div>
                <div
                  className={`grid gap-1.5 overflow-y-auto pr-0.5 ${
                    compactLandscape
                      ? 'grid-cols-2 max-h-28'
                      : 'grid-cols-2 sm:grid-cols-2 max-h-44 sm:max-h-52'
                  }`}
                >
                  {AIRCRAFT_LIST.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectAircraft(item.id)}
                      className={`p-2 rounded-lg border text-left transition-colors ${
                        aircraftId === item.id
                          ? 'bg-amber-500/20 border-amber-400 text-white shadow-[0_0_0_1px_rgba(251,191,36,0.35)]'
                          : 'bg-slate-900/90 border-slate-800 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display font-semibold text-xs truncate">{item.shortName}</span>
                        <span className="text-[9px] font-mono-tech text-amber-300 shrink-0">{item.category}</span>
                      </div>
                      <div className="flex items-center justify-between gap-1 mt-0.5 text-[10px] text-slate-400">
                        <span className="truncate">{item.name}</span>
                        <span className="font-mono-tech text-sky-300/90 shrink-0">
                          {Math.round(item.vneSpeedKt * 1.852)}km/h
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* 3. Position & Weather */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <div className="text-[10px] font-mono-tech text-slate-400">POSIÇÃO INICIAL</div>
                  <div className="flex flex-col gap-1">
                    {[
                      { id: 'RUNWAY_18' as StartScenario, label: 'Decolagem · Pista 18' },
                      { id: 'APPROACH_18' as StartScenario, label: 'Pouso ILS · Pista 18' },
                      { id: 'APPROACH_36' as StartScenario, label: 'Pouso ILS · Pista 36' },
                    ].map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => handleSelectScenario(sc.id)}
                        className={`px-2.5 py-1.5 rounded border text-[11px] text-left font-medium ${
                          scenario === sc.id
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {sc.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="text-[10px] font-mono-tech text-slate-400">METEOROLOGIA</div>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        ['CAVOK', 'Céu Claro'],
                        ['CROSSWIND', 'Vento'],
                        ['STORM', 'Tempestade'],
                        ['FOG_CAT3', 'Nevoeiro'],
                      ] as [WeatherPresetId, string][]
                    ).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          const nw = createDefaultWeather(id);
                          weatherRef.current = nw;
                          setWeatherUi(nw);
                        }}
                        className={`px-2 py-1.5 rounded border text-[11px] font-medium truncate ${
                          weatherUi.preset === id
                            ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Launch Footer (Always visible without scrolling past bottom) */}
            <div
              className={`shrink-0 border-t border-slate-800/90 bg-[#070b12]/95 flex items-center justify-between gap-2 ${
                compactLandscape ? 'px-3 py-2' : 'px-4 sm:px-5 py-3'
              }`}
            >
              <div className="text-[10px] font-mono-tech text-slate-400 hidden sm:block truncate">
                {spec.engines} motor(es) · Enverg. {spec.wingspanM}m
              </div>
              <button
                type="button"
                onClick={startFlight}
                className={`w-full sm:w-auto flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold tracking-wide transition-colors cursor-pointer ${
                  compactLandscape ? 'px-5 py-2 text-sm' : 'px-6 py-3 text-base'
                }`}
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Iniciar Voo</span>
              </button>
            </div>
          </aside>

          {/* Right Open 3D Runway Showcase Telemetry Strip (Tablet/Desktop/Landscape) */}
          {!isPortraitMobile && (
            <div className="flex-1 flex flex-col justify-between items-end p-3 sm:p-6 pr-[max(0.75rem,env(safe-area-inset-right))]">
              <div className="bg-[#070b12]/75 border border-slate-700/60 rounded-lg px-3 py-1.5 text-[11px] font-mono-tech text-slate-300">
                Arraste o avião para girar 360° · Pinça / Scroll para zoom
              </div>

              <div className="bg-[#070b12]/85 border border-slate-700/70 rounded-xl px-4 py-2.5 font-mono-tech text-[11px] text-slate-200 space-y-1 max-w-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-display font-bold text-amber-400 text-sm">{spec.name}</span>
                  <span className="text-sky-300 font-semibold">{spec.category}</span>
                </div>
                <div className="grid grid-cols-3 gap-3 pt-1 border-t border-slate-800 text-[10px]">
                  <div>
                    <div className="text-slate-400">CRUZEIRO</div>
                    <div className="text-slate-100 font-bold">{Math.round(spec.cruiseSpeedKt * 1.852)} km/h</div>
                  </div>
                  <div>
                    <div className="text-slate-400">VEL. MÁX</div>
                    <div className="text-sky-300 font-bold">{Math.round(spec.vneSpeedKt * 1.852)} km/h</div>
                  </div>
                  <div>
                    <div className="text-slate-400">ENVERGADURA</div>
                    <div className="text-emerald-300 font-bold">{spec.wingspanM} m</div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* AUXILIARY SYSTEMS MODAL (ATC, RADAR, INTERRUPTORES, CLIMA, CONTROLE REMOTO) */}
      {screenState === 'PLAYING' && auxDrawerOpen && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-2 sm:p-6">
          <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col bg-[#0b1018] border border-slate-700 rounded-xl shadow-2xl overflow-hidden text-slate-100">
            <div className="flex items-center justify-between gap-2 px-3 sm:px-4 py-2 border-b border-slate-800 bg-[#080c14]">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {(
                  [
                    ['atc', 'Torre ATC (Voz)'],
                    ['cockpit', 'Interruptores Cabine'],
                    ['avionics', 'Painel PFD / Radar'],
                    ['weather', 'Clima & Nuvens'],
                    ['remote', 'Controle Remoto'],
                  ] as [AuxTab, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveAuxTab(id)}
                    className={`px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                      activeAuxTab === id
                        ? 'bg-amber-500 text-slate-950 font-semibold'
                        : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setAuxDrawerOpen(false)}
                className="flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 shrink-0"
              >
                <X className="w-4 h-4" />
                <span className="hidden sm:inline">Voltar ao Voo</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 sm:p-4">
              {activeAuxTab === 'avionics' && (
                <AvionicsDisplay
                  spec={spec}
                  telemetry={telemetryUi}
                  switches={switchesUi}
                  autopilot={autopilotUi}
                  weather={weatherUi}
                />
              )}
              {activeAuxTab === 'cockpit' && (
                <CockpitPanel
                  spec={spec}
                  telemetry={telemetryUi}
                  switches={switchesUi}
                  autopilot={autopilotUi}
                  throttle={inputsUi.throttle}
                  onUpdateSwitches={updateSwitches}
                  onToggleEngineIgn={(idx) => {
                    const arr = [...switchesRef.current.engineIgn] as [boolean, boolean, boolean, boolean];
                    arr[idx] = !arr[idx];
                    updateSwitches({ engineIgn: arr });
                  }}
                  onToggleFuelValve={(idx) => {
                    const arr = [...switchesRef.current.fuelValve] as [boolean, boolean, boolean, boolean];
                    arr[idx] = !arr[idx];
                    updateSwitches({ fuelValve: arr });
                  }}
                  onUpdateAutopilot={updateAutopilot}
                  onSetThrottle={(val) => {
                    inputsRef.current.throttle = val;
                    setInputsUi({ ...inputsRef.current });
                  }}
                  onAutoStartAll={handleAutoConfigurePreFlight}
                />
              )}
              {activeAuxTab === 'atc' && (
                <ATCPanel
                  channel={atcChannel}
                  onChangeChannel={setAtcChannel}
                  guidance={atcGuidance}
                  messages={atcMessages}
                  voiceEnabled={atcVoiceEnabled}
                  onToggleVoice={() => setAtcVoiceEnabled((v) => !v)}
                  onSendIntent={handleAtcIntent}
                  onTuneIlsFromTower={(rwy) => {
                    updateSwitches({
                      nav1FreqMhz: rwy === '18' ? AIRPORT_INFO.ils18FreqMhz : AIRPORT_INFO.ils36FreqMhz,
                    });
                  }}
                  onVoiceTranscript={(transcript) => {
                    const intent = parsePilotVoiceTranscript(transcript);
                    handleAtcIntent(intent);
                  }}
                />
              )}
              {activeAuxTab === 'weather' && (
                <WeatherPanel
                  weather={weatherUi}
                  onApplyPreset={(preset) => {
                    const nw = createDefaultWeather(preset);
                    weatherRef.current = nw;
                    setWeatherUi(nw);
                    loggerRef.current.addEvent(
                      telemetryRef.current.flightTimeSec,
                      'WEATHER',
                      `Meteorologia alterada para ${preset}`
                    );
                  }}
                  onUpdateWeather={(patch) => {
                    const nw = { ...weatherRef.current, ...patch };
                    weatherRef.current = nw;
                    setWeatherUi(nw);
                  }}
                />
              )}
              {activeAuxTab === 'remote' && (
                <RemoteControlPanel
                  remoteState={remoteState}
                  currentInputs={inputsUi}
                  onToggleRemoteEnabled={() =>
                    setRemoteState((s) => ({ ...s, enabled: !s.enabled }))
                  }
                  onSetVirtualStick={(patch) => {
                    virtualStickRef.current = { ...virtualStickRef.current, ...patch };
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* PRE-FLIGHT BOARDING & CHECKLIST MODAL */}
      {screenState === 'PLAYING' && showPreFlightModal && (
        <PreFlightModal
          spec={spec}
          switches={switchesUi}
          onUpdateSwitches={updateSwitches}
          onAutoConfigureAll={handleAutoConfigurePreFlight}
          onConfirmTakeoff={() => setShowPreFlightModal(false)}
        />
      )}

      {/* PAUSE MODAL */}
      {screenState === 'PAUSED' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-3 sm:p-4">
          <div className="w-full max-w-md max-h-[92dvh] overflow-y-auto bg-[#0c121c] border border-slate-700 rounded-xl p-5 sm:p-6 space-y-3.5 text-slate-100">
            <div className="flex items-center gap-2.5">
              <Plane className="w-5 h-5 text-amber-400" />
              <h2 className="font-display text-xl font-bold tracking-wide">Simulação Pausada</h2>
            </div>
            <p className="text-xs text-slate-400 font-mono-tech">
              {spec.name} · Altitude {Math.round(telemetryUi.altitudeFt)} ft · {Math.round(telemetryUi.tasKt * 1.852)} km/h
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setScreenState('PLAYING')}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm"
              >
                Continuar Voo
              </button>
              <button
                type="button"
                onClick={() => setShowLogModal(true)}
                className="w-full py-2.5 rounded-lg bg-slate-900 border border-emerald-500/50 text-emerald-300 hover:bg-slate-800 text-sm"
              >
                Analisar e Exportar Log de Voo (CSV / JSON / KML)
              </button>
              <button
                type="button"
                onClick={() => {
                  resetSimulation(aircraftId, scenario);
                  setScreenState('PLAYING');
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 text-sm"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reiniciar Cenário</span>
              </button>
              <PWAInstallButton fullWidth />
              <button
                type="button"
                onClick={() => {
                  resetSimulation(aircraftId, scenario);
                  setScreenState('TITLE');
                }}
                className="w-full py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-400 text-sm"
              >
                Voltar ao Hangar / Seleção de Aeronave
              </button>
            </div>
          </div>
        </div>
      )}

      {showLogModal && (
        <FlightLogModal
          logger={loggerRef.current}
          spec={spec}
          telemetry={telemetryUi}
          weather={weatherUi}
          onClose={() => setShowLogModal(false)}
        />
      )}

      <OfflineIndicator />
    </div>
  );
}
