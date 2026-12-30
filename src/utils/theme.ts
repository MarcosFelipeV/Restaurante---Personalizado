import type { BrandTheme, BusinessLabels, BusinessRules, NichePresetId } from '../types';

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  theme: BrandTheme;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'terracota',
    name: 'Terracota Clássica',
    description: 'Quente e acolhedora para restaurantes, padarias e cafés',
    theme: {
      presetId: 'terracota',
      primary: '#C83E1B',
      accent: '#1E7A46',
      canvas: '#F9F9F7',
      surface: '#FFFFFF',
      ink: '#171717',
    },
  },
  {
    id: 'botanico',
    name: 'Verde Botânico',
    description: 'Fresco e confiável para clínicas, bem-estar e orgânicos',
    theme: {
      presetId: 'botanico',
      primary: '#166534',
      accent: '#B45309',
      canvas: '#F6FAF7',
      surface: '#FFFFFF',
      ink: '#132219',
    },
  },
  {
    id: 'atlantico',
    name: 'Azul Atlântico',
    description: 'Profissional e moderno para escritórios, lojas e serviços',
    theme: {
      presetId: 'atlantico',
      primary: '#1D4ED8',
      accent: '#0F766E',
      canvas: '#F5F7FB',
      surface: '#FFFFFF',
      ink: '#0F172A',
    },
  },
  {
    id: 'cafe',
    name: 'Café & Cobre',
    description: 'Artesanal para cafeterias, barbearias, móveis e ateliês',
    theme: {
      presetId: 'cafe',
      primary: '#9A3412',
      accent: '#15803D',
      canvas: '#FAF8F5',
      surface: '#FFFFFF',
      ink: '#1C1917',
    },
  },
  {
    id: 'editorial',
    name: 'Grafite Editorial',
    description: 'Minimalista e sofisticado para moda, boutiques e estúdios',
    theme: {
      presetId: 'editorial',
      primary: '#18181B',
      accent: '#C83E1B',
      canvas: '#FAFAFA',
      surface: '#FFFFFF',
      ink: '#09090B',
    },
  },
  {
    id: 'vinho',
    name: 'Vinho & Sálvia',
    description: 'Elegante para beleza, estética, vinhos e presentes',
    theme: {
      presetId: 'vinho',
      primary: '#881337',
      accent: '#166534',
      canvas: '#FCF9FA',
      surface: '#FFFFFF',
      ink: '#1F1418',
    },
  },
];

export const DEFAULT_BRAND_THEME: BrandTheme = THEME_PRESETS[0].theme;

export interface NichePreset {
  id: Exclude<NichePresetId, 'personalizado'>;
  name: string;
  summary: string;
  aboutTitle: string;
  welcomeTitle: string;
  tagline: string;
  orderConfirmationMessage: string;
  recommendedThemeId: string;
  labels: BusinessLabels;
  rulesPatch: Partial<BusinessRules>;
  channels: {
    acceptDineIn: boolean;
    acceptPickup: boolean;
    acceptDelivery: boolean;
  };
}

