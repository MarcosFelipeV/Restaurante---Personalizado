import type { AppDatabase, CartItem, DayOfWeek, DaySchedule, Product, PromoBanner, User } from '../types';
import { createDefaultWeeklySchedule } from '../utils/format';
import { DEFAULT_BRAND_THEME, DEFAULT_BUSINESS_RULES, DEFAULT_LABELS, normalizeHex } from '../utils/theme';
import { createSeedDatabase } from './seed';

const DB_NAME = 'WhiteLabelAppDB';
const DB_VERSION = 1;
const STORE_NAME = 'kv';
const ROOT_KEY = 'whitelabel_app_db_v3';
const LS_FALLBACK_KEY = 'whitelabel_app_db_v3';
const LS_SESSION_KEY = 'whitelabel_session_user_id_v3';
const LS_CART_KEY = 'whitelabel_cart_v3';
const CHANNEL_NAME = 'whitelabel-app-sync-v3';
const IDB_TIMEOUT_MS = 3000;

let broadcastChannel: BroadcastChannel | null = null;
let cachedDbPromise: Promise<IDBDatabase> | null = null;
let writeQueue: Promise<void> = Promise.resolve();

function getChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!broadcastChannel) {
    try {
      broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return broadcastChannel;
}

function withTimeout<T>(promise: Promise<T>, label: string, ms = IDB_TIMEOUT_MS): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} excedeu o tempo limite`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function openIDB(): Promise<IDBDatabase> {
  if (cachedDbPromise) {
    return cachedDbPromise;
  }

  const opening = withTimeout(
    new Promise<IDBDatabase>((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('IndexedDB indisponível'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => {
          db.close();
          cachedDbPromise = null;
        };
        db.onclose = () => {
          cachedDbPromise = null;
        };
        resolve(db);
      };
      req.onerror = () => reject(req.error || new Error('Erro ao abrir IndexedDB'));
      req.onblocked = () => reject(new Error('IndexedDB bloqueado'));
    }),
    'openIDB'
  );

  cachedDbPromise = opening;
  opening.catch(() => {
    if (cachedDbPromise === opening) {
      cachedDbPromise = null;
    }
  });
  return opening;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openIDB();
  return withTimeout(
    new Promise<T | null>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => resolve((req.result as T) ?? null);
        req.onerror = () => reject(req.error || new Error('Erro ao ler IndexedDB'));
      } catch (err) {
        cachedDbPromise = null;
        reject(err);
      }
    }),
    'idbGet'
  );
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openIDB();
  return withTimeout(
    new Promise<void>((resolve, reject) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        store.put(value, key);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Erro ao gravar IndexedDB'));
        tx.onabort = () => reject(tx.error || new Error('Gravação no IndexedDB cancelada'));
      } catch (err) {
        cachedDbPromise = null;
        reject(err);
      }
    }),
    'idbSet'
  );
}

function sanitizeWeeklySchedule(raw: unknown): DaySchedule[] {
  const defaults = createDefaultWeeklySchedule();
  if (!Array.isArray(raw)) return defaults;
  const validTime = (val: unknown, fallback: string) =>
    typeof val === 'string' && /^\d{2}:\d{2}$/.test(val) ? val : fallback;

  return defaults.map((def) => {
    const match = raw.find(
      (item): item is Partial<DaySchedule> =>
        Boolean(item) && typeof item === 'object' && (item as Partial<DaySchedule>).day === def.day
    );
    if (!match) return def;
    return {
      day: def.day as DayOfWeek,
      open: typeof match.open === 'boolean' ? match.open : def.open,
      start: validTime(match.start, def.start),
      end: validTime(match.end, def.end),
    };
  });
}

function sanitizeProducts(rawProducts: unknown, fallback: Product[]): Product[] {
  if (!Array.isArray(rawProducts)) return fallback;
  const now = new Date().toISOString();
  return rawProducts
    .filter((p): p is Product => Boolean(p) && typeof p === 'object' && typeof (p as Product).id === 'string')
    .map((p) => {
      const price = Number.isFinite(Number(p.price)) ? Math.max(0, Number(p.price)) : 0;
      const rawPromo =
        typeof p.promoPrice === 'number' && Number.isFinite(p.promoPrice) && p.promoPrice > 0
          ? p.promoPrice
          : null;
      return {
        ...p,
        name: typeof p.name === 'string' && p.name.trim() ? p.name : 'Item sem nome',
        description: typeof p.description === 'string' ? p.description : '',
        categoryId: typeof p.categoryId === 'string' ? p.categoryId : '',
        kind: p.kind === 'service' ? 'service' : 'product',
        serves: typeof p.serves === 'string' ? p.serves : '',
        imageUrl: typeof p.imageUrl === 'string' ? p.imageUrl : '',
        price,
        promoPrice: rawPromo !== null && rawPromo < price ? rawPromo : null,
        prepTimeMinutes: Number.isFinite(Number(p.prepTimeMinutes)) ? Math.max(0, Number(p.prepTimeMinutes)) : 15,
        available: typeof p.available === 'boolean' ? p.available : true,
        featured: typeof p.featured === 'boolean' ? p.featured : false,
        createdAt: typeof p.createdAt === 'string' && p.createdAt ? p.createdAt : now,
        updatedAt: typeof p.updatedAt === 'string' && p.updatedAt ? p.updatedAt : now,
        extras: Array.isArray(p.extras)
          ? p.extras
              .filter((e) => Boolean(e) && typeof e.name === 'string')
              .map((e) => ({
                id: typeof e.id === 'string' && e.id ? e.id : `ext_${Math.random().toString(36).slice(2, 7)}`,
                name: e.name,
                price: Number.isFinite(Number(e.price)) ? Math.max(0, Number(e.price)) : 0,
              }))
          : [],
      };
    });
}

function sanitizeCategories(raw: unknown, fallback: AppDatabase['categories']): AppDatabase['categories'] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw
    .filter((c) => Boolean(c) && typeof c === 'object' && typeof (c as { id?: unknown }).id === 'string')
    .map((c, idx) => {
      const item = c as Partial<AppDatabase['categories'][number]>;
      return {
        id: item.id as string,
        name: typeof item.name === 'string' && item.name.trim() ? item.name : `Categoria ${idx + 1}`,
        description: typeof item.description === 'string' ? item.description : '',
        order: Number.isFinite(Number(item.order)) ? Number(item.order) : idx + 1,
        active: typeof item.active === 'boolean' ? item.active : true,
      };
    });
  return cleaned.length > 0 ? cleaned : fallback;
}

function sanitizeTables(raw: unknown, fallback: AppDatabase['tables']): AppDatabase['tables'] {
  if (!Array.isArray(raw)) return fallback;
  const validStatuses = new Set(['livre', 'ocupada', 'reservada', 'conta']);
  const seenNumbers = new Set<number>();
  return raw
    .filter((t) => Boolean(t) && typeof t === 'object')
    .map((t, idx) => {
      const item = t as Partial<AppDatabase['tables'][number]>;
      const num =
        typeof item.number === 'number' && Number.isInteger(item.number) && item.number > 0
          ? item.number
          : idx + 1;
      return {
        id: typeof item.id === 'string' && item.id ? item.id : `table_${num}`,
        number: num,
        label: typeof item.label === 'string' && item.label.trim() ? item.label : 'Atendimento',
        capacity: Number.isFinite(Number(item.capacity)) ? Math.max(1, Math.min(50, Math.round(Number(item.capacity)))) : 4,
        status: (typeof item.status === 'string' && validStatuses.has(item.status)
          ? item.status
          : 'livre') as AppDatabase['tables'][number]['status'],
        notes: typeof item.notes === 'string' ? item.notes : '',
      };
    })
    .filter((t) => {
      if (seenNumbers.has(t.number)) return false;
      seenNumbers.add(t.number);
      return true;
    })
    .sort((a, b) => a.number - b.number);
}

function sanitizeUsers(raw: unknown, fallback: AppDatabase['users']): AppDatabase['users'] {
  const now = new Date().toISOString();
  const cleaned = Array.isArray(raw)
    ? raw
        .filter((u) => Boolean(u) && typeof u === 'object' && typeof (u as { id?: unknown }).id === 'string')
        .map((u) => {
          const item = u as Partial<User>;
          const pin = typeof item.pin === 'string' && /^\d{4}$/.test(item.pin) ? item.pin : '0000';
          return {
            id: item.id as string,
            firstName: typeof item.firstName === 'string' && item.firstName.trim() ? item.firstName.trim() : 'Usuário',
            lastName: typeof item.lastName === 'string' && item.lastName.trim() ? item.lastName.trim() : 'App',
            pin,
            role: (item.role === 'admin' ? 'admin' : 'customer') as User['role'],
            createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : now,
          };
        })
    : fallback;
  const list = cleaned.length > 0 ? cleaned : fallback;
  const hasAdmin = list.some((u) => u.role === 'admin');
  return hasAdmin
    ? list
    : [fallback[0], ...list.filter((u) => u.id !== fallback[0].id)];
}

function sanitizeCoupons(raw: unknown, fallback: AppDatabase['coupons']): AppDatabase['coupons'] {
  if (!Array.isArray(raw)) return fallback;
  return raw
    .filter((c) => Boolean(c) && typeof c === 'object' && typeof (c as { code?: unknown }).code === 'string')
    .map((c, idx) => {
      const item = c as Partial<AppDatabase['coupons'][number]>;
      const discountType: AppDatabase['coupons'][number]['discountType'] =
        item.discountType === 'fixed' ? 'fixed' : 'percent';
      const rawValue = Number.isFinite(Number(item.value)) ? Math.max(0, Number(item.value)) : 0;
      return {
        id: typeof item.id === 'string' && item.id ? item.id : `cpn_${idx + 1}`,
        code: (item.code as string).trim().toUpperCase(),
        description: typeof item.description === 'string' ? item.description : '',
        discountType,
        value: discountType === 'percent' ? Math.min(100, rawValue) : rawValue,
        minOrder: Number.isFinite(Number(item.minOrder)) ? Math.max(0, Number(item.minOrder)) : 0,
        active: typeof item.active === 'boolean' ? item.active : true,
      };
    })
    .filter((c) => c.code.length > 0 && c.value > 0);
}

function sanitizeWaiterCalls(raw: unknown): AppDatabase['waiterCalls'] {
  if (!Array.isArray(raw)) return [];
  const now = new Date().toISOString();
  return raw
    .filter((c) => Boolean(c) && typeof c === 'object' && typeof (c as { id?: unknown }).id === 'string')
    .map((c) => {
      const item = c as Partial<AppDatabase['waiterCalls'][number]>;
      return {
        id: item.id as string,
        tableNumber: Number.isFinite(Number(item.tableNumber)) ? Math.max(1, Math.round(Number(item.tableNumber))) : 1,
        reason: item.reason === 'conta' ? 'conta' : 'atendimento',
        customerName: typeof item.customerName === 'string' && item.customerName.trim() ? item.customerName : 'Cliente',
        createdAt: typeof item.createdAt === 'string' && item.createdAt ? item.createdAt : now,
        resolved: typeof item.resolved === 'boolean' ? item.resolved : false,
      };
    });
}

function mergeWithSeed(raw: Partial<AppDatabase> | null): AppDatabase {
  const seed = createSeedDatabase();
  if (!raw || typeof raw !== 'object') return seed;
  const rawSettings = raw.settings || ({} as Partial<AppDatabase['settings']>);

  const isLegacyImageMigration = typeof raw.version !== 'number' || raw.version < 3;
  const seedProductImageById = new Map(seed.products.map((p) => [p.id, p.imageUrl]));

  const categories = sanitizeCategories(raw.categories, seed.categories);
  const validCategoryIds = new Set(categories.map((c) => c.id));
  const fallbackCategoryId = categories[0].id;

  const products = sanitizeProducts(raw.products, seed.products).map((p) => {
    const fixedCat = validCategoryIds.has(p.categoryId) ? p.categoryId : fallbackCategoryId;
    const currentImg = typeof p.imageUrl === 'string' ? p.imageUrl : '';
    const fixedImg =
      isLegacyImageMigration && !currentImg.trim()
        ? seedProductImageById.get(p.id) || currentImg
        : currentImg;
    return { ...p, categoryId: fixedCat, imageUrl: fixedImg };
  });
  const tables = sanitizeTables(raw.tables, seed.tables);
  const users = sanitizeUsers(raw.users, seed.users);

  const validOrderTypes = new Set(['mesa', 'retirada', 'entrega']);
  const validPayments = new Set(['pix', 'cartao', 'dinheiro']);
  const validStatuses = new Set(['recebido', 'preparo', 'pronto', 'entregue', 'cancelado']);
  const nowIso = new Date().toISOString();

  const orders = Array.isArray(raw.orders)
    ? raw.orders
        .filter((o) => Boolean(o) && typeof o === 'object' && typeof o.id === 'string')
        .map((o, idx) => ({
          ...o,
          code: Number.isFinite(Number(o.code)) ? Math.round(Number(o.code)) : 1001 + idx,
          customerName: typeof o.customerName === 'string' && o.customerName.trim() ? o.customerName : 'Cliente',
          type: (validOrderTypes.has(o.type) ? o.type : 'retirada') as AppDatabase['orders'][number]['type'],
          paymentMethod: (validPayments.has(o.paymentMethod) ? o.paymentMethod : 'pix') as AppDatabase['orders'][number]['paymentMethod'],
          status: (validStatuses.has(o.status) ? o.status : 'recebido') as AppDatabase['orders'][number]['status'],
          subtotal: Number.isFinite(Number(o.subtotal)) ? Math.max(0, Number(o.subtotal)) : 0,
          deliveryFee: Number.isFinite(Number(o.deliveryFee)) ? Math.max(0, Number(o.deliveryFee)) : 0,
          serviceFee: Number.isFinite(Number(o.serviceFee)) ? Math.max(0, Number(o.serviceFee)) : 0,
          discount: Number.isFinite(Number(o.discount)) ? Math.max(0, Number(o.discount)) : 0,
          total: Number.isFinite(Number(o.total)) ? Math.max(0, Number(o.total)) : 0,
          createdAt: typeof o.createdAt === 'string' && o.createdAt ? o.createdAt : nowIso,
          updatedAt: typeof o.updatedAt === 'string' && o.updatedAt ? o.updatedAt : nowIso,
          items: Array.isArray(o.items)
            ? o.items
                .filter((item) => Boolean(item) && typeof item === 'object')
                .map((item, iIdx) => ({
                  ...item,
                  id: typeof item.id === 'string' && item.id ? item.id : `ci_${idx}_${iIdx}`,
                  productId: typeof item.productId === 'string' ? item.productId : '',
                  name: typeof item.name === 'string' && item.name ? item.name : 'Item',
                  unitPrice: Number.isFinite(Number(item.unitPrice)) ? Math.max(0, Number(item.unitPrice)) : 0,
                  quantity: Number.isFinite(Number(item.quantity)) ? Math.max(1, Math.round(Number(item.quantity))) : 1,
                  imageUrl:
                    isLegacyImageMigration && !item.imageUrl
                      ? seedProductImageById.get(item.productId) || item.imageUrl || ''
                      : typeof item.imageUrl === 'string'
                      ? item.imageUrl
                      : '',
                  selectedExtras: Array.isArray(item.selectedExtras) ? item.selectedExtras : [],
                  notes: typeof item.notes === 'string' ? item.notes : '',
                }))
            : [],
        }))
    : seed.orders;

  const maxExistingCode = orders.reduce(
    (max, o) => (typeof o.code === 'number' && Number.isFinite(o.code) ? Math.max(max, o.code) : max),
    1000
  );
  const candidateNextCode =
    typeof raw.nextOrderCode === 'number' && Number.isFinite(raw.nextOrderCode)
      ? raw.nextOrderCode
      : seed.nextOrderCode;

  const rawTheme = rawSettings.theme;
  const theme = {
    presetId: typeof rawTheme?.presetId === 'string' ? rawTheme.presetId : DEFAULT_BRAND_THEME.presetId,
    primary: normalizeHex(rawTheme?.primary || '', DEFAULT_BRAND_THEME.primary),
    accent: normalizeHex(rawTheme?.accent || '', DEFAULT_BRAND_THEME.accent),
    canvas: normalizeHex(rawTheme?.canvas || '', DEFAULT_BRAND_THEME.canvas),
    surface: normalizeHex(rawTheme?.surface || '', DEFAULT_BRAND_THEME.surface),
    ink: normalizeHex(rawTheme?.ink || '', DEFAULT_BRAND_THEME.ink),
  };

  const rawSplash = rawSettings.splash;
  const splash = {
    enabled: typeof rawSplash?.enabled === 'boolean' ? rawSplash.enabled : seed.settings.splash.enabled,
    imageUrl: typeof rawSplash?.imageUrl === 'string' ? rawSplash.imageUrl : seed.settings.splash.imageUrl,
    backgroundColor: normalizeHex(rawSplash?.backgroundColor || '', seed.settings.splash.backgroundColor),
    textColor: normalizeHex(rawSplash?.textColor || '', seed.settings.splash.textColor),
    headline: typeof rawSplash?.headline === 'string' ? rawSplash.headline : seed.settings.splash.headline,
    subtitle: typeof rawSplash?.subtitle === 'string' ? rawSplash.subtitle : seed.settings.splash.subtitle,
    durationMs:
      typeof rawSplash?.durationMs === 'number' && Number.isFinite(rawSplash.durationMs)
        ? Math.max(400, Math.min(4000, Math.round(rawSplash.durationMs)))
        : seed.settings.splash.durationMs,
  };

  const banners: PromoBanner[] = Array.isArray(rawSettings.banners)
    ? rawSettings.banners
        .filter((b): b is PromoBanner => Boolean(b) && typeof b === 'object' && typeof b.id === 'string')
        .map((b) => ({
          id: b.id,
          title: typeof b.title === 'string' ? b.title : '',
          subtitle: typeof b.subtitle === 'string' ? b.subtitle : '',
          imageUrl: typeof b.imageUrl === 'string' ? b.imageUrl : '',
          ctaLabel: typeof b.ctaLabel === 'string' ? b.ctaLabel : 'Ver mais',
          categoryId: typeof b.categoryId === 'string' ? b.categoryId : undefined,
          active: typeof b.active === 'boolean' ? b.active : true,
        }))
    : seed.settings.banners;

  const rawLabels = rawSettings.labels;
  const labels = {
    catalogLabel: rawLabels?.catalogLabel?.trim() || DEFAULT_LABELS.catalogLabel,
    cartLabel: rawLabels?.cartLabel?.trim() || DEFAULT_LABELS.cartLabel,
    ordersLabel: rawLabels?.ordersLabel?.trim() || DEFAULT_LABELS.ordersLabel,
    dineInLabel: rawLabels?.dineInLabel?.trim() || DEFAULT_LABELS.dineInLabel,
    pickupLabel: rawLabels?.pickupLabel?.trim() || DEFAULT_LABELS.pickupLabel,
    deliveryLabel: rawLabels?.deliveryLabel?.trim() || DEFAULT_LABELS.deliveryLabel,
    tableUnitLabel: rawLabels?.tableUnitLabel?.trim() || DEFAULT_LABELS.tableUnitLabel,
    waiterCallLabel: rawLabels?.waiterCallLabel?.trim() || DEFAULT_LABELS.waiterCallLabel,
    searchPlaceholder: rawLabels?.searchPlaceholder?.trim() || DEFAULT_LABELS.searchPlaceholder,
  };

  const rawRules = rawSettings.businessRules;
  const businessRules = {
    acceptPix: typeof rawRules?.acceptPix === 'boolean' ? rawRules.acceptPix : DEFAULT_BUSINESS_RULES.acceptPix,
    acceptCard: typeof rawRules?.acceptCard === 'boolean' ? rawRules.acceptCard : DEFAULT_BUSINESS_RULES.acceptCard,
    acceptCash: typeof rawRules?.acceptCash === 'boolean' ? rawRules.acceptCash : DEFAULT_BUSINESS_RULES.acceptCash,
    requireLoginToOrder:
      typeof rawRules?.requireLoginToOrder === 'boolean'
        ? rawRules.requireLoginToOrder
        : DEFAULT_BUSINESS_RULES.requireLoginToOrder,
    enableCoupons:
      typeof rawRules?.enableCoupons === 'boolean' ? rawRules.enableCoupons : DEFAULT_BUSINESS_RULES.enableCoupons,
    enableWhatsAppCheckout:
      typeof rawRules?.enableWhatsAppCheckout === 'boolean'
        ? rawRules.enableWhatsAppCheckout
        : DEFAULT_BUSINESS_RULES.enableWhatsAppCheckout,
    enableOrderNotes:
      typeof rawRules?.enableOrderNotes === 'boolean'
        ? rawRules.enableOrderNotes
        : DEFAULT_BUSINESS_RULES.enableOrderNotes,
    enableWaiterCall:
      typeof rawRules?.enableWaiterCall === 'boolean'
        ? rawRules.enableWaiterCall
        : DEFAULT_BUSINESS_RULES.enableWaiterCall,
    freeDeliveryAbove:
      Number.isFinite(Number(rawRules?.freeDeliveryAbove))
        ? Math.max(0, Number(rawRules?.freeDeliveryAbove))
        : DEFAULT_BUSINESS_RULES.freeDeliveryAbove,
  };

  const resolvedLogo =
    typeof rawSettings.logoImageUrl === 'string' && rawSettings.logoImageUrl.trim()
      ? rawSettings.logoImageUrl
      : isLegacyImageMigration
      ? seed.settings.logoImageUrl
      : typeof rawSettings.logoImageUrl === 'string'
      ? rawSettings.logoImageUrl
      : seed.settings.logoImageUrl;

  return {
    ...seed,
    ...raw,
    version: seed.version,
    settings: {
      ...seed.settings,
      ...rawSettings,
      appName:
        typeof rawSettings.appName === 'string' && rawSettings.appName.trim()
          ? rawSettings.appName
          : typeof rawSettings.name === 'string' && rawSettings.name.trim()
          ? rawSettings.name
          : seed.settings.appName,
      showLogoInHeader:
        typeof rawSettings.showLogoInHeader === 'boolean'
          ? rawSettings.showLogoInHeader
          : seed.settings.showLogoInHeader,
      welcomeTitle:
        typeof rawSettings.welcomeTitle === 'string'
          ? rawSettings.welcomeTitle
          : seed.settings.welcomeTitle,
      aboutTitle:
        typeof rawSettings.aboutTitle === 'string' && rawSettings.aboutTitle.trim()
          ? rawSettings.aboutTitle
          : seed.settings.aboutTitle,
      orderConfirmationMessage:
        typeof rawSettings.orderConfirmationMessage === 'string'
          ? rawSettings.orderConfirmationMessage
          : seed.settings.orderConfirmationMessage,
      whatsapp: typeof rawSettings.whatsapp === 'string' ? rawSettings.whatsapp : rawSettings.phone || seed.settings.whatsapp,
      email: typeof rawSettings.email === 'string' ? rawSettings.email : seed.settings.email,
      instagram: typeof rawSettings.instagram === 'string' ? rawSettings.instagram : seed.settings.instagram,
      website: typeof rawSettings.website === 'string' ? rawSettings.website : seed.settings.website,
      logoImageUrl: resolvedLogo,
      heroImageUrl:
        typeof rawSettings.heroImageUrl === 'string' && rawSettings.heroImageUrl.trim()
          ? rawSettings.heroImageUrl
          : isLegacyImageMigration
          ? seed.settings.heroImageUrl
          : typeof rawSettings.heroImageUrl === 'string'
          ? rawSettings.heroImageUrl
          : seed.settings.heroImageUrl,
      scheduleMode: rawSettings.scheduleMode === 'auto' ? 'auto' : 'manual',
      weeklySchedule: sanitizeWeeklySchedule(rawSettings.weeklySchedule),
      deliveryFee: Number.isFinite(Number(rawSettings.deliveryFee))
        ? Math.max(0, Number(rawSettings.deliveryFee))
        : seed.settings.deliveryFee,
      minDeliveryOrder: Number.isFinite(Number(rawSettings.minDeliveryOrder))
        ? Math.max(0, Number(rawSettings.minDeliveryOrder))
        : seed.settings.minDeliveryOrder,
      serviceFeePercent: Number.isFinite(Number(rawSettings.serviceFeePercent))
        ? Math.max(0, Math.min(30, Number(rawSettings.serviceFeePercent)))
        : seed.settings.serviceFeePercent,
      theme,
      splash,
      banners,
      labels,
      businessRules,
    },
    categories,
    products,
    tables,
    users,
    orders,
    coupons: sanitizeCoupons(raw.coupons, seed.coupons),
    waiterCalls: sanitizeWaiterCalls(raw.waiterCalls),
    nextOrderCode: Math.max(candidateNextCode, maxExistingCode + 1),
  };
}

export async function loadDatabase(): Promise<AppDatabase> {
  try {
    const fromIdb = await idbGet<Partial<AppDatabase>>(ROOT_KEY);
    if (fromIdb) {
      const merged = mergeWithSeed(fromIdb);
      if (fromIdb.version !== merged.version) {
        saveDatabase(merged, false).catch(() => {});
      }
      return merged;
    }
  } catch {
    // Fallback to localStorage below
  }

  try {
    const fromLs = localStorage.getItem(LS_FALLBACK_KEY);
    if (fromLs) {
      const parsed = JSON.parse(fromLs) as Partial<AppDatabase>;
      const merged = mergeWithSeed(parsed);
      if (parsed.version !== merged.version) {
        saveDatabase(merged, false).catch(() => {});
      }
      return merged;
    }
  } catch {
    // Ignore parse errors
  }

  const seed = createSeedDatabase();
  try {
    await saveDatabase(seed, false);
  } catch {
    // Even if storage is unavailable inside an iframe, still boot with seed data
  }
  return seed;
}

async function persistDatabaseNow(db: AppDatabase, notify: boolean): Promise<void> {
  let savedToIdb = false;
  try {
    await idbSet(ROOT_KEY, db);
    savedToIdb = true;
  } catch {
    savedToIdb = false;
  }

  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(db));
  } catch {
    if (savedToIdb) {
      // Clear stale localStorage snapshot when large images exceed 5MB LS quota
      try {
        localStorage.removeItem(LS_FALLBACK_KEY);
      } catch {
        // Ignore
      }
    } else {
      throw new Error('Armazenamento cheio. Tente remover imagens muito grandes ou exportar um backup.');
    }
  }

  if (notify) {
    try {
      getChannel()?.postMessage({ type: 'db_updated', at: Date.now() });
    } catch {
      // Ignore broadcast errors
    }
  }
}

export function saveDatabase(db: AppDatabase, notify = true): Promise<void> {
  // Serialize writes in FIFO order so rapid admin changes never overwrite newer state
  const task = writeQueue.then(
    () => persistDatabaseNow(db, notify),
    () => persistDatabaseNow(db, notify)
  );
  writeQueue = task.catch(() => {
    // Keep queue alive even if one write fails
  });
  return task;
}

export function subscribeDatabaseSync(onUpdate: () => void): () => void {
  const channel = getChannel();
  const handleMessage = (event: MessageEvent) => {
    if (event.data?.type === 'db_updated') {
      onUpdate();
    }
  };
  const handleStorage = (event: StorageEvent) => {
    if (event.key === LS_FALLBACK_KEY) {
      onUpdate();
    }
  };

  channel?.addEventListener('message', handleMessage);
  window.addEventListener('storage', handleStorage);

  return () => {
    channel?.removeEventListener('message', handleMessage);
    window.removeEventListener('storage', handleStorage);
  };
}

export function loadSessionUserId(): string | null {
  try {
    return localStorage.getItem(LS_SESSION_KEY);
  } catch {
    return null;
  }
}

export function saveSessionUser(user: User | null): void {
  try {
    if (user) {
      localStorage.setItem(LS_SESSION_KEY, user.id);
    } else {
      localStorage.removeItem(LS_SESSION_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(LS_CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CartItem => Boolean(item) && typeof item.id === 'string' && item.quantity > 0)
      .map((item) => ({
        ...item,
        selectedExtras: Array.isArray(item.selectedExtras) ? item.selectedExtras : [],
        notes: typeof item.notes === 'string' ? item.notes : '',
      }));
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  try {
    localStorage.setItem(LS_CART_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage errors
  }
}

export function validateImportedDatabase(raw: unknown): AppDatabase | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const candidate = raw as Partial<AppDatabase>;
  if (
    !candidate.settings ||
    typeof candidate.settings !== 'object' ||
    Array.isArray(candidate.settings) ||
    !Array.isArray(candidate.categories) ||
    !Array.isArray(candidate.products)
  ) {
    return null;
  }
  return mergeWithSeed(candidate);
}
