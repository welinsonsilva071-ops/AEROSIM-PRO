import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  AircraftSpec,
  AircraftTelemetry,
  AutopilotState,
  CameraMode,
  CockpitSwitches,
  ControlInputs,
  GameScreenState,
  WeatherState,
} from '../types/sim';
import { buildAircraftModel, type AircraftRig } from '../three/aircraftBuilder';
import { REGIONAL_AIRPORTS } from '../data/airport';
import { draw3DCockpitDisplays } from '../three/proceduralTextures';
import { buildAirportWorld, updateAirportWorld, type WorldRig } from '../three/worldBuilder';
import type { BrazilStateAirport } from '../data/brazilStates';

interface FlightSimViewportProps {
  spec: AircraftSpec;
  stateConfig: BrazilStateAirport;
  cameraMode: CameraMode;
  screenState: GameScreenState;
  telemetryRef: React.MutableRefObject<AircraftTelemetry>;
  switchesRef: React.MutableRefObject<CockpitSwitches>;
  autopilotRef: React.MutableRefObject<AutopilotState>;
  inputsRef: React.MutableRefObject<ControlInputs>;
  weatherRef: React.MutableRefObject<WeatherState>;
  rotatedLandscape?: boolean;
  onSwitchAction: (actionId: string) => void;
  onStepSimulation: (dt: number, elapsed: number) => void;
}

const _aircraftPos = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _offsetVec = new THREE.Vector3();
const _lookOffset = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler(0, 0, 0, 'YXZ');
const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