export const NICHE_PRESETS: NichePreset[] = [
  {
    id: 'restaurante',
    name: 'Alimentação & Restaurante',
    summary: 'Cardápio digital, mesas com QR Code, retirada no balcão e delivery.',
    aboutTitle: 'Sobre a casa',
    welcomeTitle: 'Bem-vindo ao nosso cardápio digital',
    tagline: 'Faça seu pedido direto pelo celular na mesa, para retirada ou entrega.',
    orderConfirmationMessage: 'Recebemos seu pedido e já estamos preparando tudo com carinho.',
    recommendedThemeId: 'terracota',
    labels: {
      catalogLabel: 'Cardápio',
      cartLabel: 'Pedido feito',
      ordersLabel: 'Meus pedidos',
      dineInLabel: 'Na mesa',
      pickupLabel: 'Retirar',
      deliveryLabel: 'Entrega',
      tableUnitLabel: 'Mesa',
      waiterCallLabel: 'Chamar garçom',
      searchPlaceholder: 'Buscar prato, bebida ou serviço...',
    },
    rulesPatch: {
      enableWaiterCall: true,
      enableCoupons: true,
      enableOrderNotes: true,
    },
    channels: {
      acceptDineIn: true,
      acceptPickup: true,
      acceptDelivery: true,
    },
  },
  {
    id: 'comercio',
    name: 'Loja & Comércio Local',
    summary: 'Vitrine de produtos, retirada na loja, entregas locais e cupons.',
    aboutTitle: 'Sobre a loja',
    welcomeTitle: 'Bem-vindo à nossa loja oficial',
    tagline: 'Escolha seus produtos favoritos, aplique cupons e receba em casa ou retire na loja.',
    orderConfirmationMessage: 'Pedido confirmado! Nossa equipe já está separando seus itens.',
    recommendedThemeId: 'editorial',
    labels: {
      catalogLabel: 'Catálogo',
      cartLabel: 'Carrinho',
      ordersLabel: 'Minhas compras',
      dineInLabel: 'Na loja',
      pickupLabel: 'Retirar na loja',
      deliveryLabel: 'Entrega',
      tableUnitLabel: 'Balcão',
      waiterCallLabel: 'Chamar vendedor',
      searchPlaceholder: 'Buscar produto, modelo ou oferta...',
    },
    rulesPatch: {
      enableWaiterCall: false,
      enableCoupons: true,
      enableOrderNotes: true,
    },
    channels: {
      acceptDineIn: false,
      acceptPickup: true,
      acceptDelivery: true,
    },
  },
  {
    id: 'clinica',
    name: 'Clínica, Salão & Bem-estar',
    summary: 'Lista de procedimentos e serviços, atendimento presencial ou em domicílio.',
    aboutTitle: 'Sobre o espaço',
    welcomeTitle: 'Bem-vindo ao nosso espaço de atendimento',
    tagline: 'Escolha os serviços desejados e solicite seu atendimento de forma rápida pelo celular.',
    orderConfirmationMessage: 'Solicitação recebida! Nossa recepção confirmará o horário em instantes.',
    recommendedThemeId: 'botanico',
    labels: {
      catalogLabel: 'Serviços',
      cartLabel: 'Agendamento',
      ordersLabel: 'Meus agendamentos',
      dineInLabel: 'Presencial',
      pickupLabel: 'Na unidade',
      deliveryLabel: 'Em domicílio',
      tableUnitLabel: 'Sala',
      waiterCallLabel: 'Chamar recepção',
      searchPlaceholder: 'Buscar procedimento, serviço ou pacote...',
    },
    rulesPatch: {
      enableWaiterCall: true,
      enableCoupons: true,
      enableOrderNotes: true,
    },
    channels: {
      acceptDineIn: true,
      acceptPickup: true,
      acceptDelivery: false,
    },
  },
  {
    id: 'escritorio',
    name: 'Escritório & Profissional Liberal',
    summary: 'Serviços, consultorias e pacotes sob demanda com atendimento direto.',
    aboutTitle: 'Sobre o escritório',
    welcomeTitle: 'Atendimento direto e personalizado',
    tagline: 'Selecione o serviço ou consultoria ideal e envie sua solicitação sem burocracia.',
    orderConfirmationMessage: 'Solicitação registrada! Entraremos em contato para dar sequência ao atendimento.',
    recommendedThemeId: 'atlantico',
    labels: {
      catalogLabel: 'Serviços',
      cartLabel: 'Solicitação',
      ordersLabel: 'Minhas solicitações',
      dineInLabel: 'Presencial',
      pickupLabel: 'Online',
      deliveryLabel: 'Visita técnica',
      tableUnitLabel: 'Sala',
      waiterCallLabel: 'Falar com atendimento',
      searchPlaceholder: 'Buscar serviço ou consultoria...',
    },
    rulesPatch: {
      enableWaiterCall: false,
      enableCoupons: false,
      enableOrderNotes: true,
    },
    channels: {
      acceptDineIn: true,
      acceptPickup: true,
      acceptDelivery: false,
    },
  },
];

