import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  Check,
  Clock,
  Globe,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Search,
  X,
} from 'lucide-react';
import type { CartItem, Category, DayOfWeek, Product, PromoBanner, StoreSettings } from '../types';
import { DAY_LABELS, formatBRL, getEffectivePrice, getWhatsAppHref } from '../utils/format';
import { FoodImage } from './FoodImage';

const WEEK_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

interface CustomerMenuViewProps {
  settings: StoreSettings;
  storeOpen: boolean;
  tablesCount: number;
  categories: Category[];
  products: Product[];
  cart: CartItem[];
  activeTableNumber?: number | null;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenWaiterCall: () => void;
}

function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function getInstagramHref(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const handle = trimmed.replace(/^@/, '').replace(/^instagram\.com\//i, '');
  return `https://instagram.com/${handle}`;
}

export const CustomerMenuView: React.FC<CustomerMenuViewProps> = ({
  settings,
  storeOpen,
  tablesCount,
  categories,
  products,
  cart,
  activeTableNumber,
  onSelectProduct,
  onQuickAdd,
  onOpenWaiterCall,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [heroFailed, setHeroFailed] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [failedBannerIds, setFailedBannerIds] = useState<Record<string, boolean>>({});
  const catalogSectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setHeroFailed(false);
  }, [settings.heroImageUrl]);

  useEffect(() => {
    setLogoFailed(false);
  }, [settings.logoImageUrl]);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.active).sort((a, b) => a.order - b.order),
    [categories]
  );

  useEffect(() => {
    if (
      selectedCategoryId !== 'all' &&
      selectedCategoryId !== 'featured' &&
      !activeCategories.some((c) => c.id === selectedCategoryId)
    ) {
      setSelectedCategoryId('all');
    }
  }, [activeCategories, selectedCategoryId]);

  const activeBanners = useMemo(
    () => (settings.banners || []).filter((b) => b.active && (b.title.trim() || b.imageUrl.trim())),
    [settings.banners]
  );

  const categoryMap = useMemo(() => {
    const map = new Map<string, Category>();
    categories.forEach((c) => map.set(c.id, c));
    return map;
  }, [categories]);

  const cartQtyByProduct = useMemo(() => {
    const map = new Map<string, number>();
    cart.forEach((item) => {
      map.set(item.productId, (map.get(item.productId) || 0) + item.quantity);
    });
    return map;
  }, [cart]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        const cat = categoryMap.get(p.categoryId);
        if (cat && !cat.active) return false;
        if (!settings.showUnavailableItems && !p.available) return false;
        if (selectedCategoryId === 'featured' && !p.featured) return false;
        if (selectedCategoryId !== 'all' && selectedCategoryId !== 'featured' && p.categoryId !== selectedCategoryId) {
          return false;
        }
        if (q) {
          const hay = `${p.name} ${p.description} ${cat?.name || ''}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.available !== b.available) return a.available ? -1 : 1;
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return a.name.localeCompare(b.name, 'pt-BR');
      });
  }, [products, categoryMap, settings.showUnavailableItems, selectedCategoryId, search]);

  const handleQuickAdd = (e: React.MouseEvent, product: Product) => {
    e.stopPropagation();
    if (!product.available || !storeOpen) return;
    if (product.extras.length > 0) {
      onSelectProduct(product);
      return;
    }
    onQuickAdd(product);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 900);
  };

  const handleBannerClick = (banner: PromoBanner) => {
    if (banner.categoryId) {
      const validCat =
        banner.categoryId === 'all' ||
        banner.categoryId === 'featured' ||
        activeCategories.some((c) => c.id === banner.categoryId);
      setSelectedCategoryId(validCat ? banner.categoryId : 'all');
    }
    catalogSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const whatsappTarget = settings.whatsapp.trim() || settings.phone.trim();
  const freeDeliveryAbove = settings.businessRules.freeDeliveryAbove;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6 space-y-8">
      {/* Slim announcement strip (editable by buyer) */}
      {settings.announcement.trim() && (
        <div className="rounded-xl bg-brand-tint px-4 py-2.5 text-center text-xs sm:text-sm font-medium text-brand-active">
          {settings.announcement}
        </div>
      )}

      {/* Hero cover */}
      <section className="relative overflow-hidden rounded-2xl bg-[#171717] min-h-[270px] sm:min-h-[350px] flex items-end group">
        {settings.heroImageUrl && !heroFailed ? (
          <img
            src={settings.heroImageUrl}
            alt={settings.name}
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03]"
          />
        ) : (
          <div
            className="absolute inset-0"
            style={{
              background: `linear-gradient(135deg, ${settings.theme.primary} 0%, #171717 100%)`,
            }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/20" />

        <div className="relative z-10 flex w-full flex-col gap-5 p-6 sm:p-10 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            {settings.welcomeTitle.trim() && (
              <p className="text-xs sm:text-sm font-semibold text-white/90 mb-2">
                {settings.welcomeTitle}
              </p>
            )}
            <div className="flex items-center gap-3.5">
              {settings.logoImageUrl && !logoFailed && (
                <img
                  src={settings.logoImageUrl}
                  alt={`Logo ${settings.name}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-14 w-14 sm:h-16 sm:w-16 rounded-2xl object-cover border border-white/25 bg-white shadow-sm shrink-0"
                />
              )}
              <div>
                <p className="text-xs font-medium text-white/85">
                  {storeOpen ? 'Aberto agora' : 'Fechado no momento'}
                  <span aria-hidden="true"> · </span>
                  {settings.openingHours}
                  {settings.estimatedTime.trim() && (
                    <>
                      <span aria-hidden="true"> · </span>
                      Tempo médio {settings.estimatedTime}
                    </>
                  )}
                  {activeTableNumber
                    ? ` · ${settings.labels.tableUnitLabel} ${activeTableNumber}`
                    : ''}
                </p>
                <h1 className="mt-1 font-display text-3xl sm:text-5xl font-bold tracking-tight text-white text-balance">
                  {settings.name}
                </h1>
              </div>
            </div>
            {settings.tagline.trim() && (
              <p className="mt-2.5 text-sm sm:text-base text-white/90 max-w-xl leading-relaxed">
                {settings.tagline}
              </p>
            )}
            <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80">
              {settings.address.trim() && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {settings.address}
                </span>
              )}
              {settings.acceptDelivery && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" />
                  {settings.deliveryFee > 0
                    ? freeDeliveryAbove > 0
                      ? `${settings.labels.deliveryLabel} ${formatBRL(settings.deliveryFee)} (grátis acima de ${formatBRL(freeDeliveryAbove)})`
                      : `${settings.labels.deliveryLabel} ${formatBRL(settings.deliveryFee)}`
                    : `${settings.labels.deliveryLabel} grátis`}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {settings.acceptDineIn && settings.businessRules.enableWaiterCall && tablesCount > 0 && (
              <button
                type="button"
                onClick={onOpenWaiterCall}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-white/95 px-4 text-sm font-semibold text-[#171717] hover:bg-white active:scale-[0.97] transition-all cursor-pointer whitespace-nowrap"
              >
                <BellRing className="h-4 w-4 text-brand" />
                {settings.labels.waiterCallLabel}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Customizable Promotional Banners */}
      {activeBanners.length > 0 && (
        <section aria-label="Destaques e campanhas">
          <div
            className={`grid grid-cols-1 gap-4 ${
              activeBanners.length > 1 ? 'md:grid-cols-2' : ''
            }`}
          >
            {activeBanners.map((banner) => {
              const hasImg = Boolean(banner.imageUrl.trim()) && !failedBannerIds[banner.id];
              return (
                <button
                  key={banner.id}
                  type="button"
                  onClick={() => handleBannerClick(banner)}
                  className="group relative flex min-h-[140px] sm:min-h-[164px] w-full items-end overflow-hidden rounded-2xl border border-line bg-[#171717] p-5 text-left transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  {hasImg ? (
                    <img
                      src={banner.imageUrl}
                      alt={banner.title}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedBannerIds((prev) => ({ ...prev, [banner.id]: true }))
                      }
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div
                      className="absolute inset-0"
                      style={{
                        background: `linear-gradient(125deg, ${settings.theme.primary} 0%, ${settings.theme.ink} 100%)`,
                      }}
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/55 to-black/25" />

                  <div className="relative z-10 flex w-full items-end justify-between gap-4">
                    <div className="max-w-md space-y-1">
                      <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-snug text-balance">
                        {banner.title}
                      </h2>
                      {banner.subtitle.trim() && (
                        <p className="text-xs sm:text-sm text-white/85 line-clamp-2 leading-relaxed">
                          {banner.subtitle}
                        </p>
                      )}
                    </div>
                    {banner.ctaLabel.trim() && (
                      <span className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl bg-white/95 px-3.5 text-xs font-semibold text-[#171717] transition-colors group-hover:bg-white whitespace-nowrap">
                        {banner.ctaLabel}
                        <ArrowRight className="h-3.5 w-3.5 text-brand" />
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Search & Category filters */}
      <section ref={catalogSectionRef} aria-label="Filtrar catálogo" className="space-y-4 scroll-mt-20">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={settings.labels.searchPlaceholder}
              aria-label={settings.labels.searchPlaceholder}
              className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-9 text-sm text-ink placeholder:text-ink-muted/70 focus:border-brand focus:outline-none transition-colors"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <p className="text-xs font-medium text-ink-muted tabular-nums">
            {filteredProducts.length}{' '}
            {filteredProducts.length === 1 ? 'opção encontrada' : 'opções encontradas'}
          </p>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1" role="tablist" aria-label="Categorias">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryId === 'all'}
            onClick={() => setSelectedCategoryId('all')}
            className={`h-10 rounded-xl px-4 text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] ${
              selectedCategoryId === 'all'
                ? 'bg-ink text-surface'
                : 'bg-surface-muted text-ink-muted hover:text-ink'
            }`}
          >
            Todos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategoryId === 'featured'}
            onClick={() => setSelectedCategoryId('featured')}
            className={`h-10 rounded-xl px-4 text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] ${
              selectedCategoryId === 'featured'
                ? 'bg-ink text-surface'
                : 'bg-surface-muted text-ink-muted hover:text-ink'
            }`}
          >
            Destaques
          </button>
          {activeCategories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategoryId === cat.id}
              onClick={() => setSelectedCategoryId(cat.id)}
              className={`h-10 rounded-xl px-4 text-sm font-medium transition-all whitespace-nowrap shrink-0 cursor-pointer active:scale-[0.97] ${
                selectedCategoryId === cat.id
                  ? 'bg-ink text-surface'
                  : 'bg-surface-muted text-ink-muted hover:text-ink'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </section>

      {/* Product / service grid */}
      <section aria-label={settings.labels.catalogLabel}>
        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-line bg-surface py-16 px-6 text-center">
            <h3 className="font-display text-lg font-bold text-ink">Nenhum item encontrado</h3>
            <p className="mt-1 text-sm text-ink-muted">
              Tente outro termo na busca ou selecione a categoria Todos.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategoryId('all');
              }}
              className="mt-4 h-10 rounded-xl bg-ink px-5 text-sm font-semibold text-surface hover:opacity-90 active:scale-[0.97] transition-all cursor-pointer"
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const catName = categoryMap.get(product.categoryId)?.name || settings.labels.catalogLabel;
              const effectivePrice = getEffectivePrice(product);
              const hasPromo = effectivePrice < product.price;
              const inCartQty = cartQtyByProduct.get(product.id) || 0;
              const isAdded = justAddedId === product.id;

              return (
                <article
                  key={product.id}
                  onClick={() => onSelectProduct(product)}
                  className={`group flex flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all duration-200 cursor-pointer ${
                    product.available
                      ? 'hover:-translate-y-0.5 hover:shadow-md'
                      : 'opacity-65'
                  }`}
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <FoodImage
                      src={product.imageUrl}
                      alt={product.name}
                      motif={product.fallbackMotif}
                      className="h-full w-full"
                      imgClassName={product.available ? 'group-hover:scale-105' : 'grayscale'}
                    />
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <p className="text-xs font-medium text-ink-muted">
                      {catName}
                      {product.serves.trim() && (
                        <>
                          <span aria-hidden="true"> · </span>
                          {product.serves}
                        </>
                      )}
                      {hasPromo ? ' · Oferta' : product.featured ? ' · Destaque' : ''}
                    </p>

                    <h3 className="mt-1.5 font-display text-lg font-bold text-ink leading-snug group-hover:text-brand transition-colors">
                      {product.name}
                    </h3>

                    <p className="mt-1.5 text-sm text-ink-muted line-clamp-2 leading-relaxed flex-1">
                      {product.description}
                    </p>

                    <div className="mt-5 flex items-center justify-between gap-3 pt-3 border-t border-surface-muted">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="text-base font-bold text-ink tabular-nums">
                          {formatBRL(effectivePrice)}
                        </span>
                        {hasPromo && (
                          <span className="text-xs text-ink-muted/70 line-through tabular-nums">
                            {formatBRL(product.price)}
                          </span>
                        )}
                      </div>

                      {!product.available ? (
                        <span className="text-xs font-medium text-ink-muted">Indisponível</span>
                      ) : !storeOpen ? (
                        <span className="text-xs font-medium text-ink-muted">Fechado</span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => handleQuickAdd(e, product)}
                          className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold transition-all duration-150 active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${
                            isAdded
                              ? 'bg-herb text-white'
                              : 'bg-brand text-brand-fg hover:bg-brand-hover active:bg-brand-active'
                          }`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              Adicionado
                            </>
                          ) : (
                            <>
                              <Plus className="h-3.5 w-3.5" />
                              {inCartQty > 0 ? `Adicionar (${inCartQty})` : 'Adicionar'}
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Company story, Contacts & Schedule */}
      <section className="border-t border-line pt-8">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2 lg:items-start">
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              {settings.logoImageUrl && !logoFailed && (
                <img
                  src={settings.logoImageUrl}
                  alt={`Logo ${settings.name}`}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-11 w-11 rounded-xl object-cover border border-line bg-surface shrink-0"
                />
              )}
              <h2 className="font-display text-xl font-bold text-ink">
                {settings.aboutTitle || 'Sobre a empresa'}
              </h2>
            </div>

            {settings.description.trim() && (
              <p className="text-sm leading-relaxed text-ink-muted max-w-xl">
                {settings.description}
              </p>
            )}

            {settings.address.trim() && (
              <p className="inline-flex items-center gap-2 text-xs text-ink-muted">
                <MapPin className="h-3.5 w-3.5 text-brand shrink-0" />
                <span>{settings.address}</span>
              </p>
            )}

            {/* Interactive contact channels */}
            <div className="flex flex-wrap gap-2 pt-1">
              {whatsappTarget && (
                <a
                  href={getWhatsAppHref(
                    whatsappTarget,
                    `Olá! Vim pelo aplicativo ${settings.appName || settings.name} e gostaria de falar com o atendimento.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-herb px-3.5 text-xs font-semibold text-white hover:opacity-90 transition-opacity"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              )}
              {settings.phone.trim() && (
                <a
                  href={`tel:${settings.phone.replace(/\D/g, '')}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
                >
                  <Phone className="h-3.5 w-3.5 text-brand" />
                  {settings.phone}
                </a>
              )}
              {settings.email.trim() && (
                <a
                  href={`mailto:${settings.email.trim()}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
                >
                  <Mail className="h-3.5 w-3.5 text-brand" />
                  {settings.email.trim()}
                </a>
              )}
              {settings.instagram.trim() && (
                <a
                  href={getInstagramHref(settings.instagram)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
                >
                  <Instagram className="h-3.5 w-3.5 text-brand" />
                  {settings.instagram.trim()}
                </a>
              )}
              {settings.website.trim() && (
                <a
                  href={normalizeExternalUrl(settings.website)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
                >
                  <Globe className="h-3.5 w-3.5 text-brand" />
                  Site oficial
                </a>
              )}
            </div>
          </div>

          {Array.isArray(settings.weeklySchedule) && settings.weeklySchedule.length > 0 && (
            <div className="max-w-md lg:ml-auto lg:w-full">
              <p className="text-xs font-semibold text-ink mb-2">Horários de funcionamento</p>
              <div className="divide-y divide-surface-muted text-xs rounded-xl border border-line bg-surface px-4">
                {WEEK_ORDER.map((day) => {
                  const entry = settings.weeklySchedule.find((d) => d.day === day);
                  return (
                    <div key={day} className="flex items-center justify-between py-2">
                      <span className="text-ink-muted">{DAY_LABELS[day].full}</span>
                      <span className={entry?.open ? 'font-medium text-ink tabular-nums' : 'text-ink-muted/60'}>
                        {entry?.open ? `${entry.start} às ${entry.end}` : 'Fechado'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
