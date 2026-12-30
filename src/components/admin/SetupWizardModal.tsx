import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Play,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { buildSettingsForNiche, getNicheStarterPack } from '../../db/nichePacks';
import { PRESET_GALLERY } from '../../db/seed';
import type { AppDatabase, NichePresetId, StoreSettings, User } from '../../types';
import { compressImageFile, normalizeName } from '../../utils/format';
import { applyBrandTheme, NICHE_PRESETS, normalizeHex, THEME_PRESETS } from '../../utils/theme';

interface SetupWizardModalProps {
  open: boolean;
  db: AppDatabase;
  currentUser: User;
  onClose: () => void;
  onPreviewSplash: (previewSettings: StoreSettings) => void;
  onComplete: (payload: {
    settings: StoreSettings;
    applyNicheCatalog: Exclude<NichePresetId, 'personalizado'> | null;
    adminAccountPatch?: { firstName: string; lastName: string; pin: string };
  }) => void;
}

const STEPS = [
  { id: 1, label: 'Nicho' },
  { id: 2, label: 'Marca & Cores' },
  { id: 3, label: 'Capa & Splash' },
  { id: 4, label: 'Contatos & Regras' },
  { id: 5, label: 'Acesso' },
] as const;

export const SetupWizardModal: React.FC<SetupWizardModalProps> = ({
  open,
  db,
  currentUser,
  onClose,
  onPreviewSplash,
  onComplete,
}) => {
  const [step, setStep] = useState<number>(1);
  const [draft, setDraft] = useState<StoreSettings>(db.settings);
  const [selectedNiche, setSelectedNiche] = useState<Exclude<NichePresetId, 'personalizado'>>(
    db.settings.nichePresetId === 'personalizado' ? 'restaurante' : db.settings.nichePresetId
  );
  const [loadNicheCatalog, setLoadNicheCatalog] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [uploading, setUploading] = useState<string | null>(null);
  const [ownerFirstName, setOwnerFirstName] = useState(currentUser.firstName);
  const [ownerLastName, setOwnerLastName] = useState(currentUser.lastName);
  const [ownerPin, setOwnerPin] = useState(currentUser.pin);
  const [error, setError] = useState('');

  const logoInputRef = useRef<HTMLInputElement>(null);
  const coverInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setStep(1);
      setDraft(db.settings);
      setSelectedNiche(
        db.settings.nichePresetId === 'personalizado' ? 'restaurante' : db.settings.nichePresetId
      );
      setLoadNicheCatalog(false);
      setOwnerFirstName(currentUser.firstName);
      setOwnerLastName(currentUser.lastName);
      setOwnerPin(currentUser.pin);
      setError('');
    }
  }, [open, db.settings, currentUser]);

  // Live preview palette while modal is open; revert on close if cancelled
  useEffect(() => {
    if (!open) return;
    applyBrandTheme(draft.theme);
    return () => {
      applyBrandTheme(db.settings.theme);
    };
  }, [open, draft.theme, db.settings.theme]);

  if (!open) return null;

  const handleSelectNiche = (nicheId: Exclude<NichePresetId, 'personalizado'>) => {
    setSelectedNiche(nicheId);
    setLoadNicheCatalog(nicheId !== db.settings.nichePresetId);
    setDraft((prev) => buildSettingsForNiche(prev, nicheId, { keepBrandName: false }));
  };

  const handleUpload = async (
    file: File | undefined,
    key: string,
    maxWidth: number,
    onDone: (dataUrl: string) => void
  ) => {
    if (!file) return;
    setUploading(key);
    setError('');
    try {
      const dataUrl = await compressImageFile(file, maxWidth, 0.82);
      onDone(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar a imagem.');
    } finally {
      setUploading(null);
    }
  };

  const primaryBanner = draft.banners[0] || {
    id: 'bnr_main',
    title: 'Ofertas em destaque',
    subtitle: 'Confira nossas condições especiais direto no aplicativo.',
    imageUrl: draft.heroImageUrl,
    ctaLabel: 'Explorar',
    categoryId: 'featured',
    active: true,
  };

  const updatePrimaryBanner = (patch: Partial<typeof primaryBanner>) => {
    setDraft((prev) => {
      const list = prev.banners.length > 0 ? [...prev.banners] : [primaryBanner];
      list[0] = { ...list[0], ...patch };
      return { ...prev, banners: list };
    });
  };

  const handleFinish = () => {
    setError('');
    const cleanFirst = ownerFirstName.trim();
    const cleanLast = ownerLastName.trim();
    const cleanPin = ownerPin.replace(/\D/g, '');
    if (!cleanFirst || !cleanLast) {
      setError('Informe o primeiro nome e o segundo nome do administrador.');
      return;
    }
    if (cleanPin.length !== 4) {
      setError('A senha de acesso do administrador deve ter 4 dígitos numéricos.');
      return;
    }
    const collidesWithOther = db.users.some(
      (u) =>
        u.id !== currentUser.id &&
        normalizeName(u.firstName) === normalizeName(cleanFirst) &&
        normalizeName(u.lastName) === normalizeName(cleanLast) &&
        u.pin === cleanPin
    );
    if (collidesWithOther) {
      setError('Outro usuário já utiliza exatamente esses 2 nomes com essa mesma senha. Escolha outra senha de 4 dígitos.');
      return;
    }
    if (
      !draft.businessRules.acceptPix &&
      !draft.businessRules.acceptCard &&
      !draft.businessRules.acceptCash
    ) {
      setError('Mantenha pelo menos uma forma de pagamento ativa.');
      setStep(4);
      return;
    }

    const finalSettings: StoreSettings = {
      ...draft,
      appName: draft.appName.trim() || draft.name.trim() || 'Meu Aplicativo',
      name: draft.name.trim() || draft.appName.trim() || 'Minha Empresa',
      theme: {
        ...draft.theme,
        primary: normalizeHex(draft.theme.primary, '#C83E1B'),
        accent: normalizeHex(draft.theme.accent, '#1E7A46'),
        canvas: normalizeHex(draft.theme.canvas, '#F9F9F7'),
        surface: normalizeHex(draft.theme.surface, '#FFFFFF'),
        ink: normalizeHex(draft.theme.ink, '#171717'),
      },
      splash: {
        ...draft.splash,
        backgroundColor: normalizeHex(draft.splash.backgroundColor, '#171717'),
        textColor: normalizeHex(draft.splash.textColor, '#FFFFFF'),
      },
    };

    const accountChanged =
      cleanFirst !== currentUser.firstName ||
      cleanLast !== currentUser.lastName ||
      cleanPin !== currentUser.pin;

    onComplete({
      settings: finalSettings,
      applyNicheCatalog: loadNicheCatalog ? selectedNiche : null,
      adminAccountPatch: accountChanged
        ? { firstName: cleanFirst, lastName: cleanLast, pin: cleanPin }
        : undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="setup-wizard-title"
    >
      <div
        className="flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-surface shadow-2xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="border-b border-line px-5 sm:px-6 py-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-semibold text-brand">
                <Sparkles className="h-3.5 w-3.5" />
                Assistente de configuração inicial
              </p>
              <h2 id="setup-wizard-title" className="font-display text-lg sm:text-xl font-bold text-ink">
                Deixe o aplicativo com a cara do seu negócio
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar assistente"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Stepper */}
          <div className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {STEPS.map((s) => {
              const active = step === s.id;
              const passed = step > s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-brand text-brand-fg'
                      : passed
                      ? 'bg-brand-tint text-brand'
                      : 'bg-surface-muted text-ink-muted hover:text-ink'
                  }`}
                >
                  <span className="tabular-nums">{s.id}.</span>
                  {s.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* STEP 1: Niche */}
          {step === 1 && (
            <div className="space-y-4">
              <p className="text-sm text-ink-muted">
                Escolha o segmento mais próximo do seu negócio. O aplicativo adapta textos, capa, banners, paleta de cores e nomenclaturas automaticamente.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {NICHE_PRESETS.map((preset) => {
                  const pack = getNicheStarterPack(preset.id);
                  const active = selectedNiche === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectNiche(preset.id)}
                      className={`group overflow-hidden rounded-2xl border text-left transition-all cursor-pointer ${
                        active
                          ? 'border-brand ring-2 ring-brand/20 bg-brand-tint'
                          : 'border-line bg-canvas hover:bg-surface-muted'
                      }`}
                    >
                      <div className="aspect-[16/8] w-full overflow-hidden bg-surface-muted">
                        <img
                          src={pack.coverImageUrl}
                          alt={preset.name}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>
                      <div className="p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-ink">{preset.name}</span>
                          {active && <Check className="h-4 w-4 text-brand shrink-0" />}
                        </div>
                        <p className="mt-1 text-xs text-ink-muted leading-snug">{preset.summary}</p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <label className="flex items-start gap-2.5 rounded-xl border border-line bg-canvas p-3.5 text-xs text-ink cursor-pointer">
                <input
                  type="checkbox"
                  checked={loadNicheCatalog}
                  onChange={(e) => setLoadNicheCatalog(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-brand"
                />
                <span>
                  <strong className="font-semibold">
                    Carregar catálogo, categorias e banners de exemplo para este nicho
                  </strong>
                  <span className="block text-ink-muted mt-0.5">
                    Substitui os itens demonstrativos pelos exemplos prontos do segmento escolhido (você poderá editar ou excluir tudo depois).
                  </span>
                </span>
              </label>
            </div>
          )}

          {/* STEP 2: Brand, Header Logo & Palette */}
          {step === 2 && (
            <div className="space-y-5">
              {/* Live mini header preview */}
              <div className="rounded-xl border border-line bg-canvas p-3">
                <p className="text-[11px] font-medium text-ink-muted mb-2">
                  Pré-visualização do cabeçalho
                </p>
                <div
                  className="flex h-12 items-center justify-between gap-4 rounded-xl border border-line px-4"
                  style={{ backgroundColor: draft.theme.surface, color: draft.theme.ink }}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {draft.showLogoInHeader && draft.logoImageUrl && (
                      <img
                        src={draft.logoImageUrl}
                        alt="Logo"
                        className="h-7 w-7 rounded-lg object-cover border border-line bg-white shrink-0"
                      />
                    )}
                    <span className="font-display text-sm font-bold truncate">
                      {draft.appName.trim() || draft.name.trim() || 'Meu Aplicativo'}
                    </span>
                  </div>
                  <span
                    className="rounded-lg px-3 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: draft.theme.primary,
                      color: 'var(--brand-primary-fg)',
                    }}
                  >
                    {draft.labels.cartLabel}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Nome do aplicativo
                  </label>
                  <input
                    type="text"
                    value={draft.appName}
                    onChange={(e) => setDraft((p) => ({ ...p, appName: e.target.value }))}
                    placeholder="Ex: Studio Beleza, Loja Sol..."
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Nome da empresa / loja
                  </label>
                  <input
                    type="text"
                    value={draft.name}
                    onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                    placeholder="Ex: Studio Beleza & Estética"
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              {/* Header logo */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-xl border border-line bg-canvas p-3.5">
                <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-line bg-surface flex items-center justify-center">
                  {draft.logoImageUrl ? (
                    <img
                      src={draft.logoImageUrl}
                      alt="Logotipo"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-[10px] text-ink-muted">Sem logo</span>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        handleUpload(e.target.files?.[0], 'logo', 420, (url) =>
                          setDraft((p) => ({ ...p, logoImageUrl: url }))
                        );
                        if (logoInputRef.current) logoInputRef.current.value = '';
                      }}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploading === 'logo' ? 'Enviando...' : 'Trocar logotipo'}
                    </button>
                    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-ink cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.showLogoInHeader}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, showLogoInHeader: e.target.checked }))
                        }
                        className="h-4 w-4 accent-brand"
                      />
                      Mostrar no cabeçalho
                    </label>
                  </div>
                  <input
                    type="text"
                    value={draft.logoImageUrl.startsWith('data:') ? '' : draft.logoImageUrl}
                    onChange={(e) => setDraft((p) => ({ ...p, logoImageUrl: e.target.value }))}
                    placeholder="Ou cole o link da imagem do seu logotipo..."
                    className="h-8 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>

              {/* Color palette */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-ink">Paleta de cores</label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-ink-muted">
                    Cor livre:
                    <input
                      type="color"
                      value={normalizeHex(draft.theme.primary, '#C83E1B')}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          theme: {
                            ...p.theme,
                            presetId: 'custom',
                            primary: e.target.value.toUpperCase(),
                          },
                        }))
                      }
                      className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {THEME_PRESETS.map((preset) => {
                    const selected =
                      draft.theme.primary.toUpperCase() === preset.theme.primary.toUpperCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setDraft((p) => ({ ...p, theme: { ...preset.theme } }))}
                        className={`flex items-center gap-2.5 rounded-xl border p-2.5 text-left cursor-pointer ${
                          selected
                            ? 'border-brand bg-brand-tint'
                            : 'border-line bg-canvas hover:bg-surface-muted'
                        }`}
                      >
                        <span
                          className="h-5 w-5 rounded-full shrink-0 border border-white shadow-xs"
                          style={{ backgroundColor: preset.theme.primary }}
                        />
                        <span className="text-xs font-semibold text-ink truncate">
                          {preset.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Cover, Banner & Splash */}
          {step === 3 && (
            <div className="space-y-5">
              {/* Cover */}
              <div className="space-y-2.5">
                <label className="block text-xs font-semibold text-ink">Imagem de capa</label>
                <div className="aspect-[16/6] overflow-hidden rounded-xl border border-line bg-[#171717]">
                  {draft.heroImageUrl && (
                    <img
                      src={draft.heroImageUrl}
                      alt="Capa"
                      className="h-full w-full object-cover"
                    />
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      handleUpload(e.target.files?.[0], 'cover', 1400, (url) =>
                        setDraft((p) => ({
                          ...p,
                          heroImageUrl: url,
                          splash: { ...p.splash, imageUrl: url },
                        }))
                      );
                      if (coverInputRef.current) coverInputRef.current.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploading === 'cover' ? 'Enviando...' : 'Enviar capa'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowGallery((s) => !s)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5" />
                    Galeria pronta
                  </button>
                </div>
                {showGallery && (
                  <div className="grid grid-cols-4 gap-2 rounded-xl border border-line bg-canvas p-2">
                    {PRESET_GALLERY.slice(0, 8).map((item) => (
                      <button
                        key={item.url}
                        type="button"
                        onClick={() => {
                          setDraft((p) => ({
                            ...p,
                            heroImageUrl: item.url,
                            splash: { ...p.splash, imageUrl: item.url },
                          }));
                          setShowGallery(false);
                        }}
                        className="overflow-hidden rounded-lg border-2 border-transparent hover:border-brand cursor-pointer"
                      >
                        <img
                          src={item.url}
                          alt={item.label}
                          className="aspect-[16/10] w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Main Banner */}
              <div className="space-y-2.5 rounded-xl border border-line bg-canvas p-4">
                <p className="text-xs font-semibold text-ink">Banner promocional principal</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={primaryBanner.title}
                    onChange={(e) => updatePrimaryBanner({ title: e.target.value })}
                    placeholder="Título do banner"
                    className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
                  />
                  <input
                    type="text"
                    value={primaryBanner.ctaLabel}
                    onChange={(e) => updatePrimaryBanner({ ctaLabel: e.target.value })}
                    placeholder="Texto do botão (ex: Ver ofertas)"
                    className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
                  />
                  <input
                    type="text"
                    value={primaryBanner.subtitle}
                    onChange={(e) => updatePrimaryBanner({ subtitle: e.target.value })}
                    placeholder="Subtítulo curto"
                    className="sm:col-span-2 h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    ref={bannerInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      handleUpload(e.target.files?.[0], 'banner', 1000, (url) =>
                        updatePrimaryBanner({ imageUrl: url })
                      );
                      if (bannerInputRef.current) bannerInputRef.current.value = '';
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => bannerInputRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    {uploading === 'banner' ? 'Enviando...' : 'Trocar imagem do banner'}
                  </button>
                </div>
              </div>

              {/* Splash Screen */}
              <div className="space-y-3 rounded-xl border border-line bg-canvas p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.splash.enabled}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          splash: { ...p.splash, enabled: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-brand"
                    />
                    Tela de carregamento (Splash Screen) ativa
                  </label>
                  <button
                    type="button"
                    onClick={() => onPreviewSplash(draft)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 text-brand" />
                    Pré-visualizar
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={draft.splash.headline}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        splash: { ...p.splash, headline: e.target.value },
                      }))
                    }
                    placeholder="Frase principal (ex: Bem-vindo!)"
                    className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
                  />
                  <input
                    type="text"
                    value={draft.splash.subtitle}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        splash: { ...p.splash, subtitle: e.target.value },
                      }))
                    }
                    placeholder="Subtítulo de carregamento"
                    className="h-9 rounded-lg border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Welcome, Contacts & Business Rules */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Mensagem de boas-vindas (capa)
                  </label>
                  <input
                    type="text"
                    value={draft.welcomeTitle}
                    onChange={(e) => setDraft((p) => ({ ...p, welcomeTitle: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">WhatsApp</label>
                  <input
                    type="tel"
                    value={draft.whatsapp}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        whatsapp: e.target.value,
                        phone: p.phone || e.target.value,
                      }))
                    }
                    placeholder="(11) 99999-9999"
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">Instagram</label>
                  <input
                    type="text"
                    value={draft.instagram}
                    onChange={(e) => setDraft((p) => ({ ...p, instagram: e.target.value }))}
                    placeholder="@suaempresa"
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">E-mail</label>
                  <input
                    type="email"
                    value={draft.email}
                    onChange={(e) => setDraft((p) => ({ ...p, email: e.target.value }))}
                    placeholder="contato@suaempresa.com.br"
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-muted mb-1">
                    Chave Pix (opcional)
                  </label>
                  <input
                    type="text"
                    value={draft.pixKey}
                    onChange={(e) => setDraft((p) => ({ ...p, pixKey: e.target.value }))}
                    placeholder="CPF, CNPJ, e-mail ou telefone"
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-ink-muted mb-1">Endereço</label>
                  <input
                    type="text"
                    value={draft.address}
                    onChange={(e) => setDraft((p) => ({ ...p, address: e.target.value }))}
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-line bg-canvas p-4 space-y-3">
                <p className="text-xs font-semibold text-ink">Regras de negócio</p>
                <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.businessRules.acceptPix}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          businessRules: { ...p.businessRules, acceptPix: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-brand"
                    />
                    Aceitar Pix
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.businessRules.acceptCard}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          businessRules: { ...p.businessRules, acceptCard: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-brand"
                    />
                    Aceitar Cartão
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.businessRules.acceptCash}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          businessRules: { ...p.businessRules, acceptCash: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-brand"
                    />
                    Aceitar Dinheiro
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={!draft.businessRules.requireLoginToOrder}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          businessRules: {
                            ...p.businessRules,
                            requireLoginToOrder: !e.target.checked,
                          },
                        }))
                      }
                      className="h-4 w-4 accent-brand"
                    />
                    Permitir pedido sem login (visitante)
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Admin Owner Access */}
          {step === 5 && (
            <div className="space-y-4">
              <div className="rounded-xl border border-line bg-canvas p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-brand" />
                  <p className="text-xs font-bold text-ink">
                    Dados de acesso do administrador (você)
                  </p>
                </div>
                <p className="text-xs text-ink-muted">
                  Substitua agora o login padrão de demonstração pelo seu próprio nome e senha de 4 dígitos para proteger o painel.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      Primeiro nome
                    </label>
                    <input
                      type="text"
                      value={ownerFirstName}
                      onChange={(e) => setOwnerFirstName(e.target.value)}
                      className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      Segundo nome
                    </label>
                    <input
                      type="text"
                      value={ownerLastName}
                      onChange={(e) => setOwnerLastName(e.target.value)}
                      className="h-10 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-ink-muted mb-1">
                      Senha (4 dígitos)
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={ownerPin}
                      onChange={(e) => setOwnerPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                      className="h-10 w-full rounded-xl border border-line bg-surface px-3 font-mono text-sm text-ink focus:border-brand focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-line bg-surface p-4 text-xs text-ink-muted space-y-1.5">
                <p className="font-bold text-ink">Resumo do seu aplicativo</p>
                <p>
                  <strong className="text-ink">Nome:</strong> {draft.appName || draft.name}
                </p>
                <p>
                  <strong className="text-ink">Segmento:</strong>{' '}
                  {NICHE_PRESETS.find((n) => n.id === selectedNiche)?.name}
                  {loadNicheCatalog ? ' (com catálogo e banners do segmento)' : ' (mantendo catálogo atual)'}
                </p>
                <p>
                  <strong className="text-ink">Cor principal:</strong>{' '}
                  <span className="font-mono">{draft.theme.primary}</span> ·{' '}
                  <strong className="text-ink">Splash Screen:</strong>{' '}
                  {draft.splash.enabled ? 'Ativa' : 'Desativada'}
                </p>
              </div>
            </div>
          )}

          {error && <p className="text-xs font-semibold text-[#991B1B]">{error}</p>}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-line bg-canvas px-5 sm:px-6 py-4">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((s) => s - 1) : onClose())}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            {step > 1 ? 'Voltar' : 'Cancelar'}
          </button>

          {step < STEPS.length ? (
            <button
              type="button"
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-5 text-xs font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer"
            >
              Continuar
              <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-5 text-xs font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer"
            >
              <Check className="h-4 w-4" />
              Aplicar tudo agora
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
