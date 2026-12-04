import { useCallback, useEffect, useRef, useState } from 'react';

export interface DeviceTiltState {
  supported: boolean;
  enabled: boolean;
  hasReading: boolean;
  rollInput: number;
  pitchInput: number;
  rawDeg: number;
  orientationAngle: number;
  errorMsg: string | null;
  toggleTilt: () => Promise<void>;
  calibrate: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function shapeTiltAxis(deg: number, maxDeg: number, deadzoneFrac: number): number {
  const norm = clamp(deg / maxDeg, -1, 1);
  if (Math.abs(norm) <= deadzoneFrac) return 0;
  const linear = (Math.abs(norm) - deadzoneFrac) / (1 - deadzoneFrac);
  // Progressive exponential curve: steady center, smooth authority at deep tilt
  return Math.sign(norm) * Math.pow(linear, 1.6);
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  if (window.screen?.orientation && typeof window.screen.orientation.angle === 'number') {
    return ((window.screen.orientation.angle % 360) + 360) % 360;
  }
  const winOrient = (window as unknown as { orientation?: number }).orientation;
  if (typeof winOrient === 'number') {
    return ((winOrient % 360) + 360) % 360;
  }
  return window.innerWidth > window.innerHeight ? 90 : 0;
}

export function useDeviceTilt(virtualLandscape = false): DeviceTiltState {
  const [supported, setSupported] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [hasReading, setHasReading] = useState(false);
  const [rollInput, setRollInput] = useState(0);
  const [pitchInput, setPitchInput] = useState(0);
  const [rawDeg, setRawDeg] = useState(0);
  const [orientationAngle, setOrientationAngle] = useState<number>(() => getScreenOrientationAngle());
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const neutralRollRef = useRef<number | null>(null);
  const neutralPitchRef = useRef<number | null>(null);
  const latestRawRef = useRef<{ roll: number; pitch: number } | null>(null);
  const prevRawRef = useRef<{ roll: number; pitch: number } | null>(null);
  const smoothedRef = useRef<{ roll: number; pitch: number }>({ roll: 0, pitch: 0 });
  const hasReadingRef = useRef(false);
  const lastAngleRef = useRef<number>(getScreenOrientationAngle());
  const virtualLandscapeRef = useRef(virtualLandscape);
  virtualLandscapeRef.current = virtualLandscape;

  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSupported(false);
    }
  }, []);

  const calibrate = useCallback(() => {
    if (latestRawRef.current) {
      neutralRollRef.current = latestRawRef.current.roll;
      neutralPitchRef.current = latestRawRef.current.pitch;
    } else {
      neutralRollRef.current = null;
      neutralPitchRef.current = null;
    }
    smoothedRef.current = { roll: 0, pitch: 0 };
    setRollInput(0);
    setPitchInput(0);
  }, []);

  const toggleTilt = useCallback(async () => {
    if (enabled) {
      setEnabled(false);
      setRollInput(0);
      setPitchInput(0);
      setRawDeg(0);
      neutralRollRef.current = null;
      neutralPitchRef.current = null;
      latestRawRef.current = null;
      prevRawRef.current = null;
      smoothedRef.current = { roll: 0, pitch: 0 };
      hasReadingRef.current = false;
      setHasReading(false);
      setErrorMsg(null);
      return;
    }

    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setSupported(false);
      setErrorMsg('Sensor de inclinação não disponível neste aparelho.');
      return;
    }

    try {
      const doe = window.DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof doe.requestPermission === 'function') {
        const res = await doe.requestPermission();
        if (res !== 'granted') {
          setErrorMsg('Permissão de movimento negada no navegador.');
          return;
        }
      }
      neutralRollRef.current = null;
      neutralPitchRef.current = null;
      latestRawRef.current = null;
      prevRawRef.current = null;
      smoothedRef.current = { roll: 0, pitch: 0 };
      hasReadingRef.current = false;
      setErrorMsg(null);
      setHasReading(false);
      setEnabled(true);
    } catch {
      setErrorMsg('Não foi possível ativar o giroscópio neste navegador.');
    }
  }, [enabled]);

  useEffect(() => {
    const syncOrientation = () => {
      const nextAngle = getScreenOrientationAngle();
      setOrientationAngle(nextAngle);
      if (nextAngle !== lastAngleRef.current) {
        lastAngleRef.current = nextAngle;
        // Re-center neutral grip smoothly whenever user rotates the phone!
        neutralRollRef.current = null;
        neutralPitchRef.current = null;
        prevRawRef.current = null;
        smoothedRef.current = { roll: 0, pitch: 0 };
      }
    };

    window.addEventListener('orientationchange', syncOrientation);
    window.addEventListener('resize', syncOrientation);
    window.screen?.orientation?.addEventListener?.('change', syncOrientation);
    return () => {
      window.removeEventListener('orientationchange', syncOrientation);
      window.removeEventListener('resize', syncOrientation);
      window.screen?.orientation?.removeEventListener?.('change', syncOrientation);
    };
  }, []);

  useEffect(() => {
    if (!enabled) return;

    const sensorCheckTimer = window.setTimeout(() => {
      if (!hasReadingRef.current) {
        setErrorMsg('Sem sinal do sensor (use no celular ou utilize o Manche Fixo).');
      }
    }, 1800);

    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (ev.gamma === null || ev.beta === null) return;

      const rawAngle = getScreenOrientationAngle();
      const angle = rawAngle === 0 && virtualLandscapeRef.current ? 90 : rawAngle;
      let rawRoll = ev.gamma;
      let rawPitch = ev.beta;

      // Support ALL 4 screen orientations cleanly (0° portrait, 90° landscape-left, 270° landscape-right, 180° inverted portrait)
      if (angle === 90) {
        rawRoll = ev.beta;
        rawPitch = -ev.gamma;
      } else if (angle === 270) {
        rawRoll = -ev.beta;
        rawPitch = ev.gamma;
      } else if (angle === 180) {
        rawRoll = -ev.gamma;
        rawPitch = -ev.beta;
      }

      // Guard against Web DeviceOrientation Euler gimbal jump near ±90° gamma
      if (prevRawRef.current) {
        if (
          Math.abs(rawRoll - prevRawRef.current.roll) > 95 ||
          Math.abs(rawPitch - prevRawRef.current.pitch) > 95
        ) {
          prevRawRef.current = { roll: rawRoll, pitch: rawPitch };
          return;
        }
      }
      prevRawRef.current = { roll: rawRoll, pitch: rawPitch };
      latestRawRef.current = { roll: rawRoll, pitch: rawPitch };

      if (neutralRollRef.current === null) {
        neutralRollRef.current = angle === 0 || angle === 180 ? 0 : rawRoll;
      }
      if (neutralPitchRef.current === null) {
        neutralPitchRef.current = rawPitch;
      }

      let deltaRoll = rawRoll - neutralRollRef.current;
      if (deltaRoll > 180) deltaRoll -= 360;
      if (deltaRoll < -180) deltaRoll += 360;

      let deltaPitch = rawPitch - neutralPitchRef.current;
      if (deltaPitch > 180) deltaPitch -= 360;
      if (deltaPitch < -180) deltaPitch += 360;

      const targetRoll = shapeTiltAxis(deltaRoll, 40, 0.13);
      const targetPitch = shapeTiltAxis(deltaPitch, 34, 0.15);

      smoothedRef.current.roll += (targetRoll - smoothedRef.current.roll) * 0.28;
      smoothedRef.current.pitch += (targetPitch - smoothedRef.current.pitch) * 0.28;

      hasReadingRef.current = true;
      setErrorMsg(null);
      setHasReading(true);
      setRawDeg(Math.round(deltaRoll));
      setRollInput(smoothedRef.current.roll);
      setPitchInput(smoothedRef.current.pitch);
    };

    window.addEventListener('deviceorientation', onOrientation, true);
    return () => {
      window.clearTimeout(sensorCheckTimer);
      window.removeEventListener('deviceorientation', onOrientation, true);
    };
  }, [enabled]);

  return {
    supported,
    enabled,
    hasReading,
    rollInput,
    pitchInput,
    rawDeg,
    orientationAngle,
    errorMsg,
    toggleTilt,
    calibrate,
  };
}