export const DEFAULT_LABELS: BusinessLabels = NICHE_PRESETS[0].labels;

export const DEFAULT_BUSINESS_RULES: BusinessRules = {
  acceptPix: true,
  acceptCard: true,
  acceptCash: true,
  requireLoginToOrder: true,
  enableCoupons: true,
  enableWhatsAppCheckout: true,
  enableOrderNotes: true,
  enableWaiterCall: true,
  freeDeliveryAbove: 0,
};

function parseHex(hex: string, fallback: string): [number, number, number] {
  const clean = (hex || fallback).trim().replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return parseHex(fallback, '#C83E1B');
  }
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function toHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = parseHex(hexA, '#C83E1B');
  const [r2, g2, b2] = parseHex(hexB, '#FFFFFF');
  const w = Math.max(0, Math.min(1, weightB));
  return toHex(r1 * (1 - w) + r2 * w, g1 * (1 - w) + g2 * w, b1 * (1 - w) + b2 * w);
}

function getRelativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex, '#171717').map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastingTextColor(bgHex: string): string {
  return getRelativeLuminance(bgHex) > 0.45 ? '#171717' : '#FFFFFF';
}

export function normalizeHex(value: string, fallback: string): string {
  const trimmed = (value || '').trim();
  const withHash = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (/^#[0-9a-fA-F]{6}$/.test(withHash)) return withHash.toUpperCase();
  if (/^#[0-9a-fA-F]{3}$/.test(withHash)) {
    const [, a, b, c] = withHash;
    return `#${a}${a}${b}${b}${c}${c}`.toUpperCase();
  }
  return fallback;
}

export function applyBrandTheme(theme: BrandTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const primary = normalizeHex(theme.primary, DEFAULT_BRAND_THEME.primary);
  const accent = normalizeHex(theme.accent, DEFAULT_BRAND_THEME.accent);
  const canvas = normalizeHex(theme.canvas, DEFAULT_BRAND_THEME.canvas);
  const surface = normalizeHex(theme.surface, DEFAULT_BRAND_THEME.surface);
  const ink = normalizeHex(theme.ink, DEFAULT_BRAND_THEME.ink);

  const primaryHover = mixHex(primary, '#000000', 0.14);
  const primaryActive = mixHex(primary, '#000000', 0.26);
  const primaryTint = mixHex(primary, '#FFFFFF', 0.9);
  const primaryFg = getContrastingTextColor(primary);
  const accentTint = mixHex(accent, '#FFFFFF', 0.9);
  const canvasIsDark = getRelativeLuminance(canvas) < 0.2;
  const surfaceMuted = canvasIsDark ? mixHex(surface, '#FFFFFF', 0.08) : mixHex(canvas, '#000000', 0.04);
  const border = canvasIsDark ? mixHex(surface, '#FFFFFF', 0.14) : mixHex(canvas, '#000000', 0.1);
  const inkMuted = mixHex(ink, canvas, 0.36);

  root.style.setProperty('--brand-primary', primary);
  root.style.setProperty('--brand-primary-hover', primaryHover);
  root.style.setProperty('--brand-primary-active', primaryActive);
  root.style.setProperty('--brand-primary-tint', primaryTint);
  root.style.setProperty('--brand-primary-fg', primaryFg);
  root.style.setProperty('--brand-accent', accent);
  root.style.setProperty('--brand-accent-tint', accentTint);
  root.style.setProperty('--brand-canvas', canvas);
  root.style.setProperty('--brand-surface', surface);
  root.style.setProperty('--brand-surface-muted', surfaceMuted);
  root.style.setProperty('--brand-line', border);
  root.style.setProperty('--brand-ink', ink);
  root.style.setProperty('--brand-ink-muted', inkMuted);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', primary);
  }
}
