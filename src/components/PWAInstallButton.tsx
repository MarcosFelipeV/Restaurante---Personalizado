import React, { useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'link' | 'button' | 'card';
  label?: string;
  appName?: string;
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'link',
  label = 'Instalar app',
  appName = 'do aplicativo',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'link' && (
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center gap-1.5 text-sm font-medium text-ink-muted hover:text-ink active:text-brand transition-colors whitespace-nowrap shrink-0 cursor-pointer ${className}`}
        >
          {label}
        </button>
      )}

      {variant === 'button' && (
        <button
          type="button"
          onClick={handleClick}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-surface-muted active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer ${className}`}
        >
          <Download className="h-4 w-4 text-brand" />
          {label}
        </button>
      )}

      {variant === 'card' && (
        <button
          type="button"
          onClick={handleClick}
          className={`flex w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-left hover:bg-surface-muted active:scale-[0.99] transition-all cursor-pointer ${className}`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <Smartphone className="h-5 w-5 text-brand shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-ink truncate">Adicionar à tela inicial</p>
              <p className="text-xs text-ink-muted truncate">Abra como aplicativo no Android ou iPhone</p>
            </div>
          </div>
          <Download className="h-4 w-4 text-ink-muted shrink-0" />
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 animate-fade-in"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-surface p-6 shadow-xl animate-slide-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 id="pwa-guide-title" className="font-display text-lg font-bold text-ink">
                  Salvar na tela inicial
                </h3>
                <p className="mt-1 text-sm text-ink-muted">
                  Funciona como um aplicativo sem precisar baixar na Play Store nem na App Store.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted transition-colors cursor-pointer"
                aria-label="Fechar instruções"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              {isIOS ? (
                <div className="space-y-3 text-sm text-ink">
                  <p className="font-semibold">No iPhone / iPad (Safari):</p>
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-xs font-semibold tabular-nums">
                      1
                    </span>
                    <p className="text-ink-muted">
                      Toque no botão <strong className="text-ink">Compartilhar</strong>{' '}
                      <Share className="inline h-3.5 w-3.5 text-ink" /> na barra inferior do Safari.
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-xs font-semibold tabular-nums">
                      2
                    </span>
                    <p className="text-ink-muted">
                      Role para baixo e toque em <strong className="text-ink">Adicionar à Tela de Início</strong>{' '}
                      <PlusSquare className="inline h-3.5 w-3.5 text-ink" />.
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-xs font-semibold tabular-nums">
                      3
                    </span>
                    <p className="text-ink-muted">
                      Confirme tocando em <strong className="text-ink">Adicionar</strong> no canto superior direito.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 text-sm text-ink">
                  <p className="font-semibold">No Android (Chrome) ou computador:</p>
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-xs font-semibold tabular-nums">
                      1
                    </span>
                    <p className="text-ink-muted">
                      Abra o menu do navegador <MoreVertical className="inline h-3.5 w-3.5 text-ink" /> (ou o ícone de instalação na barra de endereço).
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-xs font-semibold tabular-nums">
                      2
                    </span>
                    <p className="text-ink-muted">
                      Selecione <strong className="text-ink">Instalar aplicativo</strong> ou{' '}
                      <strong className="text-ink">Adicionar à tela inicial</strong>.
                    </p>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-surface-muted text-xs font-semibold tabular-nums">
                      3
                    </span>
                    <p className="text-ink-muted">
                      O ícone <strong className="text-ink">{appName}</strong> aparecerá junto aos seus outros apps.
                    </p>
                  </div>
                  <p className="pt-1 text-xs text-ink-muted">
                    Dica: se estiver no iPhone, abra este link no Safari e use Compartilhar → Adicionar à Tela de Início.
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full rounded-xl bg-brand py-2.5 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