export const FlightSimViewport: React.FC<FlightSimViewportProps> = React.memo(({
  spec,
  stateConfig,
  cameraMode,
  screenState,
  telemetryRef,
  switchesRef,
  autopilotRef,
  inputsRef,
  weatherRef,
  rotatedLandscape = false,
  onSwitchAction,
  onStepSimulation,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredSwitchLabel, setHoveredSwitchLabel] = useState<string | null>(null);
  const [contextLost, setContextLost] = useState(false);

  const specRef = useRef(spec);
  specRef.current = spec;
  const stateConfigRef = useRef(stateConfig);
  stateConfigRef.current = stateConfig;
  const cameraModeRef = useRef(cameraMode);
  cameraModeRef.current = cameraMode;
  const screenStateRef = useRef(screenState);
  screenStateRef.current = screenState;
  const rotatedLandscapeRef = useRef(rotatedLandscape);
  rotatedLandscapeRef.current = rotatedLandscape;
  const onStepRef = useRef(onStepSimulation);
  onStepRef.current = onStepSimulation;
  const onSwitchRef = useRef(onSwitchAction);
  onSwitchRef.current = onSwitchAction;

  const rigRef = useRef<AircraftRig | null>(null);
  const worldRef = useRef<WorldRig | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const maxAnisoRef = useRef<number>(4);
  const softwareGlRef = useRef<boolean>(false);
  const mobileViewportRef = useRef<boolean>(false);

  const lookYawOffsetRef = useRef(0);
  const lookPitchOffsetRef = useRef(0);
  const orbitAngleRef = useRef(0.65);
  const orbitElevRef = useRef(0.28);
  const orbitDistRef = useRef(46);
  const titleAngleOffsetRef = useRef(0);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const dragMovedRef = useRef(false);
  const pinchDistRef = useRef<number | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const crashStartTimeRef = useRef<number | null>(null);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    if (rigRef.current) {
      scene.remove(rigRef.current.root);
      rigRef.current.dispose();
      rigRef.current = null;
    }
    const newRig = buildAircraftModel(spec, maxAnisoRef.current);
    scene.add(newRig.root);
    rigRef.current = newRig;
    orbitDistRef.current = Math.max(spec.wingspanM * 1.15, spec.lengthM * 1.25);
  }, [spec]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene || !worldRef.current) return;
    scene.remove(worldRef.current.group);
    scene.remove(worldRef.current.skyDome);
    scene.remove(worldRef.current.hemiLight);
    scene.remove(worldRef.current.sunLight);
    scene.remove(worldRef.current.sunLight.target);
    scene.remove(worldRef.current.sunDisc);
    scene.remove(worldRef.current.lightningLight);
    scene.remove(worldRef.current.precipPoints);
    worldRef.current.dispose();

    worldRef.current = buildAirportWorld(
      scene,
      maxAnisoRef.current,
      softwareGlRef.current,
      mobileViewportRef.current,
      stateConfig
    );
  }, [stateConfig]);

  useEffect(() => {
    lookYawOffsetRef.current = 0;
    lookPitchOffsetRef.current = 0;
  }, [cameraMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const isMobileViewport = container.clientWidth < 680;
    softwareGlRef.current = isSoftwareGl;
    mobileViewportRef.current = isMobileViewport;
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    const maxDpr = isSoftwareGl ? 1 : isMobileViewport ? 1.5 : 1.75;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    canvasElStyleSetup: {
      renderer.domElement.style.touchAction = 'none';
      renderer.domElement.style.display = 'block';
      break canvasElStyleSetup;
    }
    container.appendChild(renderer.domElement);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    maxAnisoRef.current = maxAniso;

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.24,
      68000
    );

    const world = buildAirportWorld(scene, maxAniso, isSoftwareGl, isMobileViewport, stateConfigRef.current);
    worldRef.current = world;
    const initialRig = buildAircraftModel(specRef.current, maxAniso);
    scene.add(initialRig.root);
    rigRef.current = initialRig;

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const canvasEl = renderer.domElement;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
    };
    canvasEl.addEventListener('webglcontextlost', handleContextLost);
    canvasEl.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    let lastHoverCheck = 0;
    const updatePointerNdc = (e: PointerEvent) => {
      const rect = canvasEl.getBoundingClientRect();
      if (rotatedLandscapeRef.current) {
        const normX = (e.clientY - rect.top) / Math.max(1, rect.height);
        const normY = (rect.right - e.clientX) / Math.max(1, rect.width);
        _pointer.x = normX * 2 - 1;
        _pointer.y = -(normY * 2 - 1);
      } else {
        _pointer.x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
        _pointer.y = -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      }
      isDraggingRef.current = true;
      dragMovedRef.current = false;
      dragStartRef.current = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activePointersRef.current.has(e.pointerId)) {
        activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      }

      // Two-finger pinch zoom for 360° Orbit & Title Hangar
      if (activePointersRef.current.size === 2) {
        const pts = Array.from(activePointersRef.current.values());
        const newPinch = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (pinchDistRef.current !== null && Math.abs(newPinch - pinchDistRef.current) > 1) {
          const delta = pinchDistRef.current - newPinch;
          orbitDistRef.current = THREE.MathUtils.clamp(
            orbitDistRef.current + delta * 0.14,
            specRef.current.wingspanM * 0.65,
            specRef.current.wingspanM * 5.2
          );
        }
        pinchDistRef.current = newPinch;
        dragMovedRef.current = true;
        return;
      }

      if (isDraggingRef.current) {
        const rawDx = e.clientX - dragStartRef.current.x;
        const rawDy = e.clientY - dragStartRef.current.y;
        const dx = rotatedLandscapeRef.current ? rawDy : rawDx;
        const dy = rotatedLandscapeRef.current ? -rawDx : rawDy;
        if (Math.hypot(dx, dy) > 4) dragMovedRef.current = true;
        dragStartRef.current = { x: e.clientX, y: e.clientY };

        if (screenStateRef.current === 'TITLE') {
          titleAngleOffsetRef.current -= dx * 0.007;
          orbitElevRef.current = THREE.MathUtils.clamp(orbitElevRef.current + dy * 0.005, 0.06, 1.15);
        } else if (cameraModeRef.current === 'orbit') {
          orbitAngleRef.current -= dx * 0.0075;
          orbitElevRef.current = THREE.MathUtils.clamp(orbitElevRef.current + dy * 0.006, -1.2, 1.44);
        } else if (cameraModeRef.current === 'chase') {
          lookYawOffsetRef.current = THREE.MathUtils.clamp(lookYawOffsetRef.current - dx * 0.0065, -Math.PI, Math.PI);
          lookPitchOffsetRef.current = THREE.MathUtils.clamp(lookPitchOffsetRef.current + dy * 0.005, -0.55, 0.95);
        } else if (cameraModeRef.current === 'cockpit' || cameraModeRef.current === 'instruments') {
          lookYawOffsetRef.current = THREE.MathUtils.clamp(lookYawOffsetRef.current - dx * 0.0045, -1.35, 1.35);
          lookPitchOffsetRef.current = THREE.MathUtils.clamp(lookPitchOffsetRef.current - dy * 0.0045, -0.7, 0.6);
        }
      }

      const now = performance.now();
      if (now - lastHoverCheck > 60 && rigRef.current && (cameraModeRef.current === 'cockpit' || cameraModeRef.current === 'instruments')) {
        lastHoverCheck = now;
        updatePointerNdc(e);
        _raycaster.layers.set(1);
        _raycaster.setFromCamera(_pointer, camera);
        const meshes = rigRef.current.interactiveSwitches.map((s) => s.mesh);
        const hits = _raycaster.intersectObjects(meshes, false);
        if (hits.length > 0) {
          setHoveredSwitchLabel(hits[0].object.userData.label as string);
          canvasEl.style.cursor = 'pointer';
        } else {
          setHoveredSwitchLabel(null);
          canvasEl.style.cursor = isDraggingRef.current ? 'grabbing' : 'default';
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      activePointersRef.current.delete(e.pointerId);
      if (activePointersRef.current.size < 2) {
        pinchDistRef.current = null;
      }
      if (!dragMovedRef.current && rigRef.current && (cameraModeRef.current === 'cockpit' || cameraModeRef.current === 'instruments')) {
        updatePointerNdc(e);
        _raycaster.layers.set(1);
        _raycaster.setFromCamera(_pointer, camera);
        const meshes = rigRef.current.interactiveSwitches.map((s) => s.mesh);
        const hits = _raycaster.intersectObjects(meshes, false);
        if (hits.length > 0) {
          const actionId = hits[0].object.userData.actionId as string;
          if (actionId) onSwitchRef.current(actionId);
        }
      }
      if (activePointersRef.current.size === 0) {
        isDraggingRef.current = false;
      }
      canvasEl.style.cursor = 'default';
    };

    const onWheel = (e: WheelEvent) => {
      if (cameraModeRef.current === 'orbit' || screenStateRef.current === 'TITLE') {
        orbitDistRef.current = THREE.MathUtils.clamp(
          orbitDistRef.current + e.deltaY * 0.04,
          specRef.current.wingspanM * 0.65,
          specRef.current.wingspanM * 5.2
        );
      }
    };

    const onDoubleClick = () => {
      lookYawOffsetRef.current = 0;
      lookPitchOffsetRef.current = 0;
      orbitElevRef.current = 0.28;
    };

    canvasEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    canvasEl.addEventListener('wheel', onWheel, { passive: true });
    canvasEl.addEventListener('dblclick', onDoubleClick);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;
    let lastCockpitDraw = 0;
    let camInitialized = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 16);
        }
      };
      frameId = window.setTimeout(poll, 4);
    };

    const tick = () => {
      if (disposed) return;

      const rawDt = clock.getDelta();
      const dt = Math.min(rawDt, 0.05);
      const elapsed = clock.elapsedTime;

      if (screenStateRef.current === 'PLAYING') {
        onStepRef.current(dt, elapsed);
      }

      const tel = telemetryRef.current;
      const sw = switchesRef.current;
      const ap = autopilotRef.current;
      const inp = inputsRef.current;
      const wx = weatherRef.current;
      const curSpec = specRef.current;
      const rig = rigRef.current;

      _aircraftPos.set(tel.x, tel.y, tel.z);
      _euler.set(
        THREE.MathUtils.degToRad(tel.pitchDeg),
        -THREE.MathUtils.degToRad(tel.headingDeg),
        -THREE.MathUtils.degToRad(tel.rollDeg),
        'YXZ'
      );
      _quat.setFromEuler(_euler);

      if (rig) {
        rig.root.position.copy(_aircraftPos);
        rig.root.quaternion.copy(_quat);

        const avgN1 = tel.n1Pct.slice(0, curSpec.engines).reduce((a, b) => a + b, 0) / curSpec.engines;
        const spinRate = (avgN1 / 100) * 42;
        for (const p of rig.propellers) p.rotation.z += spinRate * dt;
        for (const f of rig.fanSpinners) f.rotation.z += spinRate * dt * 1.4;

        rig.aileronLeft.rotation.x = -inp.roll * 0.42;
        rig.aileronRight.rotation.x = inp.roll * 0.42;
        rig.elevator.rotation.x = inp.pitch * 0.4;
        rig.rudder.rotation.y = -inp.yaw * 0.42;

        const flapRad = THREE.MathUtils.degToRad(tel.flapsDeg);
        rig.flapsLeft.rotation.x = flapRad * 0.85;
        rig.flapsRight.rotation.x = flapRad * 0.85;
        for (const sp of rig.spoilers) {
          sp.rotation.x = -tel.spoilerPos * 0.72;
        }

        for (const g of rig.gearGroups) {
          g.rotation.x = -(1 - tel.gearPos) * (Math.PI * 0.48);
          g.visible = tel.gearPos > 0.08;
        }

        // 3D Cockpit Yoke, Throttles, Flap Lever & Gear Lever
        rig.yokePivot.rotation.z = -inp.roll * 0.52;
        rig.yokePivot.rotation.x = -inp.pitch * 0.24;
        for (const lever of rig.throttleLevers) {
          lever.rotation.x = -inp.throttle * 0.72;
        }
        rig.flapLever.rotation.x = -(sw.flapsDetent / 4) * 0.65;
        rig.gearLever.rotation.x = sw.gearDown ? -0.35 : 0.35;

        const strobePulse = !tel.crashed && sw.strobeLights && (elapsed % 1.2) < 0.1;
        const beaconPulse = !tel.crashed && sw.beaconLights && (elapsed % 1.0) < 0.22;
        for (const m of rig.navLightsMeshes) m.visible = sw.navLights && !tel.crashed;
        for (const m of rig.strobeLightMeshes) m.visible = strobePulse;
        rig.beaconLightMesh.visible = beaconPulse;
        rig.landingSpotLight.intensity = sw.landingLights && sw.battery && !tel.crashed ? 110 : 0;
        for (const b of rig.landingLightBulbs) b.visible = sw.landingLights && sw.battery && !tel.crashed;

        const showFuelDump =
          !tel.crashed && sw.fuelDumpActive && sw.battery && tel.fuelKg > curSpec.maxFuelKg * 0.04;
        const dumpLenScale = showFuelDump ? 0.9 + Math.sin(elapsed * 22) * 0.15 : 1;
        for (const d of rig.fuelDumpTrails) {
          d.visible = showFuelDump;
          if (showFuelDump) {
            d.scale.set(1, 1, dumpLenScale);
          }
        }

        // 3D Crash Explosion Fireball, Shockwave & Smoke Plumes
        if (tel.crashed) {
          if (crashStartTimeRef.current === null) {
            crashStartTimeRef.current = elapsed;
          }
          const age = Math.max(0, elapsed - crashStartTimeRef.current);
          rig.explosionGroup.visible = true;

          // Fireball bright expansion then collapse into smoldering embers
          const burst = Math.min(1, age / 0.45);
          const fade = Math.max(0, 1 - Math.max(0, age - 0.35) / 2.2);
          const coreScale = 0.6 + burst * 2.8;
          rig.explosionCore.visible = fade > 0.02;
          rig.explosionCore.scale.setScalar(coreScale);
          (rig.explosionCore.material as THREE.MeshBasicMaterial).opacity = fade * 0.95;

          const outerScale = 0.8 + Math.min(1, age / 0.85) * 3.8;
          rig.explosionOuter.visible = fade > 0.02;
          rig.explosionOuter.scale.setScalar(outerScale);
          (rig.explosionOuter.material as THREE.MeshBasicMaterial).opacity = fade * 0.78;

          const waveAge = Math.min(1, age / 1.15);
          rig.explosionWave.visible = waveAge < 0.98;
          rig.explosionWave.scale.setScalar(0.6 + waveAge * 6.5);
          (rig.explosionWave.material as THREE.MeshBasicMaterial).opacity = (1 - waveAge) * 0.82;

          for (let i = 0; i < rig.explosionSmoke.length; i++) {
            const s = rig.explosionSmoke[i];
            const dir = rig.explosionDebrisDirs[i];
            const isFlame = i < 7;
            const travel = isFlame ? Math.min(2.6, age * 2.8) : (age * 1.45) % 4.5;
            s.position.set(
              dir.x * travel * 3.2,
              Math.max(0, dir.y * travel * 3.8),
              dir.z * travel * 3.2
            );
            const pScale = isFlame ? Math.max(0.1, (1 - age * 0.35) * 1.8) : 0.75 + travel * 0.65;
            s.scale.setScalar(pScale);
            s.rotation.x += dt * 1.8;
            s.rotation.y += dt * 1.4;
            (s.material as THREE.MeshBasicMaterial).opacity = isFlame
              ? Math.max(0, 0.9 - age * 0.42)
              : Math.max(0.12, 0.78 - (travel / 4.5) * 0.65);
          }
        } else {
          crashStartTimeRef.current = null;
          rig.explosionGroup.visible = false;
        }

        const isPlaying = screenStateRef.current === 'PLAYING';
        const inCockpit = cameraModeRef.current === 'cockpit';
        const inInstruments = cameraModeRef.current === 'instruments';
        const inFlightDeck = isPlaying && (inCockpit || inInstruments);
        rig.cockpitGroup.visible = inFlightDeck;
        rig.exteriorWindshieldGroup.visible = !inFlightDeck;
        rig.fuseMesh.visible = !inFlightDeck;

        if (inFlightDeck && performance.now() - lastCockpitDraw > 140) {
          lastCockpitDraw = performance.now();
          draw3DCockpitDisplays(rig.cockpitCtx, rig.cockpitTexture, {
            powered: sw.battery && sw.avionics,
            iasKt: tel.iasKt,
            tasKt: tel.tasKt,
            altFt: tel.altitudeFt,
            vsFpm: tel.verticalSpeedFpm,
            headingDeg: tel.headingDeg,
            pitchDeg: tel.pitchDeg,
            rollDeg: tel.rollDeg,
            n1Avg: avgN1,
            flapsDeg: tel.flapsDeg,
            gearDown: sw.gearDown,
            ilsLoc: tel.ilsLocDeviation,
            ilsGs: tel.ilsGsDeviation,
            hasIls: tel.ilsActiveRunway !== null,
            apMaster: ap.master,
            targetAltFt: ap.targetAltitudeFt,
            targetHdgDeg: ap.targetHeadingDeg,
            targetSpdKt: ap.targetSpeedKt,
          });
        }
      }

      let desiredFov = camera.fov;
      let desiredNear = camera.near;

      if (screenStateRef.current === 'TITLE') {
        const titleAngle = elapsed * 0.1 + 0.72 + titleAngleOffsetRef.current;
        const portraitAspectFactor = camera.aspect < 1 ? Math.min(1.65, 1.05 / Math.max(0.48, camera.aspect)) : 1;
        const dist = orbitDistRef.current * 0.94 * portraitAspectFactor;
        const elev = Math.max(0.08, orbitElevRef.current * 0.86);
        _camTargetPos.set(
          _aircraftPos.x + Math.cos(elev) * Math.sin(titleAngle) * dist,
          Math.max(2.0, _aircraftPos.y + curSpec.gearHeightM + Math.sin(elev) * dist * 0.62),
          _aircraftPos.z + Math.cos(elev) * Math.cos(titleAngle) * dist
        );
        _camLookTarget.set(
          _aircraftPos.x,
          _aircraftPos.y + curSpec.gearHeightM + curSpec.wingspanM * 0.015,
          _aircraftPos.z
        );
        camera.up.set(0, 1, 0);
        camera.position.copy(_camTargetPos);
        camera.lookAt(_camLookTarget);
        desiredFov = 46;
        desiredNear = 1.0;
      } else {
        const mode = cameraModeRef.current;
        const hdgRad = THREE.MathUtils.degToRad(tel.headingDeg);
        const sinH = Math.sin(hdgRad);
        const cosH = Math.cos(hdgRad);

        if (mode === 'cockpit') {
          // Captain eye seated slightly left of center divider ("divisa") with panoramic runway view!
          const [ox, oy, oz] = curSpec.cockpitOffset;
          const eyeX = ox - 0.20;
          const eyeY = curSpec.gearHeightM + oy + 0.26;
          const eyeZ = oz + 0.04;
          _offsetVec.set(eyeX, eyeY, eyeZ).applyQuaternion(_quat).add(_aircraftPos);

          const yaw = hdgRad + lookYawOffsetRef.current;
          const pitch = THREE.MathUtils.degToRad(tel.pitchDeg) * 0.45 + lookPitchOffsetRef.current;
          _lookOffset.set(
            _offsetVec.x + Math.sin(yaw) * Math.cos(pitch) * 50,
            _offsetVec.y + Math.sin(pitch) * 50,
            _offsetVec.z - Math.cos(yaw) * Math.cos(pitch) * 50
          );

          camera.up.set(0, 1, 0);
          camera.position.copy(_offsetVec);
          camera.lookAt(_lookOffset);
          desiredFov = 68;
          desiredNear = 0.12;
        } else if (mode === 'instruments') {
          const [ox, oy, oz] = curSpec.cockpitOffset;
          const eyeX = ox;
          const eyeY = curSpec.gearHeightM + oy - 0.08;
          const eyeZ = oz + 0.02;
          _offsetVec.set(eyeX, eyeY, eyeZ);
          _offsetVec.applyQuaternion(_quat).add(_aircraftPos);

          const yaw = lookYawOffsetRef.current;
          const pitch = lookPitchOffsetRef.current - 0.30;
          _lookOffset.set(
            eyeX + Math.sin(yaw) * 24,
            eyeY + Math.sin(pitch) * 24,
            eyeZ - Math.cos(yaw) * 24
          );
          _lookOffset.applyQuaternion(_quat).add(_aircraftPos);

          camera.up.set(0, 1, 0).applyQuaternion(_quat);
          camera.position.copy(_offsetVec);
          camera.lookAt(_lookOffset);
          desiredFov = 52;
          desiredNear = 0.12;
        } else if (mode === 'chase') {
          // Smooth external chase camera with free drag-look around aircraft
          const chaseDist = curSpec.chaseDistanceM * 0.88;
          const chaseHeight = curSpec.chaseHeightM * 0.72;
          const viewYaw = hdgRad + lookYawOffsetRef.current;
          const viewPitch = lookPitchOffsetRef.current;
          _offsetVec.set(
            _aircraftPos.x - Math.sin(viewYaw) * Math.cos(viewPitch) * chaseDist,
            Math.max(1.8, _aircraftPos.y + curSpec.gearHeightM + chaseHeight + Math.sin(viewPitch) * chaseDist * 0.65),
            _aircraftPos.z + Math.cos(viewYaw) * Math.cos(viewPitch) * chaseDist
          );

          if (!camInitialized) {
            camera.position.copy(_offsetVec);
            camInitialized = true;
          } else {
            const dampLambda = 8.5;
            camera.position.x = THREE.MathUtils.damp(camera.position.x, _offsetVec.x, dampLambda, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, _offsetVec.y, dampLambda, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, _offsetVec.z, dampLambda, dt);
          }
          _lookOffset.set(
            _aircraftPos.x + sinH * 10,
            _aircraftPos.y + curSpec.gearHeightM + curSpec.wingspanM * 0.03,
            _aircraftPos.z - cosH * 10
          );
          camera.up.set(0, 1, 0);
          camera.lookAt(_lookOffset);
          const speedFov = 54 + Math.min(12, (tel.iasKt / 420) * 12);
          desiredFov = THREE.MathUtils.damp(camera.fov, speedFov, 4, dt);
          desiredNear = Math.max(0.9, Math.min(8, camera.position.y * 0.02));
        } else if (mode === 'tower') {
          // Snap smoothly to nearest airport control tower
          let bestTower = { x: 275, y: 47.5, z: -45 };
          let bestDistSq = Math.hypot(_aircraftPos.x - 275, _aircraftPos.z + 45);
          for (const rap of REGIONAL_AIRPORTS) {
            const d = Math.hypot(_aircraftPos.x - (rap.x + 150), _aircraftPos.z - (rap.z - 60));
            if (d < bestDistSq) {
              bestDistSq = d;
              bestTower = { x: rap.x + 150, y: 28.5, z: rap.z - 60 };
            }
          }
          _camTargetPos.set(bestTower.x, bestTower.y, bestTower.z);
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 8, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 8, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 8, dt);
          camera.up.set(0, 1, 0);
          camera.lookAt(_aircraftPos.x, _aircraftPos.y + curSpec.gearHeightM, _aircraftPos.z);
          const distToTower = camera.position.distanceTo(_aircraftPos);
          const zoomFov = THREE.MathUtils.clamp(9500 / Math.max(160, distToTower), 15, 52);
          desiredFov = THREE.MathUtils.damp(camera.fov, zoomFov, 5, dt);
          desiredNear = 1.5;
        } else if (mode === 'orbit') {
          // Free 360° orbit camera centered on aircraft (rotates cleanly to any azimuth & elevation)
          const r = orbitDistRef.current;
          const elev = orbitElevRef.current;
          const ang = orbitAngleRef.current;
          const minCamY = tel.onGround ? 1.5 : 1.0;
          _camTargetPos.set(
            _aircraftPos.x + Math.cos(elev) * Math.sin(ang) * r,
            Math.max(minCamY, _aircraftPos.y + curSpec.gearHeightM + Math.sin(elev) * r),
            _aircraftPos.z + Math.cos(elev) * Math.cos(ang) * r
          );
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 11, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 11, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 11, dt);
          camera.up.set(0, 1, 0);
          camera.lookAt(_aircraftPos.x, _aircraftPos.y + curSpec.gearHeightM, _aircraftPos.z);
          desiredFov = 52;
          desiredNear = Math.max(0.7, Math.min(8, camera.position.y * 0.02));
        }
      }

      if (Math.abs(camera.fov - desiredFov) > 0.05 || Math.abs(camera.near - desiredNear) > 0.08) {
        camera.fov = desiredFov;
        camera.near = desiredNear;
        camera.updateProjectionMatrix();
      }

      // Update World after camera position is updated so sky dome & cloud billboards match camera!
      const isParkedAtStart = tel.onGround && tel.gsKt < 4 && Math.abs(tel.z + 1440) < 120;
      const activeWorld = worldRef.current;
      if (activeWorld) {
        updateAirportWorld(activeWorld, scene, camera, wx, _aircraftPos, isParkedAtStart, elapsed, dt);
      }

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    if (isSoftwareGl) {
      frameId = window.setTimeout(tick, 16);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      canvasEl.removeEventListener('wheel', onWheel);
      canvasEl.removeEventListener('dblclick', onDoubleClick);
      canvasEl.removeEventListener('webglcontextlost', handleContextLost);
      canvasEl.removeEventListener('webglcontextrestored', handleContextRestored);

      if (rigRef.current) {
        scene.remove(rigRef.current.root);
        rigRef.current.dispose();
      }
      worldRef.current?.dispose();
      envTex.dispose();
      renderer.dispose();
      if (canvasEl.parentNode === container) {
        container.removeChild(canvasEl);
      }
    };
  }, []);

  return (
    <div ref={mountRef} className="w-full h-full relative overflow-hidden bg-[#090d14] touch-none">
      {hoveredSwitchLabel && (cameraMode === 'cockpit' || cameraMode === 'instruments') && (
        <div className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded bg-slate-900/90 border border-amber-400/50 text-amber-300 text-xs font-mono-tech tracking-wide">
          Toque para acionar: {hoveredSwitchLabel}
        </div>
      )}
      {screenState === 'PLAYING' && cameraMode === 'orbit' && (
        <div className="absolute top-2 right-2 z-20 flex items-center gap-1 bg-slate-950/80 border border-slate-700/80 rounded-lg p-1 font-mono-tech text-[11px]">
          <span className="px-1.5 text-slate-300 hidden sm:inline">Arraste 360° · Pinça Zoom</span>
          <button
            type="button"
            onClick={() => {
              orbitDistRef.current = Math.max(spec.wingspanM * 0.65, orbitDistRef.current * 0.82);
            }}
            className="min-w-[30px] min-h-[28px] px-2 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold"
            title="Aproximar Zoom"
          >
            +
          </button>
          <button
            type="button"
            onClick={() => {
              orbitDistRef.current = Math.min(spec.wingspanM * 5.2, orbitDistRef.current * 1.22);
            }}
            className="min-w-[30px] min-h-[28px] px-2 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold"
            title="Afastar Zoom"
          >
            -
          </button>
          <button
            type="button"
            onClick={() => {
              orbitAngleRef.current = 0.65;
              orbitElevRef.current = 0.28;
              orbitDistRef.current = Math.max(spec.wingspanM * 1.15, spec.lengthM * 1.25);
            }}
            className="min-h-[28px] px-2 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold"
            title="Centralizar Câmera 360°"
          >
            360°
          </button>
        </div>
      )}
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/90 text-slate-200 text-sm">
          Contexto WebGL restaurando... Aguarde um instante.
        </div>
      )}
    </div>
  );
});

