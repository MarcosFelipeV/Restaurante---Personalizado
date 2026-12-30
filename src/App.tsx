import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  LogOut,
  ShieldCheck,
  ShoppingBag,
  Store,
  UserRound,
  WifiOff,
  X,
} from 'lucide-react';
import { AdminPanel } from './components/admin/AdminPanel';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { CustomerMenuView } from './components/CustomerMenuView';
import { CustomerOrdersView } from './components/CustomerOrdersView';
import { PrintableTablesQR } from './components/PrintableTablesQR';
import { PrintableTicket } from './components/PrintableTicket';
import { ProductDetailModal } from './components/ProductDetailModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SplashScreen } from './components/SplashScreen';
import { WaiterCallModal } from './components/WaiterCallModal';
import {
  loadCart,
  loadDatabase,
  loadSessionUserId,
  saveCart,
  saveDatabase,
  saveSessionUser,
  subscribeDatabaseSync,
  validateImportedDatabase,
} from './db/database';
import {
  buildSettingsForNiche,
  buildTablesForNiche,
  getNicheStarterPack,
} from './db/nichePacks';
import { createSeedDatabase } from './db/seed';
import { useOnlineStatus } from './hooks/usePWAInstall';
import type {
  ActiveView,
  AppDatabase,
  CartItem,
  Category,
  NichePresetId,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  Product,
  ProductExtra,
  StoreSettings,
  TableItem,
  ToastMessage,
  User,
} from './types';
import {
  formatBRL,
  generateId,
  getCartItemUnitTotal,
  getCartSubtotal,
  getEffectivePrice,
  isStoreCurrentlyOpen,
} from './utils/format';
import { applyBrandTheme } from './utils/theme';

function slugifyFileName(raw: string): string {
  const clean = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return clean || 'aplicativo';
}

function normalizeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

