import React, { useEffect, useState } from 'react';
import type { StoreSettings } from '../types';

interface SplashScreenProps {
  settings: StoreSettings;
  visible: boolean;
  onFinish: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({ settings, visible, onFinish }) => {
  const [fading, setFading] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);

  const { splash } = settings;
  const duration = Math.max(500, Math.min(4000, splash.durationMs || 1100));

  useEffect(() => {
    setImgFailed(false);
  }, [splash.imageUrl]);

  useEffect(() => {
    setLogoFailed(false);
  }, [settings.logoImageUrl]);

  useEffect(() => {
    if (!visible) {
      setFading(false);
      return;
    }
    setFading(false);
    const fadeTimer = window.setTimeout(() => setFading(true), duration);
    const doneTimer = window.setTimeout(() => onFinish(), duration + 260);
    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [visible, duration, onFinish]);

  if (!visible) return null;

  const displayName = settings.appName.trim() || settings.name;

  return (
    <div
      role="status"
      aria-live="polite"
      onClick={onFinish}
      style={{
        backgroundColor: splash.backgroundColor,
        color: splash.textColor,
      }}
      className={`fixed inset-0 z-[70] flex flex-col items-center justify-center overflow-hidden p-6 text-center transition-opacity duration-250 cursor-pointer ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {splash.imageUrl && !imgFailed && (
        <>
          <img
            src={splash.imageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-25"
          />
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(180deg, ${splash.backgroundColor}B3 0%, ${splash.backgroundColor}E6 100%)`,
            }}
          />
        </>
      )}

      <div className="relative z-10 flex max-w-sm flex-col items-center">
        {settings.logoImageUrl && !logoFailed ? (
          <img
            src={settings.logoImageUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setLogoFailed(true)}
            className="h-20 w-20 rounded-2xl object-cover border border-white/25 bg-white shadow-lg"
          />
        ) : (
          <div
            className="flex h-16 w-16 items-center justify-center rounded-2xl font-display text-2xl font-bold shadow-lg"
            style={{
              backgroundColor: settings.theme.primary,
              color: 'var(--brand-primary-fg)',
            }}
          >
            {displayName.slice(0, 2).toUpperCase()}
          </div>
        )}

        <h1 className="mt-5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-balance">
          {displayName}
        </h1>

        {splash.headline.trim() && (
          <p className="mt-2 text-sm font-medium opacity-90">{splash.headline}</p>
        )}

        {splash.subtitle.trim() && (
          <p className="mt-1 text-xs opacity-75">{splash.subtitle}</p>
        )}

        <div className="mt-7 h-1 w-44 overflow-hidden rounded-full bg-current/20">
          <div
            className="h-full w-full rounded-full animate-splash-bar"
            style={
              {
                backgroundColor: settings.theme.primary,
                '--splash-duration': `${duration}ms`,
              } as React.CSSProperties
            }
          />
        </div>
      </div>
    </div>
  );
};
