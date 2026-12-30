import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, ShieldCheck, UserRound, X } from 'lucide-react';
import type { User, UserRole } from '../types';
import { generateId, normalizeName } from '../utils/format';

interface AuthModalProps {
  open: boolean;
  users: User[];
  initialMode?: 'login' | 'register';
  contextMessage?: string;
  onClose: () => void;
  onLogin: (user: User) => void;
  onRegister: (user: User) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  users,
  initialMode = 'login',
  contextMessage,
  onClose,
  onLogin,
  onRegister,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [digits, setDigits] = useState<string[]>(['', '', '', '']);
  const [role, setRole] = useState<UserRole>('customer');
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState('');
  const pinRefs = [
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
    useRef<HTMLInputElement>(null),
  ];

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError('');
    }
  }, [open, initialMode]);

  if (!open) return null;

  const pin = digits.join('');

  const handleDigitChange = (index: number, raw: string) => {
    setError('');
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }
    if (cleaned.length > 1) {
      const next = [...digits];
      for (let i = 0; i < 4; i++) {
        if (index + i < 4 && cleaned[i]) {
          next[index + i] = cleaned[i];
        }
      }
      setDigits(next);
      const focusIdx = Math.min(3, index + cleaned.length);
      pinRefs[focusIdx].current?.focus();
      return;
    }
    const next = [...digits];
    next[index] = cleaned;
    setDigits(next);
    if (index < 3) {
      pinRefs[index + 1].current?.focus();
    }
  };

  const handleDigitKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      pinRefs[index - 1].current?.focus();
    }
  };

  const fillDemo = (f: string, l: string, p: string) => {
    setMode('login');
    setFirstName(f);
    setLastName(l);
    setDigits(p.split(''));
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();

    if (!cleanFirst || !cleanLast) {
      setError('Informe seu primeiro e último nome.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('Digite uma senha numérica com exatamente 4 dígitos.');
      return;
    }

    const normFirst = normalizeName(cleanFirst);
    const normLast = normalizeName(cleanLast);

    if (mode === 'login') {
      const matchingNameUsers = users.filter(
        (u) => normalizeName(u.firstName) === normFirst && normalizeName(u.lastName) === normLast
      );
      if (matchingNameUsers.length === 0) {
        setError('Conta não encontrada. Toque em "Criar conta" para cadastrar agora.');
        return;
      }
      const exactMatch = matchingNameUsers.find((u) => u.pin === pin);
      if (!exactMatch) {
        setError('Senha de 4 dígitos incorreta. Tente novamente.');
        setDigits(['', '', '', '']);
        pinRefs[0].current?.focus();
        return;
      }
      onLogin(exactMatch);
      setFirstName('');
      setLastName('');
      setDigits(['', '', '', '']);
      onClose();
      return;
    }

    const exactDuplicate = users.some(
      (u) =>
        normalizeName(u.firstName) === normFirst &&
        normalizeName(u.lastName) === normLast &&
        u.pin === pin
    );
    if (exactDuplicate) {
      setError('Essa combinação de nomes e senha já existe. Use "Entrar" ou escolha outra senha de 4 dígitos.');
      return;
    }

    const newUser: User = {
      id: generateId('usr'),
      firstName: cleanFirst,
      lastName: cleanLast,
      pin,
      role,
      createdAt: new Date().toISOString(),
    };
    onRegister(newUser);
    setFirstName('');
    setLastName('');
    setDigits(['', '', '', '']);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-surface p-6 pb-8 sm:pb-6 shadow-xl animate-slide-up max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="auth-modal-title" className="font-display text-xl font-bold text-ink">
              {mode === 'login' ? 'Entrar na conta' : 'Criar conta rápida'}
            </h2>
            <p className="mt-1 text-sm text-ink-muted">
              {contextMessage || 'Apenas primeiro nome, último nome e senha de 4 dígitos.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode switch */}
        <div className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`h-10 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`h-10 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-surface text-ink shadow-xs'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="auth-first-name" className="block text-xs font-medium text-ink-muted mb-1.5">
                Primeiro nome
              </label>
              <input
                id="auth-first-name"
                type="text"
                autoComplete="given-name"
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                  setError('');
                }}
                placeholder="Ex: João"
                className="w-full h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-brand focus:bg-surface focus:outline-none transition-colors"
              />
            </div>
            <div>
              <label htmlFor="auth-last-name" className="block text-xs font-medium text-ink-muted mb-1.5">
                Último nome
              </label>
              <input
                id="auth-last-name"
                type="text"
                autoComplete="family-name"
                value={lastName}
                onChange={(e) => {
                  setLastName(e.target.value);
                  setError('');
                }}
                placeholder="Ex: Santos"
                className="w-full h-11 rounded-xl border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-brand focus:bg-surface focus:outline-none transition-colors"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="pin-0" className="text-xs font-medium text-ink-muted">
                Senha de 4 dígitos
              </label>
              <button
                type="button"
                onClick={() => setShowPin((s) => !s)}
                className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
              >
                {showPin ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                {showPin ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {digits.map((digit, i) => (
                <input
                  key={i}
                  id={`pin-${i}`}
                  ref={pinRefs[i]}
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={4}
                  value={digit}
                  onChange={(e) => handleDigitChange(i, e.target.value)}
                  onKeyDown={(e) => handleDigitKeyDown(i, e)}
                  aria-label={`Dígito ${i + 1} da senha`}
                  className="h-13 w-full rounded-xl border border-line bg-canvas text-center font-mono text-xl font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none transition-colors"
                />
              ))}
            </div>
          </div>

          {mode === 'register' && (
            <div>
              <span className="block text-xs font-medium text-ink-muted mb-1.5">Tipo de acesso</span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRole('customer')}
                  className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                    role === 'customer'
                      ? 'border-brand bg-brand-tint text-brand-active'
                      : 'border-line bg-surface text-ink-muted hover:bg-canvas'
                  }`}
                >
                  <UserRound className="h-4 w-4" />
                  Cliente
                </button>
                <button
                  type="button"
                  onClick={() => setRole('admin')}
                  className={`flex items-center justify-center gap-2 h-11 rounded-xl border text-sm font-medium transition-all cursor-pointer ${
                    role === 'admin'
                      ? 'border-brand bg-brand-tint text-brand-active'
                      : 'border-line bg-surface text-ink-muted hover:bg-canvas'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                  Administrador
                </button>
              </div>
              {role === 'admin' && (
                <p className="mt-1.5 text-xs text-ink-muted">
                  Contas de administrador acessam o painel completo para personalizar a marca e gerenciar o negócio.
                </p>
              )}
            </div>
          )}

          {error && (
            <p className="rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]" role="alert">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-brand text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] active:bg-brand-active transition-all cursor-pointer"
          >
            {mode === 'login' ? 'Entrar' : 'Cadastrar e entrar'}
          </button>
        </form>

        {/* Quick-fill access — only shown while default demo accounts still exist */}
        {(() => {
          const demoAdmin = users.find(
            (u) =>
              normalizeName(u.firstName) === 'admin' &&
              normalizeName(u.lastName) === 'probo' &&
              u.pin === '1234' &&
              u.role === 'admin'
          );
          const demoClient = users.find(
            (u) =>
              normalizeName(u.firstName) === 'maria' &&
              normalizeName(u.lastName) === 'silva' &&
              u.pin === '4321'
          );
          if (!demoAdmin && !demoClient) return null;
          return (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs text-ink-muted mb-2.5">
                Acesso rápido inicial (você pode alterar no painel):
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {demoAdmin && (
                  <button
                    type="button"
                    onClick={() => fillDemo(demoAdmin.firstName, demoAdmin.lastName, demoAdmin.pin)}
                    className="flex flex-col items-start rounded-xl border border-line bg-canvas px-3 py-2 text-left hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-ink">
                      {demoAdmin.firstName} {demoAdmin.lastName}
                    </span>
                    <span className="text-[11px] text-ink-muted font-mono">
                      Admin · PIN {demoAdmin.pin}
                    </span>
                  </button>
                )}
                {demoClient && (
                  <button
                    type="button"
                    onClick={() => fillDemo(demoClient.firstName, demoClient.lastName, demoClient.pin)}
                    className="flex flex-col items-start rounded-xl border border-line bg-canvas px-3 py-2 text-left hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <span className="text-xs font-semibold text-ink">
                      {demoClient.firstName} {demoClient.lastName}
                    </span>
                    <span className="text-[11px] text-ink-muted font-mono">
                      Cliente · PIN {demoClient.pin}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
};