export function App() {
  const [db, setDb] = useState<AppDatabase | null>(null);
  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [sessionUserId, setSessionUserId] = useState<string | null>(() => loadSessionUserId());
  const [view, setView] = useState<ActiveView>('menu');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMessage, setAuthMessage] = useState<string | undefined>(undefined);
  const [authReturnToCart, setAuthReturnToCart] = useState(false);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [waiterOpen, setWaiterOpen] = useState(false);
  const [printOrder, setPrintOrder] = useState<Order | null>(null);
  const [urlTableNumber, setUrlTableNumber] = useState<number | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [clockTick, setClockTick] = useState<number>(() => Date.now());
  const [splashVisible, setSplashVisible] = useState(false);
  const [splashPreviewSettings, setSplashPreviewSettings] = useState<StoreSettings | null>(null);
  const [headerLogoFailed, setHeaderLogoFailed] = useState(false);
  const isOnline = useOnlineStatus();
  const dbRef = useRef<AppDatabase | null>(null);
  const splashShownRef = useRef(false);

  useEffect(() => {
    const timer = window.setInterval(() => setClockTick(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  const pushToast = useCallback((text: string, type: ToastMessage['type'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, type, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Load database & subscribe to cross-tab updates
  useEffect(() => {
    let active = true;
    loadDatabase().then((loaded) => {
      if (active) {
        dbRef.current = loaded;
        applyBrandTheme(loaded.settings.theme);
        setDb(loaded);
        if (loaded.settings.splash.enabled && !splashShownRef.current) {
          splashShownRef.current = true;
          setSplashVisible(true);
        }
      }
    });

    const unsubscribe = subscribeDatabaseSync(() => {
      loadDatabase().then((loaded) => {
        if (active) {
          dbRef.current = loaded;
          applyBrandTheme(loaded.settings.theme);
          setDb(loaded);
        }
      });
    });

    // Check ?mesa=N query param from QR codes
    try {
      const params = new URLSearchParams(window.location.search);
      const mesa = Number(params.get('mesa'));
      if (Number.isInteger(mesa) && mesa > 0) {
        setUrlTableNumber(mesa);
      }
    } catch {
      // Ignore URL parse error
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  // Persist cart changes
  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  // Apply dynamic white-label color palette live
  useEffect(() => {
    if (db?.settings.theme) {
      applyBrandTheme(db.settings.theme);
    }
  }, [db?.settings.theme]);

  // Reset header logo fallback when URL changes
  useEffect(() => {
    setHeaderLogoFailed(false);
  }, [db?.settings.logoImageUrl]);

  // Keep document title & Apple PWA title aligned with customizable app/company name
  useEffect(() => {
    if (!db) return;
    const displayName = db.settings.appName.trim() || db.settings.name;
    document.title = displayName;
    const appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitleMeta) {
      appleTitleMeta.setAttribute('content', displayName);
    }
  }, [db?.settings.appName, db?.settings.name]);

  const handlePreviewSplash = useCallback((previewSettings: StoreSettings) => {
    setSplashPreviewSettings(previewSettings);
    setSplashVisible(true);
  }, []);

  const handleFinishSplash = useCallback(() => {
    setSplashVisible(false);
    setSplashPreviewSettings(null);
  }, []);

  const updateDb = useCallback(
    (updater: (prev: AppDatabase) => AppDatabase) => {
      const prev = dbRef.current;
      if (!prev) return;
      const next = updater(prev);
      if (next === prev) return;
      dbRef.current = next;
      setDb(next);
      saveDatabase(next).catch((err) => {
        pushToast(
          err instanceof Error ? err.message : 'Erro ao salvar no banco de dados local.',
          'error'
        );
      });
    },
    [pushToast]
  );

  const currentUser = useMemo<User | null>(() => {
    if (!db || !sessionUserId) return null;
    return db.users.find((u) => u.id === sessionUserId) || null;
  }, [db, sessionUserId]);

  const isAdmin = currentUser?.role === 'admin';

  // If user is logged out or demoted while in admin view, fall back to menu
  useEffect(() => {
    if (view === 'admin' && !isAdmin) {
      setView('menu');
    }
  }, [view, isAdmin]);

  const cartCount = useMemo(() => cart.reduce((s, i) => s + i.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => getCartSubtotal(cart), [cart]);

  // Auth handlers
  const handleLogin = (user: User) => {
    setSessionUserId(user.id);
    saveSessionUser(user);
    pushToast(`Bem-vindo(a), ${user.firstName}!`);
    if (authReturnToCart) {
      setAuthReturnToCart(false);
      setCartOpen(true);
    } else if (user.role === 'admin') {
      setView('admin');
    }
  };

  const handleRegister = (user: User) => {
    updateDb((prev) => ({
      ...prev,
      users: [...prev.users, user],
    }));
    setSessionUserId(user.id);
    saveSessionUser(user);
    pushToast(
      user.role === 'admin'
        ? `Conta de administrador criada para ${user.firstName}.`
        : `Conta criada! Bem-vindo(a), ${user.firstName}.`
    );
    if (authReturnToCart) {
      setAuthReturnToCart(false);
      setCartOpen(true);
    } else if (user.role === 'admin') {
      setView('admin');
    }
  };

  const handleLogout = () => {
    setSessionUserId(null);
    saveSessionUser(null);
    setAccountSheetOpen(false);
    if (view === 'admin') setView('menu');
    pushToast('Você saiu da sua conta.', 'info');
  };

  // Cart handlers
  const addToCart = (product: Product, quantity: number, extras: ProductExtra[], notes: string) => {
    const unitPrice = getEffectivePrice(product);
    const extrasKey = extras
      .map((e) => e.id)
      .sort()
      .join(',');
    const cleanNotes = notes.trim();

    setCart((prev) => {
      const existingIdx = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.notes === cleanNotes &&
          item.selectedExtras
            .map((e) => e.id)
            .sort()
            .join(',') === extrasKey
      );
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = { ...copy[existingIdx], quantity: copy[existingIdx].quantity + quantity };
        return copy;
      }
      return [
        ...prev,
        {
          id: generateId('ci'),
          productId: product.id,
          name: product.name,
          imageUrl: product.imageUrl,
          unitPrice,
          quantity,
          selectedExtras: extras,
          notes: cleanNotes,
        },
      ];
    });
    pushToast(`${quantity}x ${product.name} adicionado.`);
  };

  const updateCartQty = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.id === itemId ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0)
    );
  };

  const removeCartItem = (itemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== itemId));
  };

  const clearCart = () => setCart([]);

  // Place customer order
  const handlePlaceOrder = (payload: {
    type: OrderType;
    tableNumber?: number;
    deliveryAddress?: string;
    paymentMethod: PaymentMethod;
    changeFor?: number | null;
    couponCode?: string;
    discount: number;
    deliveryFee: number;
    serviceFee: number;
    notes?: string;
    customerName?: string;
  }): Order => {
    const snapshot = dbRef.current!;
    const now = new Date().toISOString();
    const subtotal = getCartSubtotal(cart);
    const total = Math.max(
      0,
      Math.round((subtotal + payload.deliveryFee + payload.serviceFee - payload.discount) * 100) / 100
    );
    const code = snapshot.nextOrderCode;
    const resolvedCustomerName =
      payload.customerName?.trim() ||
      (currentUser ? `${currentUser.firstName} ${currentUser.lastName}` : 'Cliente');

    const newOrder: Order = {
      id: generateId('ord'),
      code,
      userId: currentUser?.id,
      customerName: resolvedCustomerName,
      type: payload.type,
      tableNumber: payload.tableNumber,
      deliveryAddress: payload.deliveryAddress,
      paymentMethod: payload.paymentMethod,
      changeFor: payload.changeFor,
      items: cart.map((i) => ({ ...i })),
      subtotal,
      deliveryFee: payload.deliveryFee,
      serviceFee: payload.serviceFee,
      discount: payload.discount,
      couponCode: payload.couponCode,
      total,
      status: 'recebido',
      notes: payload.notes,
      createdAt: now,
      updatedAt: now,
    };

    updateDb((prev) => ({
      ...prev,
      nextOrderCode: prev.nextOrderCode + 1,
      orders: [newOrder, ...prev.orders],
      tables:
        payload.type === 'mesa' && payload.tableNumber
          ? prev.tables.map((t) =>
              t.number === payload.tableNumber ? { ...t, status: 'ocupada' } : t
            )
          : prev.tables,
    }));

    setCart([]);
    pushToast(`Pedido #${code} enviado com sucesso!`);
    return newOrder;
  };

  const handleReorder = (order: Order) => {
    if (!db) return;
    let added = 0;
    order.items.forEach((item) => {
      const prod = db.products.find((p) => p.id === item.productId && p.available);
      if (prod) {
        const liveExtras = item.selectedExtras
          .map((se) => prod.extras.find((pe) => pe.id === se.id || pe.name === se.name))
          .filter((e): e is ProductExtra => Boolean(e));
        addToCart(prod, item.quantity, liveExtras, item.notes);
        added += 1;
      }
    });
    if (added > 0) {
      setCartOpen(true);
    } else {
      pushToast('Os itens deste pedido estão indisponíveis no momento.', 'info');
    }
  };

  const handleSendWaiterCall = (tableNumber: number, reason: 'atendimento' | 'conta') => {
    const unitLabel = dbRef.current?.settings.labels.tableUnitLabel || 'Mesa';
    const customerName = currentUser
      ? `${currentUser.firstName} ${currentUser.lastName}`
      : 'Cliente';
    updateDb((prev) => ({
      ...prev,
      waiterCalls: [
        {
          id: generateId('call'),
          tableNumber,
          reason,
          customerName,
          createdAt: new Date().toISOString(),
          resolved: false,
        },
        ...prev.waiterCalls,
      ],
      tables: prev.tables.map((t) =>
        t.number === tableNumber && reason === 'conta' ? { ...t, status: 'conta' } : t
      ),
    }));
    pushToast(
      reason === 'conta'
        ? `Fechamento solicitado para ${unitLabel} ${tableNumber}.`
        : `Atendente chamado para ${unitLabel} ${tableNumber}.`
    );
  };

  // Admin handlers
  const handlePrintOrder = (order: Order) => {
    document.body.classList.remove('print-qr-mode');
    setPrintOrder(order);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const handlePrintAllQRs = () => {
    document.body.classList.add('print-qr-mode');
    const cleanup = () => {
      document.body.classList.remove('print-qr-mode');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.setTimeout(() => {
      window.print();
    }, 120);
  };

  const handleBulkAdjustPrices = (categoryId: string, percent: number, includePromo: boolean) => {
    const current = dbRef.current;
    if (!current) return;
    const factor = 1 + percent / 100;
    const roundMoney = (val: number) => Math.max(0.1, Math.round(val * factor * 100) / 100);
    const updatedCount = current.products.filter(
      (p) => categoryId === 'all' || p.categoryId === categoryId
    ).length;
    if (updatedCount === 0) {
      pushToast('Nenhum item encontrado nesta categoria para reajustar.', 'info');
      return;
    }
    const now = new Date().toISOString();
    updateDb((prev) => ({
      ...prev,
      products: prev.products.map((p) => {
        if (categoryId !== 'all' && p.categoryId !== categoryId) return p;
        const nextPrice = roundMoney(p.price);
        let nextPromo = p.promoPrice ?? null;
        if (includePromo && typeof p.promoPrice === 'number' && p.promoPrice > 0) {
          const candidate = roundMoney(p.promoPrice);
          nextPromo = candidate < nextPrice ? candidate : null;
        } else if (typeof p.promoPrice === 'number' && p.promoPrice >= nextPrice) {
          nextPromo = null;
        }
        return { ...p, price: nextPrice, promoPrice: nextPromo, updatedAt: now };
      }),
    }));
    pushToast(
      `Preços reajustados em ${percent > 0 ? '+' : ''}${percent}% (${updatedCount} ${updatedCount === 1 ? 'item' : 'itens'}).`
    );
  };

  const handleUpdateOrderDetails = (
    orderId: string,
    patch: { paymentMethod: PaymentMethod; notes?: string }
  ) => {
    updateDb((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId
          ? { ...o, paymentMethod: patch.paymentMethod, notes: patch.notes, updatedAt: new Date().toISOString() }
          : o
      ),
    }));
    pushToast('Detalhes do pedido atualizados.');
  };

  const handleSaveProduct = (product: Product, isNew: boolean) => {
    updateDb((prev) => ({
      ...prev,
      products: isNew
        ? [product, ...prev.products]
        : prev.products.map((p) => (p.id === product.id ? product : p)),
    }));
    pushToast(isNew ? `"${product.name}" adicionado ao catálogo.` : `"${product.name}" atualizado.`);
  };

  const handleDuplicateProduct = (product: Product) => {
    const now = new Date().toISOString();
    const copy: Product = {
      ...product,
      id: generateId(product.kind === 'service' ? 'serv' : 'prod'),
      name: `${product.name} (cópia)`,
      extras: product.extras.map((e) => ({ ...e, id: generateId('ext') })),
      createdAt: now,
      updatedAt: now,
    };
    updateDb((prev) => ({ ...prev, products: [copy, ...prev.products] }));
    pushToast(`Item duplicado: "${copy.name}".`);
  };

  const handleDeleteProduct = (id: string) => {
    updateDb((prev) => ({ ...prev, products: prev.products.filter((p) => p.id !== id) }));
    pushToast('Item removido do catálogo.', 'info');
  };

  const handleSaveCategory = (cat: Category, isNew: boolean) => {
    updateDb((prev) => ({
      ...prev,
      categories: isNew
        ? [...prev.categories, cat]
        : prev.categories.map((c) => (c.id === cat.id ? cat : c)),
    }));
    pushToast(isNew ? `Categoria "${cat.name}" criada.` : `Categoria "${cat.name}" atualizada.`);
  };

  const handleMoveCategory = (id: string, dir: -1 | 1) => {
    updateDb((prev) => {
      const sorted = [...prev.categories].sort((a, b) => a.order - b.order);
      const idx = sorted.findIndex((c) => c.id === id);
      const swapIdx = idx + dir;
      if (idx < 0 || swapIdx < 0 || swapIdx >= sorted.length) return prev;
      [sorted[idx], sorted[swapIdx]] = [sorted[swapIdx], sorted[idx]];
      return {
        ...prev,
        categories: sorted.map((c, i) => ({ ...c, order: i + 1 })),
      };
    });
  };

  const handleDeleteCategory = (id: string) => {
    const current = dbRef.current;
    if (!current || current.categories.length <= 1) {
      pushToast('Mantenha pelo menos uma categoria cadastrada.', 'error');
      return;
    }
    updateDb((prev) => {
      const remaining = prev.categories.filter((c) => c.id !== id);
      if (remaining.length === 0) return prev;
      const fallbackCatId = remaining[0].id;
      return {
        ...prev,
        categories: remaining,
        products: prev.products.map((p) => (p.categoryId === id ? { ...p, categoryId: fallbackCatId } : p)),
      };
    });
    pushToast('Categoria removida. Itens movidos para a primeira categoria.', 'info');
  };

  const handleUpdateOrderStatus = (orderId: string, status: OrderStatus) => {
    updateDb((prev) => ({
      ...prev,
      orders: prev.orders.map((o) =>
        o.id === orderId ? { ...o, status, updatedAt: new Date().toISOString() } : o
      ),
    }));
    pushToast('Status do pedido atualizado.');
  };

  const handleCreateManualOrder = (payload: {
    customerName: string;
    type: OrderType;
    tableNumber?: number;
    deliveryAddress?: string;
    paymentMethod: PaymentMethod;
    items: CartItem[];
    deliveryFee: number;
    notes?: string;
  }) => {
    const now = new Date().toISOString();
    const subtotal =
      Math.round(
        payload.items.reduce((s, i) => s + getCartItemUnitTotal(i) * i.quantity, 0) * 100
      ) / 100;
    const deliveryFee = Math.round(Math.max(0, payload.deliveryFee) * 100) / 100;
    updateDb((prev) => {
      const serviceFee =
        payload.type === 'mesa' && prev.settings.serviceFeePercent > 0
          ? Math.round(subtotal * (prev.settings.serviceFeePercent / 100) * 100) / 100
          : 0;
      const total = Math.round((subtotal + deliveryFee + serviceFee) * 100) / 100;
      const order: Order = {
        id: generateId('ord'),
        code: prev.nextOrderCode,
        customerName: payload.customerName,
        type: payload.type,
        tableNumber: payload.tableNumber,
        deliveryAddress: payload.deliveryAddress,
        paymentMethod: payload.paymentMethod,
        items: payload.items,
        subtotal,
        deliveryFee,
        serviceFee,
        discount: 0,
        total,
        status: 'recebido',
        notes: payload.notes,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...prev,
        nextOrderCode: prev.nextOrderCode + 1,
        orders: [order, ...prev.orders],
        tables:
          payload.type === 'mesa' && payload.tableNumber
            ? prev.tables.map((t) =>
                t.number === payload.tableNumber ? { ...t, status: 'ocupada' } : t
              )
            : prev.tables,
      };
    });
    pushToast('Pedido manual registrado.');
  };

  const handleSetTableCount = (count: number) => {
    const safe = Math.max(0, Math.min(100, count));
    updateDb((prev) => {
      const byNumber = new Map<number, TableItem>();
      prev.tables.forEach((t) => byNumber.set(t.number, t));
      const nextTables: TableItem[] = Array.from({ length: safe }, (_, idx) => {
        const number = idx + 1;
        return (
          byNumber.get(number) || {
            id: `table_${number}`,
            number,
            label: 'Atendimento',
            capacity: 4,
            status: 'livre',
          }
        );
      });
      return { ...prev, tables: nextTables };
    });
    pushToast(`Total de unidades atualizado para ${safe}.`);
  };

  const handleUpdateTable = (table: TableItem) => {
    const unitLabel = dbRef.current?.settings.labels.tableUnitLabel || 'Mesa';
    updateDb((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => (t.id === table.id ? table : t)),
    }));
    pushToast(`${unitLabel} ${table.number} atualizada.`);
  };

  const handleCloseTableAccount = (tableNumber: number) => {
    const unitLabel = dbRef.current?.settings.labels.tableUnitLabel || 'Mesa';
    const now = new Date().toISOString();
    updateDb((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => (t.number === tableNumber ? { ...t, status: 'livre' } : t)),
      orders: prev.orders.map((o) =>
        o.type === 'mesa' &&
        o.tableNumber === tableNumber &&
        o.status !== 'cancelado' &&
        o.status !== 'entregue'
          ? { ...o, status: 'entregue', updatedAt: now }
          : o
      ),
      waiterCalls: prev.waiterCalls.map((c) =>
        c.tableNumber === tableNumber ? { ...c, resolved: true } : c
      ),
    }));
    pushToast(`Conta de ${unitLabel} ${tableNumber} fechada e liberada.`);
  };

  const handleSaveSettings = (settings: StoreSettings) => {
    applyBrandTheme(settings.theme);
    updateDb((prev) => ({ ...prev, settings }));
    pushToast('Personalização e regras salvas com sucesso.');
  };

  const handleApplyNichePack = (nicheId: Exclude<NichePresetId, 'personalizado'>) => {
    const pack = getNicheStarterPack(nicheId);
    updateDb((prev) => {
      const nextSettings = buildSettingsForNiche(prev.settings, nicheId, { keepBrandName: false });
      applyBrandTheme(nextSettings.theme);
      return {
        ...prev,
        settings: nextSettings,
        categories: pack.categories,
        products: pack.products,
        coupons: pack.coupons,
        tables: buildTablesForNiche(pack.tableCount, pack.tableAreaLabel),
      };
    });
    setCart([]);
    pushToast('Modelo completo do nicho carregado com capa, banners e catálogo!');
  };

  const handleCompleteSetupWizard = (payload: {
    settings: StoreSettings;
    applyNicheCatalog: Exclude<NichePresetId, 'personalizado'> | null;
    adminAccountPatch?: { firstName: string; lastName: string; pin: string };
  }) => {
    applyBrandTheme(payload.settings.theme);
    updateDb((prev) => {
      const pack = payload.applyNicheCatalog ? getNicheStarterPack(payload.applyNicheCatalog) : null;
      const nextUsers =
        payload.adminAccountPatch && currentUser
          ? prev.users.map((u) =>
              u.id === currentUser.id
                ? {
                    ...u,
                    firstName: payload.adminAccountPatch!.firstName,
                    lastName: payload.adminAccountPatch!.lastName,
                    pin: payload.adminAccountPatch!.pin,
                  }
                : u
            )
          : prev.users;

      return {
        ...prev,
        settings: payload.settings,
        users: nextUsers,
        ...(pack
          ? {
              categories: pack.categories,
              products: pack.products,
              coupons: pack.coupons,
              tables: buildTablesForNiche(pack.tableCount, pack.tableAreaLabel),
            }
          : {}),
      };
    });
    if (payload.applyNicheCatalog) {
      setCart([]);
    }
    pushToast('Configuração concluída! Seu aplicativo está pronto para uso.');
  };

  const handleExportBackup = () => {
    if (!db) return;
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = slugifyFileName(db.settings.appName || db.settings.name);
    a.download = `backup-${slug}-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    pushToast('Backup exportado com sucesso.');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = validateImportedDatabase(JSON.parse(text));
      if (!parsed) {
        pushToast('Arquivo de backup inválido.', 'error');
        return;
      }
      await saveDatabase(parsed);
      applyBrandTheme(parsed.settings.theme);
      dbRef.current = parsed;
      setDb(parsed);
      if (!sessionUserId || !parsed.users.some((u) => u.id === sessionUserId)) {
        const fallbackAdmin = parsed.users.find((u) => u.role === 'admin') || null;
        setSessionUserId(fallbackAdmin?.id || null);
        saveSessionUser(fallbackAdmin);
      }
      pushToast('Backup restaurado com sucesso!');
    } catch {
      pushToast('Não foi possível ler o arquivo selecionado.', 'error');
    }
  };

  const handleResetDemo = async () => {
    const seed = createSeedDatabase();
    await saveDatabase(seed);
    applyBrandTheme(seed.settings.theme);
    dbRef.current = seed;
    setDb(seed);
    setCart([]);
    const fallbackAdmin = seed.users.find((u) => u.role === 'admin') || null;
    if (!sessionUserId || !seed.users.some((u) => u.id === sessionUserId)) {
      setSessionUserId(fallbackAdmin?.id || null);
      saveSessionUser(fallbackAdmin);
    }
    pushToast('Configurações e dados iniciais restaurados.');
  };

  if (!db) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas p-6">
        <p className="text-sm font-medium text-ink-muted">Carregando aplicativo...</p>
      </div>
    );
  }

  const activeCallsCount = db.waiterCalls.filter((c) => !c.resolved).length;
  const pendingOrdersCount = db.orders.filter((o) => o.status === 'recebido').length;
  const selectedCategoryName = selectedProduct
    ? db.categories.find((c) => c.id === selectedProduct.categoryId)?.name || db.settings.labels.catalogLabel
    : '';
  const effectiveIsOpen = isStoreCurrentlyOpen(db.settings, new Date(clockTick));
  const validUrlTableNumber =
    urlTableNumber && db.tables.some((t) => t.number === urlTableNumber) ? urlTableNumber : null;

  const appDisplayName = db.settings.appName.trim() || db.settings.name;
  const showHeaderLogo = Boolean(
    db.settings.showLogoInHeader && db.settings.logoImageUrl && !headerLogoFailed
  );
  const websiteHref = normalizeExternalUrl(db.settings.website);
  const instagramHandle = db.settings.instagram.trim().replace(/^@/, '');
  const instagramHref = instagramHandle ? `https://instagram.com/${instagramHandle}` : '';

  return (
    <div className="flex min-h-screen flex-col bg-canvas text-ink">
      {/* Strict 3-zone top bar */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 border-b border-line bg-surface/95 backdrop-blur-md">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand mark (optional header logo + app name) */}
          <button
            type="button"
            onClick={() => setView('menu')}
            className="inline-flex items-center gap-2.5 font-display text-lg sm:text-xl font-bold tracking-tight text-ink hover:text-brand transition-colors whitespace-nowrap shrink-0 max-w-[200px] sm:max-w-xs cursor-pointer"
          >
            {showHeaderLogo && (
              <img
                src={db.settings.logoImageUrl}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setHeaderLogoFailed(true)}
                className="h-8 w-8 rounded-lg object-cover border border-line bg-surface shrink-0"
              />
            )}
            <span className="truncate">{appDisplayName}</span>
          </button>

          {/* Zone 2: Concise single-line text nav links (desktop) */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-ink-muted"
          >
            <button
              type="button"
              onClick={() => setView('menu')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'menu' ? 'text-ink font-semibold' : 'hover:text-ink'
              }`}
            >
              {db.settings.labels.catalogLabel}
            </button>
            <button
              type="button"
              onClick={() => setView('orders')}
              className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === 'orders' ? 'text-ink font-semibold' : 'hover:text-ink'
              }`}
            >
              {db.settings.labels.ordersLabel}
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => setView('admin')}
                className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'admin' ? 'text-brand font-semibold' : 'hover:text-ink'
                }`}
              >
                Painel admin
                {pendingOrdersCount + activeCallsCount > 0
                  ? ` (${pendingOrdersCount + activeCallsCount})`
                  : ''}
              </button>
            )}
            <PWAInstallButton variant="link" label="Instalar app" appName={appDisplayName} />
            {currentUser ? (
              <button
                type="button"
                onClick={() => setAccountSheetOpen(true)}
                className="hover:text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {currentUser.firstName}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthMessage(undefined);
                  setAuthReturnToCart(false);
                  setAuthOpen(true);
                }}
                className="hover:text-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Entrar
              </button>
            )}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className={`inline-flex h-10 items-center gap-2 rounded-xl px-4 text-xs sm:text-sm font-semibold transition-all duration-150 active:scale-[0.97] whitespace-nowrap shrink-0 cursor-pointer ${
                cartCount > 0
                  ? 'bg-brand text-brand-fg hover:bg-brand-hover active:bg-brand-active'
                  : 'bg-ink text-surface hover:opacity-90'
              }`}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">
                {cartCount > 0
                  ? `${db.settings.labels.cartLabel} (${cartCount}) · ${formatBRL(cartSubtotal)}`
                  : db.settings.labels.cartLabel}
              </span>
            </button>
          </div>
        </div>
      </header>

      {/* Main content */}
      <div className="flex-1 pb-20 md:pb-6">
        {view === 'menu' && (
          <CustomerMenuView
            settings={db.settings}
            storeOpen={effectiveIsOpen}
            tablesCount={db.tables.length}
            categories={db.categories}
            products={db.products}
            cart={cart}
            activeTableNumber={validUrlTableNumber}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={(product) => addToCart(product, 1, [], '')}
            onOpenWaiterCall={() => setWaiterOpen(true)}
          />
        )}

        {view === 'orders' && (
          <CustomerOrdersView
            currentUser={currentUser}
            orders={db.orders}
            settings={db.settings}
            onOpenAuth={() => {
              setAuthMessage(undefined);
              setAuthReturnToCart(false);
              setAuthOpen(true);
            }}
            onReorder={handleReorder}
            onBackToMenu={() => setView('menu')}
          />
        )}

        {view === 'admin' && isAdmin && currentUser && (
          <AdminPanel
            db={db}
            storeOpen={effectiveIsOpen}
            currentUser={currentUser}
            onViewAsCustomer={() => setView('menu')}
            onPreviewSplash={handlePreviewSplash}
            onApplyNichePack={handleApplyNichePack}
            onCompleteSetupWizard={handleCompleteSetupWizard}
            onToggleStoreOpen={() =>
              updateDb((prev) => ({
                ...prev,
                settings: { ...prev.settings, isOpen: !prev.settings.isOpen },
              }))
            }
            onSaveProduct={handleSaveProduct}
            onDuplicateProduct={handleDuplicateProduct}
            onToggleProductAvailable={(id) =>
              updateDb((prev) => ({
                ...prev,
                products: prev.products.map((p) =>
                  p.id === id ? { ...p, available: !p.available, updatedAt: new Date().toISOString() } : p
                ),
              }))
            }
            onToggleProductFeatured={(id) =>
              updateDb((prev) => ({
                ...prev,
                products: prev.products.map((p) =>
                  p.id === id ? { ...p, featured: !p.featured, updatedAt: new Date().toISOString() } : p
                ),
              }))
            }
            onDeleteProduct={handleDeleteProduct}
            onBulkAdjustPrices={handleBulkAdjustPrices}
            onSaveCategory={handleSaveCategory}
            onMoveCategory={handleMoveCategory}
            onDeleteCategory={handleDeleteCategory}
            onUpdateOrderStatus={handleUpdateOrderStatus}
            onUpdateOrderDetails={handleUpdateOrderDetails}
            onDeleteOrder={(id) => {
              updateDb((prev) => ({ ...prev, orders: prev.orders.filter((o) => o.id !== id) }));
              pushToast('Pedido excluído.', 'info');
            }}
            onPrintOrder={handlePrintOrder}
            onCreateManualOrder={handleCreateManualOrder}
            onSetTableCount={handleSetTableCount}
            onUpdateTable={handleUpdateTable}
            onCloseTableAccount={handleCloseTableAccount}
            onPrintAllQRs={handlePrintAllQRs}
            onResolveCall={(callId) => {
              updateDb((prev) => ({
                ...prev,
                waiterCalls: prev.waiterCalls.map((c) =>
                  c.id === callId ? { ...c, resolved: true } : c
                ),
              }));
              pushToast('Chamado marcado como atendido.');
            }}
            onSaveCoupon={(coupon, isNew) => {
              updateDb((prev) => ({
                ...prev,
                coupons: isNew
                  ? [coupon, ...prev.coupons]
                  : prev.coupons.map((c) => (c.id === coupon.id ? coupon : c)),
              }));
              pushToast(`Cupom ${coupon.code} salvo.`);
            }}
            onToggleCoupon={(id) =>
              updateDb((prev) => ({
                ...prev,
                coupons: prev.coupons.map((c) => (c.id === id ? { ...c, active: !c.active } : c)),
              }))
            }
            onDeleteCoupon={(id) => {
              updateDb((prev) => ({ ...prev, coupons: prev.coupons.filter((c) => c.id !== id) }));
              pushToast('Cupom removido.', 'info');
            }}
            onAddUser={(user) => {
              updateDb((prev) => ({ ...prev, users: [...prev.users, user] }));
              pushToast(`Usuário ${user.firstName} ${user.lastName} cadastrado.`);
            }}
            onToggleUserRole={(userId) => {
              const current = dbRef.current;
              if (!current) return;
              const target = current.users.find((u) => u.id === userId);
              if (!target) return;
              const admins = current.users.filter((u) => u.role === 'admin').length;
              if (target.role === 'admin' && admins <= 1) {
                pushToast('É necessário manter pelo menos um administrador ativo.', 'error');
                return;
              }
              updateDb((prev) => ({
                ...prev,
                users: prev.users.map((u) =>
                  u.id === userId ? { ...u, role: u.role === 'admin' ? 'customer' : 'admin' } : u
                ),
              }));
              pushToast('Perfil de acesso atualizado.');
            }}
            onResetUserPin={(userId, newPin) => {
              updateDb((prev) => ({
                ...prev,
                users: prev.users.map((u) => (u.id === userId ? { ...u, pin: newPin } : u)),
              }));
              pushToast('Senha de 4 dígitos atualizada.');
            }}
            onDeleteUser={(userId) => {
              updateDb((prev) => ({
                ...prev,
                users: prev.users.filter((u) => u.id !== userId),
              }));
              pushToast('Usuário removido.', 'info');
            }}
            onSaveSettings={handleSaveSettings}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onResetDemo={handleResetDemo}
          />
        )}
      </div>

      {/* White-label footer (100% buyer's own brand) */}
      <footer className="hidden md:block border-t border-line bg-surface">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 lg:px-8 py-5 text-xs text-ink-muted">
          <p className="truncate">
            <strong className="font-semibold text-ink">{db.settings.name}</strong>
            {db.settings.tagline.trim() ? ` · ${db.settings.tagline}` : ''}
          </p>
          <div className="flex items-center gap-5">
            {websiteHref && (
              <a
                href={websiteHref}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ink transition-colors"
              >
                {db.settings.website.replace(/^https?:\/\//i, '')}
              </a>
            )}
            {instagramHref && (
              <a
                href={instagramHref}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-ink transition-colors"
              >
                @{instagramHandle}
              </a>
            )}
            <PWAInstallButton
              variant="link"
              label="Salvar no celular"
              appName={appDisplayName}
              className="text-xs"
            />
          </div>
        </div>
      </footer>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Navegação inferior"
        className="fixed bottom-0 left-0 right-0 z-30 md:hidden border-t border-line bg-surface/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-14 items-center">
          <button
            type="button"
            onClick={() => setView('menu')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full px-1 cursor-pointer ${
              view === 'menu' ? 'text-brand' : 'text-ink-muted'
            }`}
          >
            <Store className="h-5 w-5" />
            <span className="text-[11px] font-medium truncate max-w-[78px]">
              {db.settings.labels.catalogLabel}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setView('orders')}
            className={`flex flex-col items-center justify-center gap-0.5 h-full px-1 cursor-pointer ${
              view === 'orders' ? 'text-brand' : 'text-ink-muted'
            }`}
          >
            <ClipboardList className="h-5 w-5" />
            <span className="text-[11px] font-medium truncate max-w-[78px]">
              {db.settings.labels.ordersLabel}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 h-full px-1 text-ink-muted cursor-pointer"
          >
            <ShoppingBag className={`h-5 w-5 ${cartCount > 0 ? 'text-brand' : ''}`} />
            <span className="text-[10.5px] leading-tight whitespace-nowrap font-medium tabular-nums truncate max-w-[82px]">
              {cartCount > 0
                ? `${db.settings.labels.cartLabel} (${cartCount})`
                : db.settings.labels.cartLabel}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!currentUser) {
                setAuthMessage(undefined);
                setAuthReturnToCart(false);
                setAuthOpen(true);
              } else {
                setAccountSheetOpen(true);
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 h-full px-1 cursor-pointer ${
              view === 'admin' ? 'text-brand' : 'text-ink-muted'
            }`}
          >
            {isAdmin ? <ShieldCheck className="h-5 w-5" /> : <UserRound className="h-5 w-5" />}
            <span className="text-[11px] font-medium truncate max-w-[70px]">
              {!currentUser ? 'Entrar' : isAdmin ? 'Admin' : currentUser.firstName}
            </span>
          </button>
        </div>
      </nav>

      {/* Account sheet */}
      {accountSheetOpen && currentUser && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 animate-fade-in"
          onClick={() => setAccountSheetOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-sm rounded-t-3xl sm:rounded-2xl bg-surface p-6 pb-8 sm:pb-6 shadow-xl animate-slide-up space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-ink">
                  {currentUser.firstName} {currentUser.lastName}
                </h2>
                <p className="text-xs text-ink-muted">
                  {isAdmin ? 'Administrador' : 'Cliente'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAccountSheetOpen(false)}
                aria-label="Fechar"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setView('admin');
                    setAccountSheetOpen(false);
                  }}
                  className="flex h-11 w-full items-center gap-2.5 rounded-xl bg-brand px-4 text-sm font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Abrir painel do administrador
                </button>
              )}
              <PWAInstallButton variant="card" appName={appDisplayName} />
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sair da conta
              </button>
            </div>

            <p className="pt-2 border-t border-surface-muted text-center text-xs text-ink-muted">
              {db.settings.name}
            </p>
          </div>
        </div>
      )}

      {/* Modals & Drawers */}
      <ProductDetailModal
        product={selectedProduct}
        categoryName={selectedCategoryName}
        storeOpen={effectiveIsOpen}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={addToCart}
      />

      <CartDrawer
        open={cartOpen}
        items={cart}
        products={db.products}
        settings={db.settings}
        storeOpen={effectiveIsOpen}
        tables={db.tables}
        coupons={db.coupons}
        currentUser={currentUser}
        initialTableNumber={validUrlTableNumber}
        onClose={() => setCartOpen(false)}
        onUpdateQty={updateCartQty}
        onRemoveItem={removeCartItem}
        onClearCart={clearCart}
        onRequireAuth={(msg) => {
          setCartOpen(false);
          setAuthMessage(msg);
          setAuthReturnToCart(true);
          setAuthOpen(true);
        }}
        onPlaceOrder={handlePlaceOrder}
        onGoToOrders={() => setView('orders')}
      />

      <AuthModal
        open={authOpen}
        users={db.users}
        contextMessage={authMessage}
        onClose={() => {
          setAuthOpen(false);
          setAuthMessage(undefined);
          setAuthReturnToCart(false);
        }}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />

      <WaiterCallModal
        open={waiterOpen}
        tables={db.tables}
        initialTableNumber={validUrlTableNumber}
        unitLabel={db.settings.labels.tableUnitLabel}
        titleLabel={db.settings.labels.waiterCallLabel}
        onClose={() => setWaiterOpen(false)}
        onSend={handleSendWaiterCall}
      />

      <SplashScreen
        settings={splashPreviewSettings || db.settings}
        visible={splashVisible}
        onFinish={handleFinishSplash}
      />

      <PrintableTicket order={printOrder} settings={db.settings} />
      {isAdmin && view === 'admin' && (
        <PrintableTablesQR
          tables={db.tables}
          storeName={db.settings.name}
          unitLabel={db.settings.labels.tableUnitLabel}
          catalogLabel={db.settings.labels.catalogLabel}
        />
      )}

      {/* Real offline banner */}
      {!isOnline && (
        <div className="fixed bottom-18 md:bottom-4 left-4 z-40 flex items-center gap-2 rounded-xl bg-[#B45309] px-3.5 py-2 text-xs font-semibold text-white shadow-lg">
          <WifiOff className="h-3.5 w-3.5" />
          Sem conexão · Usando dados salvos no aparelho
        </div>
      )}

      {/* Toast stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed bottom-20 md:bottom-5 right-4 z-50 flex flex-col gap-2 max-w-xs"
        >
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`pointer-events-auto flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold shadow-lg animate-slide-up ${
                t.type === 'error'
                  ? 'bg-[#991B1B] text-white'
                  : t.type === 'info'
                  ? 'bg-ink text-surface'
                  : 'bg-herb text-white'
              }`}
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
