import React, { useEffect, useState } from 'react';
import { CheckCircle2, Circle, PlaneTakeoff, Users } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import type { AircraftSpec, CockpitSwitches } from '../types/sim';

const BOARDING_IMG = '/src/assets/images/passengers_boarding_aircraft_1796312252897.jpg';
const CREW_IMG = '/src/assets/images/crew_cockpit_checklist_1796312252642.jpg';

interface PreFlightModalProps {
  spec: AircraftSpec;
  switches: CockpitSwitches;
  onUpdateSwitches: (patch: Partial<CockpitSwitches>) => void;
  onAutoConfigureAll: () => void;
  onConfirmTakeoff: () => void;
}

export const PreFlightModal: React.FC<PreFlightModalProps> = ({
  spec,
  switches,
  onUpdateSwitches,
  onAutoConfigureAll,
  onConfirmTakeoff,
}) => {
  const [boardingPct, setBoardingPct] = useState(35);
  const [doorsClosed, setDoorsClosed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setBoardingPct((p) => {
        if (p >= 100) {
          clearInterval(timer);
          return 100;
        }
        return Math.min(100, p + 5);
      });
    }, 180);
    return () => clearInterval(timer);
  }, []);

  const enginesReady = switches.engineIgn[0] && switches.fuelValve[0];
  const lightsReady = switches.navLights && switches.beaconLights;
  const flapsReady = switches.flapsDetent >= 1;

  const checklistItems = [
    {
      id: 'boarding',
      label: '1. Embarque de Passageiros e Fechamento de Portas',
      detail: boardingPct < 100 ? `Embarcando passageiros (${boardingPct}%)...` : 'Todos a bordo · Clique para fechar portas',
      done: doorsClosed && boardingPct >= 100,
      action: () => {
        soundEngine.playSwitchClick(true);
        setBoardingPct(100);
        setDoorsClosed(true);
      },
    },
    {
      id: 'power',
      label: '2. Bateria Master e Painel de Aviônicos',
      detail: 'Energia elétrica e telas PFD/ND ligadas',
      done: switches.battery && switches.avionics,
      action: () => onUpdateSwitches({ battery: true, avionics: true }),
    },
    {
      id: 'engines',
      label: '3. Ignição dos Motores e Bombas de Combustível',
      detail: `${spec.engines} motor(es) estabilizados para partida`,
      done: enginesReady,
      action: () =>
        onUpdateSwitches({
          engineIgn: [true, true, true, true],
          fuelValve: [true, true, true, true],
          apu: true,
        }),
    },
    {
      id: 'flaps',
      label: '4. Flaps de Decolagem Ajustados (10° / CONF 1)',
      detail: 'Superfícies de sustentação configuradas',
      done: flapsReady,
      action: () => onUpdateSwitches({ flapsDetent: Math.max(1, switches.flapsDetent) }),
    },
    {
      id: 'lights',
      label: '5. Luzes de Navegação, Beacon e Pouso',
      detail: 'Sinalização externa ativada na pista',
      done: lightsReady,
      action: () =>
        onUpdateSwitches({
          navLights: true,
          beaconLights: true,
          strobeLights: true,
          landingLights: true,
        }),
    },
    {
      id: 'brakes',
      label: '6. Liberar Freio de Estacionamento para Decolar',
      detail: switches.parkingBrake ? 'Freio travado — clique para liberar' : 'Freio liberado, pista livre',
      done: !switches.parkingBrake,
      action: () => onUpdateSwitches({ parkingBrake: false }),
    },
  ];

  const allDone = checklistItems.every((i) => i.done);

  const handleCompleteAll = () => {
    setBoardingPct(100);
    setDoorsClosed(true);
    onAutoConfigureAll();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-2 sm:p-4">
      <div className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto bg-[#0b1018] border border-slate-700 rounded-xl shadow-2xl text-slate-100">
        {/* Top Real-Human Visual Header: Boarding + Crew Cockpit Checklist */}
        <div className="grid grid-cols-1 sm:grid-cols-2 border-b border-slate-800 rounded-t-xl overflow-hidden">
          <div className="relative h-32 sm:h-44 overflow-hidden bg-slate-900">
            <img
              src={BOARDING_IMG}
              alt="Passageiros e comissária embarcando na aeronave"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-3">
              <div className="flex items-center justify-between text-xs font-mono-tech text-amber-300">
                <span className="flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  EMBARQUE EM ANDAMENTO
                </span>
                <span>{boardingPct}%</span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded overflow-hidden mt-1.5">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${boardingPct}%` }} />
              </div>
            </div>
          </div>

          <div className="relative h-32 sm:h-44 overflow-hidden bg-slate-900">
            <img
              src={CREW_IMG}
              alt="Comandante e copiloto realizando checklist pré-voo no cockpit"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-3">
              <div className="text-xs font-mono-tech text-sky-300">CABINE DE COMANDO · {spec.shortName}</div>
              <div className="font-display font-bold text-sm sm:text-base text-white">
                Checklist Pré-Voo com a Tripulação
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Checklist */}
        <div className="p-3.5 sm:p-5 space-y-3 sm:space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold">Preparação Antes de Voar — {spec.name}</h2>
              <p className="text-xs text-slate-400">
                Clique em cada item para acionar o sistema real no avião ou complete tudo em um clique.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCompleteAll}
              className="px-3.5 py-2 rounded-lg bg-sky-500/20 border border-sky-400 text-sky-200 hover:bg-sky-500/30 text-xs font-medium whitespace-nowrap"
            >
              Completar Checklist Automaticamente
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {checklistItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={item.action}
                className={`flex items-start gap-3 p-3 rounded-lg border text-left transition-colors ${
                  item.done
                    ? 'bg-emerald-950/35 border-emerald-500/60 text-emerald-100'
                    : 'bg-slate-900/90 border-slate-700 hover:border-amber-400 text-slate-200'
                }`}
              >
                {item.done ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <Circle className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-xs font-semibold">{item.label}</div>
                  <div className="text-[11px] font-mono-tech text-slate-400 mt-0.5">{item.detail}</div>
                </div>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onConfirmTakeoff}
              className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-300 text-xs font-medium"
            >
              Pular e Entrar no Cockpit Agora
            </button>
            <button
              type="button"
              onClick={() => {
                if (!allDone) handleCompleteAll();
                onConfirmTakeoff();
              }}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm"
            >
              <PlaneTakeoff className="w-4 h-4" />
              <span>{allDone ? 'Autorizado: Entrar no Cockpit e Decolar' : 'Concluir Embarque e Decolar'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
