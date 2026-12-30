import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Palette,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { getNicheStarterPack } from '../../db/nichePacks';
import { PRESET_GALLERY } from '../../db/seed';
import type { AppDatabase, BrandTheme, NichePresetId, PromoBanner, StoreSettings } from '../../types';
import { compressImageFile, generateId } from '../../utils/format';
import { applyBrandTheme, NICHE_PRESETS, normalizeHex, THEME_PRESETS } from '../../utils/theme';

interface AdminBrandingTabProps {
  db: AppDatabase;
  onSaveSettings: (settings: StoreSettings) => void;
  onPreviewSplash: (previewSettings: StoreSettings) => void;
  onOpenWizard: () => void;
  onApplyNichePack: (nicheId: Exclude<NichePresetId, 'personalizado'>) => void;
}

export const AdminBrandingTab: React.FC<AdminBrandingTabProps> = ({
  db,
  onSaveSettings,
  onPreviewSplash,
  onOpenWizard,
  onApplyNichePack,
}) => {
  const [form, setForm] = useState<StoreSettings>(db.settings);
  const [isDirty, setIsDirty] = useState(false);
  const [showHeroGallery, setShowHeroGallery] = useState(false);
  const [showSplashGallery, setShowSplashGallery] = useState(false);
  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [logoFailed, setLogoFailed] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);
  const [splashImgFailed, setSplashImgFailed] = useState(false);
  const [error, setError] = useState('');

  // Banner editor state
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const [bannerTitle, setBannerTitle] = useState('');
  const [bannerSubtitle, setBannerSubtitle] = useState('');
  const [bannerImageUrl, setBannerImageUrl] = useState('');
  const [bannerCta, setBannerCta] = useState('Ver ofertas');
  const [bannerCategoryId, setBannerCategoryId] = useState('all');

  const logoInputRef = useRef<HTMLInputElement>(null);
  const heroInputRef = useRef<HTMLInputElement>(null);
  const splashInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isDirty) {
      setForm(db.settings);
    }
  }, [db.settings, isDirty]);

  useEffect(() => {
    setLogoFailed(false);
  }, [form.logoImageUrl]);

  useEffect(() => {
    setHeroFailed(false);
  }, [form.heroImageUrl]);

  useEffect(() => {
    setSplashImgFailed(false);
  }, [form.splash.imageUrl]);

  // Live theme preview while editing; revert to saved theme on unmount if unsaved
  useEffect(() => {
    applyBrandTheme(form.theme);
    return () => {
      applyBrandTheme(db.settings.theme);
    };
  }, [form.theme, db.settings.theme]);

  const patchForm = (patch: Partial<StoreSettings>) => {
    setIsDirty(true);
    setError('');
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const patchTheme = (patch: Partial<BrandTheme>) => {
    setIsDirty(true);
    setForm((prev) => ({
      ...prev,
      theme: { ...prev.theme, ...patch },
    }));
  };

  const patchSplash = (patch: Partial<StoreSettings['splash']>) => {
    setIsDirty(true);
    setForm((prev) => ({
      ...prev,
      splash: { ...prev.splash, ...patch },
    }));
  };

  const applyNichePreset = (presetId: (typeof NICHE_PRESETS)[number]['id']) => {
    const preset = NICHE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const recTheme = THEME_PRESETS.find((t) => t.id === preset.recommendedThemeId)?.theme || form.theme;
    setIsDirty(true);
    setForm((prev) => ({
      ...prev,
      nichePresetId: preset.id,
      aboutTitle: preset.aboutTitle,
      welcomeTitle: preset.welcomeTitle,
      tagline: preset.tagline,
      orderConfirmationMessage: preset.orderConfirmationMessage,
      acceptDineIn: preset.channels.acceptDineIn,
      acceptPickup: preset.channels.acceptPickup,
      acceptDelivery: preset.channels.acceptDelivery,
      labels: { ...preset.labels },
      businessRules: {
        ...prev.businessRules,
        ...preset.rulesPatch,
      },
      theme: { ...recTheme },
    }));
  };

  const handleImageUpload = async (
    file: File | undefined,
    fieldKey: string,
    maxWidth: number,
    onDone: (dataUrl: string) => void
  ) => {
    if (!file) return;
    setUploadingField(fieldKey);
    setError('');
    try {
      const dataUrl = await compressImageFile(file, maxWidth, 0.82);
      onDone(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar a imagem.');
    } finally {
      setUploadingField(null);
    }
  };

  const resetBannerForm = () => {
    setEditingBannerId(null);
    setBannerTitle('');
    setBannerSubtitle('');
    setBannerImageUrl('');
    setBannerCta('Ver ofertas');
    setBannerCategoryId('all');
  };

  const startEditBanner = (b: PromoBanner) => {
    setEditingBannerId(b.id);
    setBannerTitle(b.title);
    setBannerSubtitle(b.subtitle);
    setBannerImageUrl(b.imageUrl);
    setBannerCta(b.ctaLabel);
    setBannerCategoryId(b.categoryId || 'all');
  };

  const handleSaveBanner = () => {
    if (!bannerTitle.trim() && !bannerImageUrl.trim()) {
      setError('Informe pelo menos um título ou uma imagem para o banner.');
      return;
    }
    setError('');
    setIsDirty(true);
    setForm((prev) => {
      const existing = prev.banners || [];
      if (editingBannerId) {
        return {
          ...prev,
          banners: existing.map((b) =>
            b.id === editingBannerId
              ? {
                  ...b,
                  title: bannerTitle.trim(),
                  subtitle: bannerSubtitle.trim(),
                  imageUrl: bannerImageUrl.trim(),
                  ctaLabel: bannerCta.trim() || 'Ver mais',
                  categoryId: bannerCategoryId,
                }
              : b
          ),
        };
      }
      const nextBanner: PromoBanner = {
        id: generateId('bnr'),
        title: bannerTitle.trim(),
        subtitle: bannerSubtitle.trim(),
        imageUrl: bannerImageUrl.trim(),
        ctaLabel: bannerCta.trim() || 'Ver mais',
        categoryId: bannerCategoryId,
        active: true,
      };
      return { ...prev, banners: [...existing, nextBanner] };
    });
    resetBannerForm();
  };

  const toggleBannerActive = (id: string) => {
    setIsDirty(true);
    setForm((prev) => ({
      ...prev,
      banners: (prev.banners || []).map((b) => (b.id === id ? { ...b, active: !b.active } : b)),
    }));
  };

  const deleteBanner = (id: string) => {
    setIsDirty(true);
    setForm((prev) => ({
      ...prev,
      banners: (prev.banners || []).filter((b) => b.id !== id),
    }));
    if (editingBannerId === id) resetBannerForm();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const nextSettings: StoreSettings = {
      ...form,
      appName: form.appName.trim() || form.name.trim() || 'Meu Aplicativo',
      name: form.name.trim() || form.appName.trim() || 'Minha Empresa',
      logoImageUrl: form.logoImageUrl.trim(),
      heroImageUrl: form.heroImageUrl.trim(),
      aboutTitle: form.aboutTitle.trim() || 'Sobre a empresa',
      theme: {
        ...form.theme,
        primary: normalizeHex(form.theme.primary, '#C83E1B'),
        accent: normalizeHex(form.theme.accent, '#1E7A46'),
        canvas: normalizeHex(form.theme.canvas, '#F9F9F7'),
        surface: normalizeHex(form.theme.surface, '#FFFFFF'),
        ink: normalizeHex(form.theme.ink, '#171717'),
      },
      splash: {
        ...form.splash,
        imageUrl: form.splash.imageUrl.trim(),
        backgroundColor: normalizeHex(form.splash.backgroundColor, '#171717'),
        textColor: normalizeHex(form.splash.textColor, '#FFFFFF'),
        durationMs: Math.max(500, Math.min(4000, form.splash.durationMs || 1100)),
      },
    };
    onSaveSettings(nextSettings);
    setIsDirty(false);
  };

  const handleDiscard = () => {
    setForm(db.settings);
    applyBrandTheme(db.settings.theme);
    setIsDirty(false);
    setError('');
    resetBannerForm();
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Personalizar aplicativo e marca
          </h2>
          <p className="text-xs text-ink-muted">
            Configure logotipo no cabeçalho, nome do app, paleta de cores, capa, banners, mensagens de boas-vindas e tela de carregamento.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isDirty && (
            <p className="text-xs font-semibold text-[#B45309]">Alterações não salvas</p>
          )}
          <button
            type="button"
            onClick={onOpenWizard}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-3.5 text-xs font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Assistente guiado (5 passos)
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Niche quick-start presets */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-bold text-ink">Modelo rápido por nicho de negócio</h3>
          </div>
          <p className="text-xs text-ink-muted">
            Escolha seu segmento para adaptar textos, paleta e nomenclaturas, ou carregue o modelo completo com capa, banners e itens de exemplo prontos.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {NICHE_PRESETS.map((preset) => {
              const pack = getNicheStarterPack(preset.id);
              const active = form.nichePresetId === preset.id;
              return (
                <div
                  key={preset.id}
                  className={`overflow-hidden rounded-xl border transition-all ${
                    active
                      ? 'border-brand bg-brand-tint'
                      : 'border-line bg-canvas'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => applyNichePreset(preset.id)}
                    className="flex w-full items-start gap-3 p-3.5 text-left hover:bg-surface-muted/60 cursor-pointer"
                  >
                    <img
                      src={pack.coverImageUrl}
                      alt={preset.name}
                      className="h-14 w-20 shrink-0 rounded-lg object-cover border border-line"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-ink truncate">{preset.name}</span>
                        {active && <Check className="h-4 w-4 text-brand shrink-0" />}
                      </div>
                      <p className="mt-1 text-xs text-ink-muted leading-snug">{preset.summary}</p>
                    </div>
                  </button>
                  <div className="flex items-center justify-between border-t border-line/70 px-3.5 py-2 bg-surface/60">
                    <span className="text-[11px] text-ink-muted">Trocar textos ou carregar tudo:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setIsDirty(false);
                        onApplyNichePack(preset.id);
                      }}
                      className="text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                    >
                      Carregar modelo completo
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. App Name, Store Name & Header Logo */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <h3 className="text-sm font-bold text-ink">
            Nome do aplicativo, empresa e logotipo no cabeçalho
          </h3>

          {/* Live mini header preview */}
          <div className="rounded-xl border border-line bg-canvas p-3">
            <p className="text-[11px] font-medium text-ink-muted mb-2">
              Pré-visualização do cabeçalho
            </p>
            <div
              className="flex h-12 items-center justify-between gap-4 rounded-xl border border-line px-4"
              style={{ backgroundColor: form.theme.surface, color: form.theme.ink }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {form.showLogoInHeader && form.logoImageUrl && !logoFailed && (
                  <img
                    src={form.logoImageUrl}
                    alt="Prévia logo"
                    className="h-7 w-7 rounded-lg object-cover border border-line shrink-0 bg-white"
                  />
                )}
                <span className="font-display text-sm font-bold truncate">
                  {form.appName.trim() || form.name.trim() || 'Meu Aplicativo'}
                </span>
              </div>
              <span
                className="rounded-lg px-3 py-1.5 text-[11px] font-semibold whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: form.theme.primary,
                  color: 'var(--brand-primary-fg)',
                }}
              >
                {form.labels.cartLabel}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Nome do aplicativo (cabeçalho e aba do navegador)
              </label>
              <input
                type="text"
                value={form.appName}
                onChange={(e) => patchForm({ appName: e.target.value })}
                placeholder="Ex: Clínica Vida, Boutique Sol..."
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Nome da empresa / loja (capa, recibos e WhatsApp)
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => patchForm({ name: e.target.value })}
                placeholder="Ex: Clínica Vida Saúde Integrada"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          {/* Header Logo upload */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 pt-2 border-t border-surface-muted">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-line bg-canvas">
              {form.logoImageUrl && !logoFailed ? (
                <img
                  src={form.logoImageUrl}
                  alt="Logotipo"
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-[11px] font-medium text-ink-muted text-center px-1">
                  {logoFailed ? 'Link inválido' : 'Sem logo'}
                </span>
              )}
            </div>
            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={logoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    handleImageUpload(e.target.files?.[0], 'logo', 420, (url) =>
                      patchForm({ logoImageUrl: url })
                    );
                    if (logoInputRef.current) logoInputRef.current.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => logoInputRef.current?.click()}
                  disabled={uploadingField === 'logo'}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingField === 'logo' ? 'Processando...' : 'Enviar logotipo'}
                </button>
                {form.logoImageUrl && (
                  <button
                    type="button"
                    onClick={() => patchForm({ logoImageUrl: '' })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover logo
                  </button>
                )}
                <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer ml-1">
                  <input
                    type="checkbox"
                    checked={form.showLogoInHeader}
                    onChange={(e) => patchForm({ showLogoInHeader: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  Mostrar no cabeçalho
                </label>
              </div>
              <input
                type="text"
                value={form.logoImageUrl.startsWith('data:') ? '' : form.logoImageUrl}
                onChange={(e) => patchForm({ logoImageUrl: e.target.value })}
                placeholder={
                  form.logoImageUrl.startsWith('data:')
                    ? 'Logo carregado do dispositivo (clique em Remover para trocar por link)'
                    : 'Ou cole o link (URL) da imagem do logotipo...'
                }
                className="h-9 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 3. Color Palette */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-bold text-ink">Paleta de cores da marca</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {THEME_PRESETS.map((preset) => {
              const selected =
                form.theme.primary.toUpperCase() === preset.theme.primary.toUpperCase() &&
                form.theme.canvas.toUpperCase() === preset.theme.canvas.toUpperCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => patchTheme({ ...preset.theme })}
                  className={`flex items-start gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-brand bg-brand-tint'
                      : 'border-line bg-canvas hover:bg-surface-muted'
                  }`}
                >
                  <div className="flex shrink-0 -space-x-1.5 pt-0.5">
                    <span
                      className="h-6 w-6 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: preset.theme.primary }}
                    />
                    <span
                      className="h-6 w-6 rounded-full border border-white shadow-xs"
                      style={{ backgroundColor: preset.theme.accent }}
                    />
                    <span
                      className="h-6 w-6 rounded-full border border-line shadow-xs"
                      style={{ backgroundColor: preset.theme.canvas }}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-ink">{preset.name}</p>
                    <p className="mt-0.5 text-[11px] text-ink-muted leading-snug">
                      {preset.description}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-surface-muted">
            {(
              [
                ['primary', 'Cor principal'],
                ['accent', 'Cor secundária'],
                ['canvas', 'Fundo da página'],
                ['surface', 'Fundo dos cards'],
                ['ink', 'Cor dos textos'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="space-y-1">
                <label className="block text-[11px] font-medium text-ink-muted">{label}</label>
                <div className="flex items-center gap-1.5 rounded-xl border border-line bg-canvas px-2 h-10">
                  <input
                    type="color"
                    value={normalizeHex(form.theme[key], '#C83E1B')}
                    onChange={(e) =>
                      patchTheme({
                        presetId: 'custom',
                        [key]: e.target.value.toUpperCase(),
                      })
                    }
                    aria-label={label}
                    className="h-6 w-7 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <input
                    type="text"
                    value={form.theme[key]}
                    onChange={(e) =>
                      patchTheme({
                        presetId: 'custom',
                        [key]: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full min-w-0 bg-transparent font-mono text-xs text-ink focus:outline-none"
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 4. Welcome Messages & Brand Copy */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-bold text-ink">Mensagens de boas-vindas e textos</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Saudação / Título de boas-vindas (exibido acima do nome na capa)
              </label>
              <input
                type="text"
                value={form.welcomeTitle}
                onChange={(e) => patchForm({ welcomeTitle: e.target.value })}
                placeholder="Ex: Bem-vindo à nossa loja digital!"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Mensagem de destaque (subtítulo da capa)
              </label>
              <input
                type="text"
                value={form.tagline}
                onChange={(e) => patchForm({ tagline: e.target.value })}
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Faixa de aviso no topo (deixe vazio para ocultar)
              </label>
              <input
                type="text"
                value={form.announcement}
                onChange={(e) => patchForm({ announcement: e.target.value })}
                placeholder="Ex: Frete grátis acima de R$ 80 · Use o cupom BEMVINDO10"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Título da seção institucional
              </label>
              <input
                type="text"
                value={form.aboutTitle}
                onChange={(e) => patchForm({ aboutTitle: e.target.value })}
                placeholder="Ex: Sobre a empresa, Sobre a clínica..."
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Mensagem pós-pedido (confirmação)
              </label>
              <input
                type="text"
                value={form.orderConfirmationMessage}
                onChange={(e) => patchForm({ orderConfirmationMessage: e.target.value })}
                placeholder="Ex: Recebemos seu pedido e já estamos cuidando de tudo."
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Descrição da empresa / negócio
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => patchForm({ description: e.target.value })}
                className="w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none resize-none"
              />
            </div>
          </div>
        </section>

        {/* 5. Cover Image */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-bold text-ink">Imagem de capa principal</h3>
          <div className="overflow-hidden rounded-xl border border-line bg-[#171717] aspect-[16/6]">
            {form.heroImageUrl && !heroFailed ? (
              <img
                src={form.heroImageUrl}
                alt="Capa principal"
                referrerPolicy="no-referrer"
                onError={() => setHeroFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div
                className="flex h-full items-center justify-center text-xs text-white/85 px-4 text-center"
                style={{
                  background: `linear-gradient(135deg, ${form.theme.primary} 0%, #171717 100%)`,
                }}
              >
                {heroFailed
                  ? 'Não foi possível carregar este link (usando degradê com sua cor principal)'
                  : 'Sem foto de capa (usando degradê com sua cor principal)'}
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              ref={heroInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => {
                handleImageUpload(e.target.files?.[0], 'hero', 1400, (url) =>
                  patchForm({ heroImageUrl: url })
                );
                if (heroInputRef.current) heroInputRef.current.value = '';
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => heroInputRef.current?.click()}
              disabled={uploadingField === 'hero'}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              {uploadingField === 'hero' ? 'Processando...' : 'Enviar foto de capa'}
            </button>
            <button
              type="button"
              onClick={() => setShowHeroGallery((s) => !s)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              Escolher da galeria
            </button>
            {form.heroImageUrl && (
              <button
                type="button"
                onClick={() => patchForm({ heroImageUrl: '' })}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remover capa
              </button>
            )}
          </div>
          <input
            type="text"
            value={form.heroImageUrl.startsWith('data:') ? '' : form.heroImageUrl}
            onChange={(e) => patchForm({ heroImageUrl: e.target.value })}
            placeholder={
              form.heroImageUrl.startsWith('data:')
                ? 'Imagem enviada do aparelho (clique em Remover para colar link)'
                : 'Ou cole o link (URL) da imagem de capa...'
            }
            className="h-9 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
          />
          {showHeroGallery && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-xl border border-line bg-canvas p-2">
              {PRESET_GALLERY.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => {
                    patchForm({ heroImageUrl: item.url });
                    setShowHeroGallery(false);
                  }}
                  className="overflow-hidden rounded-lg border-2 border-transparent hover:border-brand cursor-pointer"
                >
                  <img src={item.url} alt={item.label} className="aspect-[16/10] w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* 6. Promotional Banners Manager */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-bold text-ink">Banners promocionais da página inicial</h3>
          </div>
          <p className="text-xs text-ink-muted">
            Crie banners clicáveis para destacar campanhas, combos, novos serviços ou cupons. Se todos forem pausados ou removidos, a seção fica oculta.
          </p>

          {/* Add/Edit Banner box */}
          <div className="rounded-xl border border-line bg-canvas p-4 space-y-3">
            <p className="text-xs font-semibold text-ink">
              {editingBannerId ? 'Editar banner' : 'Adicionar novo banner'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={bannerTitle}
                onChange={(e) => setBannerTitle(e.target.value)}
                placeholder="Título do banner (ex: Semana do Cliente)"
                className="h-10 rounded-xl border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
              <input
                type="text"
                value={bannerCta}
                onChange={(e) => setBannerCta(e.target.value)}
                placeholder="Texto do botão (ex: Ver ofertas)"
                className="h-10 rounded-xl border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
              <input
                type="text"
                value={bannerSubtitle}
                onChange={(e) => setBannerSubtitle(e.target.value)}
                placeholder="Subtítulo curto (opcional)"
                className="h-10 rounded-xl border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
              <select
                value={bannerCategoryId}
                onChange={(e) => setBannerCategoryId(e.target.value)}
                className="h-10 rounded-xl border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
              >
                <option value="all">Ao clicar: Mostrar todos os itens</option>
                <option value="featured">Ao clicar: Mostrar destaques</option>
                {db.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    Ao clicar: Categoria {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={bannerInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  handleImageUpload(e.target.files?.[0], 'banner', 1000, (url) =>
                    setBannerImageUrl(url)
                  );
                  if (bannerInputRef.current) bannerInputRef.current.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => bannerInputRef.current?.click()}
                disabled={uploadingField === 'banner'}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadingField === 'banner' ? 'Processando...' : 'Imagem do banner'}
              </button>
              <input
                type="text"
                value={bannerImageUrl.startsWith('data:') ? '' : bannerImageUrl}
                onChange={(e) => setBannerImageUrl(e.target.value)}
                placeholder={
                  bannerImageUrl.startsWith('data:')
                    ? 'Imagem carregada do aparelho'
                    : 'Ou cole o link da imagem do banner (opcional)...'
                }
                className="h-9 flex-1 min-w-[200px] rounded-xl border border-line bg-surface px-3 text-xs text-ink focus:border-brand focus:outline-none"
              />
              {bannerImageUrl && (
                <button
                  type="button"
                  onClick={() => setBannerImageUrl('')}
                  className="h-9 rounded-xl border border-line bg-surface px-2.5 text-xs text-[#991B1B] cursor-pointer"
                >
                  Limpar foto
                </button>
              )}
            </div>
            <div className="flex items-center justify-end gap-2">
              {editingBannerId && (
                <button
                  type="button"
                  onClick={resetBannerForm}
                  className="h-9 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink cursor-pointer"
                >
                  Cancelar
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveBanner}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-ink px-4 text-xs font-semibold text-surface hover:opacity-90 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingBannerId ? 'Atualizar banner' : 'Adicionar banner'}
              </button>
            </div>
          </div>

          {/* Existing banners list */}
          {(form.banners || []).length > 0 && (
            <div className="divide-y divide-surface-muted rounded-xl border border-line overflow-hidden">
              {(form.banners || []).map((b) => (
                <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-surface">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="h-12 w-16 shrink-0 overflow-hidden rounded-lg border border-line bg-canvas"
                      style={
                        !b.imageUrl
                          ? { background: `linear-gradient(125deg, ${form.theme.primary}, #171717)` }
                          : undefined
                      }
                    >
                      {b.imageUrl && (
                        <img src={b.imageUrl} alt={b.title} className="h-full w-full object-cover" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-ink truncate">
                        {b.title || 'Banner sem título'}{' '}
                        {!b.active && <span className="font-normal text-ink-muted">(Pausado)</span>}
                      </p>
                      {b.subtitle && (
                        <p className="text-[11px] text-ink-muted truncate max-w-md">{b.subtitle}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => toggleBannerActive(b.id)}
                      title={b.active ? 'Pausar banner' : 'Ativar banner'}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-muted hover:bg-surface-muted cursor-pointer"
                    >
                      {b.active ? <Eye className="h-3.5 w-3.5 text-herb" /> : <EyeOff className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditBanner(b)}
                      className="h-8 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteBanner(b.id)}
                      aria-label="Excluir banner"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-muted hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 7. Customizable Loading / Splash Screen */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-ink">Tela de carregamento (Splash Screen)</h3>
              <p className="text-xs text-ink-muted">
                Exibida ao abrir o aplicativo com seu logotipo, cores, mensagem e imagem personalizada.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onPreviewSplash(form)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
            >
              <Play className="h-3.5 w-3.5 text-brand" />
              Pré-visualizar agora
            </button>
          </div>

          <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={form.splash.enabled}
              onChange={(e) => patchSplash({ enabled: e.target.checked })}
              className="h-4 w-4 accent-brand"
            />
            Exibir tela de carregamento ao abrir o aplicativo
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Frase principal
              </label>
              <input
                type="text"
                value={form.splash.headline}
                onChange={(e) => patchSplash({ headline: e.target.value })}
                placeholder="Ex: Bem-vindo!"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Subtítulo de carregamento
              </label>
              <input
                type="text"
                value={form.splash.subtitle}
                onChange={(e) => patchSplash({ subtitle: e.target.value })}
                placeholder="Ex: Preparando novidades..."
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Duração ({(form.splash.durationMs / 1000).toFixed(1)}s)
              </label>
              <input
                type="range"
                min={600}
                max={3000}
                step={100}
                value={form.splash.durationMs}
                onChange={(e) => patchSplash({ durationMs: Number(e.target.value) })}
                className="w-full accent-brand mt-2"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Cor de fundo</label>
              <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-2.5 h-10">
                <input
                  type="color"
                  value={normalizeHex(form.splash.backgroundColor, '#171717')}
                  onChange={(e) => patchSplash({ backgroundColor: e.target.value.toUpperCase() })}
                  className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  type="text"
                  value={form.splash.backgroundColor}
                  onChange={(e) => patchSplash({ backgroundColor: e.target.value.toUpperCase() })}
                  className="w-full bg-transparent font-mono text-xs text-ink focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Cor do texto</label>
              <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas px-2.5 h-10">
                <input
                  type="color"
                  value={normalizeHex(form.splash.textColor, '#FFFFFF')}
                  onChange={(e) => patchSplash({ textColor: e.target.value.toUpperCase() })}
                  className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  type="text"
                  value={form.splash.textColor}
                  onChange={(e) => patchSplash({ textColor: e.target.value.toUpperCase() })}
                  className="w-full bg-transparent font-mono text-xs text-ink focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Splash background image */}
          <div className="space-y-2 pt-2 border-t border-surface-muted">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={splashInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => {
                  handleImageUpload(e.target.files?.[0], 'splash', 1200, (url) =>
                    patchSplash({ imageUrl: url })
                  );
                  if (splashInputRef.current) splashInputRef.current.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => splashInputRef.current?.click()}
                disabled={uploadingField === 'splash'}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                {uploadingField === 'splash' ? 'Processando...' : 'Imagem de fundo da tela inicial'}
              </button>
              <button
                type="button"
                onClick={() => setShowSplashGallery((s) => !s)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                Galeria
              </button>
              {form.splash.imageUrl && (
                <button
                  type="button"
                  onClick={() => patchSplash({ imageUrl: '' })}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remover imagem
                </button>
              )}
            </div>
            <input
              type="text"
              value={form.splash.imageUrl.startsWith('data:') ? '' : form.splash.imageUrl}
              onChange={(e) => patchSplash({ imageUrl: e.target.value })}
              placeholder={
                form.splash.imageUrl.startsWith('data:')
                  ? 'Imagem enviada do dispositivo'
                  : 'Ou cole o link da imagem de fundo (opcional)...'
              }
              className="h-9 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
            />
            {splashImgFailed && form.splash.imageUrl && (
              <p className="text-xs text-[#B45309]">
                Não foi possível pré-visualizar este link de imagem.
              </p>
            )}
            {showSplashGallery && (
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-xl border border-line bg-canvas p-2">
                {PRESET_GALLERY.map((item) => (
                  <button
                    key={item.url}
                    type="button"
                    onClick={() => {
                      patchSplash({ imageUrl: item.url });
                      setShowSplashGallery(false);
                    }}
                    className="overflow-hidden rounded-lg border-2 border-transparent hover:border-brand cursor-pointer"
                  >
                    <img src={item.url} alt={item.label} className="aspect-[16/10] w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {error && (
          <p className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]" role="alert">
            {error}
          </p>
        )}

        {/* Sticky/footer save actions */}
        <div className="flex flex-wrap items-center justify-end gap-2.5">
          {isDirty && (
            <button
              type="button"
              onClick={handleDiscard}
              className="h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
            >
              Descartar alterações
            </button>
          )}
          <button
            type="submit"
            className="h-11 rounded-xl bg-brand px-6 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
          >
            Salvar personalização da marca
          </button>
        </div>
      </form>
    </div>
  );
};
