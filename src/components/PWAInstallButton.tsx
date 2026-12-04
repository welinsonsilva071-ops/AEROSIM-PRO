import React, { useState } from 'react';
import { Download, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

const APP_ICON_IMG = '/src/assets/images/aerosim_app_icon_1796396719298.jpg';

interface PWAInstallButtonProps {
  compact?: boolean;
  fullWidth?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
  fullWidth = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handlePress = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handlePress()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-sky-400/70 bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 font-mono-tech font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          fullWidth ? 'w-full py-2.5 px-3 text-xs' : compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
        }`}
        title="Instalar AeroSim Pro como Aplicativo (PWA)"
      >
        <Download className="w-3.5 h-3.5 text-sky-300 shrink-0" />
        <span>{isIOS ? 'Instalar no iPhone' : 'Instalar App'}</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-xl bg-[#0c121c] border border-slate-700 p-5 shadow-2xl text-slate-100 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={APP_ICON_IMG}
                  alt="Ícone do aplicativo AeroSim Pro"
                  referrerPolicy="no-referrer"
                  className="w-12 h-12 rounded-xl border border-amber-400/60 object-cover shrink-0"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-white">
                    Instalar AeroSim Pro (PWA)
                  </h3>
                  <p className="text-[11px] font-mono-tech text-sky-300">
                    Ícone na tela inicial · Tela cheia · Modo offline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-400 hover:text-white"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2 text-xs text-slate-300 bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <Share className="w-4 h-4 shrink-0" />
                  <span>Como instalar no Safari (iPhone / iPad):</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                  <li>
                    Toque no botão <strong>Compartilhar</strong> na barra do Safari.
                  </li>
                  <li>
                    Role para baixo e escolha <strong>Adicionar à Tela de Início</strong>.
                  </li>
                  <li>
                    Toque em <strong>Adicionar</strong> para abrir o simulador em tela cheia como aplicativo.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-300 bg-slate-900/80 border border-slate-800 rounded-lg p-3">
                <div className="flex items-center gap-2 font-semibold text-amber-300">
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Como instalar no Android / Chrome / PC:</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300">
                  <li>
                    Se estiver na prévia incorporada, abra o link do app diretamente em uma aba do Chrome.
                  </li>
                  <li>
                    Toque no menu <strong>⋮</strong> do navegador (ou no ícone de instalação na barra de endereço).
                  </li>
                  <li>
                    Selecione <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
                  </li>
                </ol>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-3 left-3 z-50 flex items-center gap-2 rounded-lg bg-amber-600/95 border border-amber-300/60 px-3 py-1.5 text-[11px] font-mono-tech font-semibold text-white shadow-lg pointer-events-none">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Modo Offline · Cache PWA Ativo</span>
    </div>
  );
};
