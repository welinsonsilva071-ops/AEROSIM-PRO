import { AIRPORT_INFO } from '../data/airport';
import type {
  AircraftSpec,
  AircraftTelemetry,
  CockpitSwitches,
  ControlInputs,
  FlightEvent,
  FlightLogSample,
  WeatherState,
} from '../types/sim';

export class FlightLogger {
  private samples: FlightLogSample[] = [];
  private events: FlightEvent[] = [];
  private lastSampleTime = -1;
  private maxAltFt = 0;
  private maxIasKt = 0;
  private maxGForce = 1;
  private initialFuelKg = 0;

  public reset(initialFuelKg: number) {
    this.samples = [];
    this.events = [];
    this.lastSampleTime = -1;
    this.maxAltFt = 0;
    this.maxIasKt = 0;
    this.maxGForce = 1;
    this.initialFuelKg = initialFuelKg;
  }

  public addEvent(t: number, type: FlightEvent['type'], message: string) {
    this.events.push({
      t: Number(t.toFixed(2)),
      isoTime: new Date().toISOString(),
      type,
      message,
    });
  }

  public recordSample(
    telemetry: AircraftTelemetry,
    inputs: ControlInputs,
    switches: CockpitSwitches,
    weather: WeatherState,
    spec: AircraftSpec
  ) {
    this.maxAltFt = Math.max(this.maxAltFt, telemetry.altitudeFt);
    this.maxIasKt = Math.max(this.maxIasKt, telemetry.iasKt);
    this.maxGForce = Math.max(this.maxGForce, telemetry.gForce);

    // Record at 4 Hz (every 0.25s)
    if (telemetry.flightTimeSec - this.lastSampleTime < 0.25) return;
    this.lastSampleTime = telemetry.flightTimeSec;

    // Convert Z (North = -Z) and X (East = +X) to virtual lat/lon degrees
    const lat = AIRPORT_INFO.originLat + (-telemetry.z / 111320);
    const lon = AIRPORT_INFO.originLon + telemetry.x / (111320 * Math.cos((AIRPORT_INFO.originLat * Math.PI) / 180));
    const n1Avg = telemetry.n1Pct.slice(0, spec.engines).reduce((a, b) => a + b, 0) / spec.engines;

    this.samples.push({
      t: Number(telemetry.flightTimeSec.toFixed(2)),
      isoTime: new Date().toISOString(),
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      altFt: Math.round(telemetry.altitudeFt),
      aglFt: Math.round(telemetry.aglFt),
      iasKt: Number(telemetry.iasKt.toFixed(1)),
      gsKt: Number(telemetry.gsKt.toFixed(1)),
      vsFpm: Math.round(telemetry.verticalSpeedFpm),
      pitchDeg: Number(telemetry.pitchDeg.toFixed(2)),
      rollDeg: Number(telemetry.rollDeg.toFixed(2)),
      headingDeg: Number(telemetry.headingDeg.toFixed(1)),
      throttlePct: Math.round(inputs.throttle * 100),
      n1AvgPct: Number(n1Avg.toFixed(1)),
      flapsDeg: Math.round(telemetry.flapsDeg),
      gearDown: switches.gearDown,
      gForce: Number(telemetry.gForce.toFixed(2)),
      windDirDeg: Math.round(weather.windDirectionDeg),
      windSpdKt: Math.round(weather.windSpeedKt),
      onGround: telemetry.onGround,
    });
  }

  public getSamples(): FlightLogSample[] {
    return this.samples;
  }

  public getEvents(): FlightEvent[] {
    return this.events;
  }

  public getSummary(telemetry: AircraftTelemetry) {
    return {
      durationSec: Math.round(telemetry.flightTimeSec),
      distanceNm: Number(telemetry.distanceFlownNm.toFixed(2)),
      maxAltFt: Math.round(this.maxAltFt),
      maxIasKt: Math.round(this.maxIasKt),
      maxGForce: Number(this.maxGForce.toFixed(2)),
      fuelBurnedKg: Math.max(0, Math.round(this.initialFuelKg - telemetry.fuelKg)),
      touchdownFpm: telemetry.touchdownFpm !== null ? Math.round(telemetry.touchdownFpm) : null,
      landingGrade: telemetry.lastLandingGrade,
      sampleCount: this.samples.length,
    };
  }

  public exportCSV(spec: AircraftSpec): string {
    const header = [
      't_sec',
      'iso_time',
      'aircraft',
      'lat',
      'lon',
      'alt_ft',
      'agl_ft',
      'ias_kt',
      'gs_kt',
      'vs_fpm',
      'pitch_deg',
      'roll_deg',
      'heading_deg',
      'throttle_pct',
      'n1_avg_pct',
      'flaps_deg',
      'gear_down',
      'g_force',
      'wind_dir_deg',
      'wind_spd_kt',
      'on_ground',
    ].join(',');

    const rows = this.samples.map((s) =>
      [
        s.t,
        s.isoTime,
        spec.id,
        s.lat,
        s.lon,
        s.altFt,
        s.aglFt,
        s.iasKt,
        s.gsKt,
        s.vsFpm,
        s.pitchDeg,
        s.rollDeg,
        s.headingDeg,
        s.throttlePct,
        s.n1AvgPct,
        s.flapsDeg,
        s.gearDown ? 1 : 0,
        s.gForce,
        s.windDirDeg,
        s.windSpdKt,
        s.onGround ? 1 : 0,
      ].join(',')
    );
    return [header, ...rows].join('\n');
  }

  public exportJSON(spec: AircraftSpec, telemetry: AircraftTelemetry, weather: WeatherState): string {
    return JSON.stringify(
      {
        simulator: 'AeroSim Pro FDR',
        exportedAt: new Date().toISOString(),
        airport: AIRPORT_INFO.icao,
        aircraft: {
          id: spec.id,
          name: spec.name,
          category: spec.category,
          massKg: spec.massKg,
        },
        summary: this.getSummary(telemetry),
        weatherSnapshot: weather,
        events: this.events,
        telemetrySamples: this.samples,
      },
      null,
      2
    );
  }

  public exportKML(spec: AircraftSpec): string {
    const coords = this.samples
      .map((s) => `${s.lon},${s.lat},${(s.altFt * 0.3048).toFixed(1)}`)
      .join(' ');
    return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>AeroSim Pro - ${spec.name}</name>
    <description>Trajetoria de voo exportada pelo gravador FDR AeroSim Pro</description>
    <Style id="flightPathStyle">
      <LineStyle>
        <color>ff00d2ff</color>
        <width>3</width>
      </LineStyle>
      <PolyStyle>
        <color>4400d2ff</color>
      </PolyStyle>
    </Style>
    <Placemark>
      <name>Trajetoria ${spec.shortName}</name>
      <styleUrl>#flightPathStyle</styleUrl>
      <LineString>
        <extrude>1</extrude>
        <tessellate>1</tessellate>
        <altitudeMode>absolute</altitudeMode>
        <coordinates>${coords}</coordinates>
      </LineString>
    </Placemark>
  </Document>
</kml>`;
  }
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
