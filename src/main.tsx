import { Component, StrictMode, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Erro inesperado ao carregar o aplicativo.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Erro capturado pelo ErrorBoundary:', error, info);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleResetAndReload = async () => {
    try {
      localStorage.removeItem('whitelabel_app_db_v3');
      localStorage.removeItem('whitelabel_session_user_id_v3');
      localStorage.removeItem('whitelabel_cart_v3');
      localStorage.removeItem('mesacheia_db_v1');
      localStorage.removeItem('mesacheia_session_user_id_v1');
      localStorage.removeItem('mesacheia_cart_v1');
      if (typeof indexedDB !== 'undefined') {
        indexedDB.deleteDatabase('WhiteLabelAppDB');
        indexedDB.deleteDatabase('MesaCheiaDB');
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore cleanup errors
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F9F9F7] flex items-center justify-center p-6 text-[#1E1E1C]">
          <div className="max-w-md w-full bg-white rounded-2xl border border-[#E5E3DC] shadow-lg p-6 text-center space-y-4">
            <h1 className="text-xl font-bold text-[#C83E1B]">Ops, algo deu errado ao abrir o aplicativo</h1>
            <p className="text-sm text-[#5C5A55]">
              Não foi possível exibir esta tela. Tente recarregar a página ou limpar os dados locais salvos no navegador.
            </p>
            {this.state.errorMessage && (
              <p className="text-xs text-[#7A7872] bg-[#F4F2EC] rounded-lg px-3 py-2 break-words">
                {this.state.errorMessage}
              </p>
            )}
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full py-2.5 px-4 rounded-xl bg-[#C83E1B] hover:bg-[#A63114] text-white font-semibold text-sm transition-colors cursor-pointer"
              >
                Recarregar página
              </button>
              <button
                type="button"
                onClick={this.handleResetAndReload}
                className="w-full py-2.5 px-4 rounded-xl bg-[#F4F2EC] hover:bg-[#E8E5DC] text-[#1E1E1C] font-medium text-sm transition-colors cursor-pointer"
              >
                Limpar dados locais e recarregar
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  if (import.meta.env.PROD) {
    registerSW({ immediate: true });
  } else {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((registration) => {
          registration.unregister().catch(() => {});
        });
      })
      .catch(() => {});

    if ('caches' in window) {
      caches
        .keys()
        .then((keys) => {
          keys.forEach((key) => {
            caches.delete(key).catch(() => {});
          });
        })
        .catch(() => {});
    }
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>
);
