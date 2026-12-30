import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  ClipboardList,
  FileDown,
  FolderKanban,
  LayoutDashboard,
  LayoutGrid,
  Palette,
  Settings,
  Sparkles,
  Tag,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import type {
  AdminTab,
  AppDatabase,
  CartItem,
  Category,
  Coupon,
  NichePresetId,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  Product,
  StoreSettings,
  TableItem,
  User,
} from '../../types';
import {
  formatBRL,
  formatTime,
  getCartItemUnitTotal,
  ORDER_STATUS_META,
  ORDER_TYPE_LABEL,
} from '../../utils/format';
import { downloadAdminManualPdf } from '../../utils/adminManualPdf';
import { AdminBrandingTab } from './AdminBrandingTab';
import { AdminCategoriesTab, AdminCouponsTab, AdminUsersTab } from './AdminCategoriesCouponsUsers';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminProductsTab } from './AdminProductsTab';
import { AdminSettingsTab } from './AdminSettingsTab';
import { AdminTablesTab } from './AdminTablesTab';
import { SetupWizardModal } from './SetupWizardModal';

interface AdminPanelProps {
  db: AppDatabase;
  currentUser: User;
  storeOpen: boolean;
  onViewAsCustomer: () => void;
  onToggleStoreOpen: () => void;
  onSaveProduct: (product: Product, isNew: boolean) => void;
  onDuplicateProduct: (product: Product) => void;
  onToggleProductAvailable: (id: string) => void;
  onToggleProductFeatured: (id: string) => void;
  onDeleteProduct: (id: string) => void;
  onBulkAdjustPrices: (categoryId: string, percent: number, includePromo: boolean) => void;
  onSaveCategory: (cat: Category, isNew: boolean) => void;
  onMoveCategory: (id: string, dir: -1 | 1) => void;
  onDeleteCategory: (id: string) => void;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => void;
  onUpdateOrderDetails: (orderId: string, patch: { paymentMethod: PaymentMethod; notes?: string }) => void;
  onDeleteOrder: (orderId: string) => void;
  onPrintOrder: (order: Order) => void;
  onCreateManualOrder: (payload: {
    customerName: string;
    type: OrderType;
    tableNumber?: number;
    deliveryAddress?: string;
    paymentMethod: PaymentMethod;
    items: CartItem[];
    deliveryFee: number;
    notes?: string;
  }) => void;
  onSetTableCount: (count: number) => void;
  onUpdateTable: (table: TableItem) => void;
  onCloseTableAccount: (tableNumber: number) => void;
  onResolveCall: (callId: string) => void;
  onPrintAllQRs: () => void;
  onSaveCoupon: (coupon: Coupon, isNew: boolean) => void;
  onToggleCoupon: (id: string) => void;
  onDeleteCoupon: (id: string) => void;
  onAddUser: (user: User) => void;
  onToggleUserRole: (userId: string) => void;
  onResetUserPin: (userId: string, newPin: string) => void;
  onDeleteUser: (userId: string) => void;
  onSaveSettings: (settings: StoreSettings) => void;
  onPreviewSplash: (previewSettings: StoreSettings) => void;
  onApplyNichePack: (nicheId: Exclude<NichePresetId, 'personalizado'>) => void;
  onCompleteSetupWizard: (payload: {
    settings: StoreSettings;
    applyNicheCatalog: Exclude<NichePresetId, 'personalizado'> | null;
    adminAccountPatch?: { firstName: string; lastName: string; pin: string };
  }) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetDemo: () => void;
}

const NAV_ITEMS: Array<{ id: AdminTab; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'overview', label: 'Visão geral', Icon: LayoutDashboard },
  { id: 'branding', label: 'Personalizar', Icon: Palette },
  { id: 'orders', label: 'Pedidos', Icon: ClipboardList },
  { id: 'products', label: 'Catálogo', Icon: UtensilsCrossed },
  { id: 'categories', label: 'Categorias', Icon: FolderKanban },
  { id: 'tables', label: 'Unidades e QR', Icon: LayoutGrid },
  { id: 'coupons', label: 'Cupons', Icon: Tag },
  { id: 'users', label: 'Usuários', Icon: Users },
  { id: 'settings', label: 'Regras e contatos', Icon: Settings },
];

export const AdminPanel: React.FC<AdminPanelProps> = (props) => {
  const { db, currentUser, storeOpen: effectiveOpen, onViewAsCustomer, onToggleStoreOpen } = props;
  const [tab, setTab] = useState<AdminTab>('overview');
  const [kpiPeriod, setKpiPeriod] = useState<'all' | 'today' | '7d'>('all');
  const [wizardOpen, setWizardOpen] = useState(false);

  const activeOrders = useMemo(
    () =>
      db.orders
        .filter((o) => o.status === 'recebido' || o.status === 'preparo' || o.status === 'pronto')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [db.orders]
  );

  const periodOrders = useMemo(() => {
    if (kpiPeriod === 'all') return db.orders;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const cutoff = kpiPeriod === 'today' ? startOfToday : startOfToday - 6 * 86_400_000;
    return db.orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
  }, [db.orders, kpiPeriod]);

  const validOrders = useMemo(
    () => periodOrders.filter((o) => o.status !== 'cancelado'),
    [periodOrders]
  );
  const totalRevenue = useMemo(() => validOrders.reduce((s, o) => s + o.total, 0), [validOrders]);
  const avgTicket = validOrders.length > 0 ? totalRevenue / validOrders.length : 0;
  const occupiedTables = db.tables.filter((t) => t.status === 'ocupada' || t.status === 'conta').length;
  const pendingCalls = db.waiterCalls.filter((c) => !c.resolved);

  const topItems = useMemo(() => {
    const counts = new Map<string, { id: string; name: string; qty: number; revenue: number }>();
    validOrders.forEach((o) => {
      o.items.forEach((item) => {
        const key = item.productId || item.name;
        const curr = counts.get(key) || { id: key, name: item.name, qty: 0, revenue: 0 };
        curr.qty += item.quantity;
        curr.revenue += getCartItemUnitTotal(item) * item.quantity;
        counts.set(key, curr);
      });
    });
    return Array.from(counts.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [validOrders]);

  return (
    <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-6">
      {/* Admin header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-line pb-5 mb-6">
        <div>
          <p className="text-xs font-medium text-ink-muted">
            Painel administrativo · {currentUser.firstName} {currentUser.lastName}
          </p>
          <h1 className="font-display text-2xl font-bold text-ink">{db.settings.name}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-3.5 text-xs font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Configuração guiada
          </button>
          <button
            type="button"
            onClick={() => downloadAdminManualPdf(db.settings)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            <FileDown className="h-3.5 w-3.5 text-brand" />
            Manual PDF
          </button>
          <button
            type="button"
            onClick={onToggleStoreOpen}
            className={`h-10 rounded-xl border px-3.5 text-xs font-semibold transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap ${
              effectiveOpen
                ? 'border-herb/35 bg-herb-tint text-herb'
                : 'border-[#991B1B]/35 bg-[#FEF2F2] text-[#991B1B]'
            }`}
          >
            {db.settings.isOpen
              ? effectiveOpen
                ? 'Aberto · Fechar'
                : 'Fora do horário · Pausar'
              : 'Fechado · Abrir'}
          </button>
          <button
            type="button"
            onClick={onViewAsCustomer}
            className="h-10 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            Ver como cliente
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[230px_1fr] items-start">
        {/* Mobile horizontal tabs / Desktop sidebar */}
        <aside aria-label="Menu do administrador" className="lg:sticky lg:top-20">
          <nav className="flex lg:flex-col gap-1 overflow-x-auto no-scrollbar pb-1 lg:pb-0">
            {NAV_ITEMS.map(({ id, label, Icon }) => {
              const active = tab === id;
              const badge =
                id === 'orders' && activeOrders.length > 0
                  ? activeOrders.length
                  : id === 'tables' && pendingCalls.length > 0
                  ? pendingCalls.length
                  : null;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex h-10 items-center justify-between gap-2.5 rounded-xl px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-ink text-surface'
                      : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    {label}
                  </span>
                  {badge !== null && (
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        active ? 'text-surface/90' : 'text-brand'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block mt-6 rounded-2xl border border-line bg-surface p-4 space-y-2.5">
            <p className="text-xs font-bold text-ink">Sua marca no aplicativo</p>
            <p className="text-xs text-ink-muted leading-relaxed">
              Troque logo no cabeçalho, paleta de cores, capa, banners e tela de carregamento quando quiser.
            </p>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => setWizardOpen(true)}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Assistente 5 passos
              </button>
              <button
                type="button"
                onClick={() => setTab('branding')}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                <Palette className="h-3.5 w-3.5" />
                Personalizar marca
              </button>
              <button
                type="button"
                onClick={() => downloadAdminManualPdf(db.settings)}
                className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                <FileDown className="h-3.5 w-3.5 text-brand" />
                Baixar Manual PDF
              </button>
            </div>
          </div>
        </aside>

        {/* Main tab viewport */}
        <main className="min-w-0">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#52524E]">
                  {db.settings.openingHours}
                </p>
                <div className="flex items-center gap-1 rounded-xl bg-[#F1F1EC] p-1">
                  {(
                    [
                      ['today', 'Hoje'],
                      ['7d', '7 dias'],
                      ['all', 'Tudo'],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setKpiPeriod(val)}
                      className={`h-7 rounded-lg px-3 text-xs font-semibold cursor-pointer ${
                        kpiPeriod === val ? 'bg-white text-[#171717] shadow-xs' : 'text-[#52524E]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4 KPI cards */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                  <p className="text-xs font-medium text-ink-muted">
                    {kpiPeriod === 'today' ? 'Faturamento hoje' : kpiPeriod === '7d' ? 'Faturamento (7d)' : 'Faturamento total'}
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
                    {formatBRL(totalRevenue)}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted tabular-nums">
                    {validOrders.length} pedidos válidos
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                  <p className="text-xs font-medium text-ink-muted">Pedidos em andamento</p>
                  <p className="mt-2 font-display text-2xl font-bold text-brand tabular-nums">
                    {activeOrders.length}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted tabular-nums">
                    {db.orders.filter((o) => o.status === 'recebido').length} aguardando aceite
                  </p>
                </div>
                <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                  <p className="text-xs font-medium text-ink-muted">Ticket médio</p>
                  <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
                    {formatBRL(avgTicket)}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">Por pedido válido</p>
                </div>
                <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
                  <p className="text-xs font-medium text-ink-muted">
                    {db.settings.labels.tableUnitLabel}s em uso
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-ink tabular-nums">
                    {occupiedTables} / {db.tables.length}
                  </p>
                  <p className="mt-1 text-xs text-ink-muted tabular-nums">
                    {db.tables.length - occupiedTables} livres/reservadas
                  </p>
                </div>
              </div>

              {/* Service calls alert */}
              {pendingCalls.length > 0 && (
                <div className="rounded-2xl border border-brand/40 bg-brand-tint p-4 space-y-2">
                  <p className="flex items-center gap-2 text-xs font-bold text-brand">
                    <BellRing className="h-4 w-4" />
                    Chamados abertos ({pendingCalls.length})
                  </p>
                  {pendingCalls.map((call) => (
                    <div
                      key={call.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-3.5 py-2 text-sm text-ink"
                    >
                      <span>
                        <strong>{db.settings.labels.tableUnitLabel} {call.tableNumber}</strong> ·{' '}
                        {call.reason === 'conta' ? 'Solicitou fechamento' : 'Chamou atendente'} · {formatTime(call.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() => props.onResolveCall(call.id)}
                        className="h-8 rounded-lg bg-herb px-3 text-xs font-semibold text-white cursor-pointer"
                      >
                        Marcar atendido
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                {/* Active orders */}
                <section className="xl:col-span-2 rounded-2xl border border-line bg-surface p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-ink">Fila de pedidos</h2>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                    >
                      Ver todos
                    </button>
                  </div>

                  {activeOrders.length === 0 ? (
                    <p className="py-8 text-center text-sm text-ink-muted">
                      Nenhum pedido pendente no momento.
                    </p>
                  ) : (
                    <div className="divide-y divide-surface-muted">
                      {activeOrders.slice(0, 6).map((order) => {
                        const meta = ORDER_STATUS_META[order.status];
                        return (
                          <div key={order.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink">
                                <span className="font-mono">#{order.code}</span> · {order.customerName}
                              </p>
                              <p className="text-xs text-ink-muted tabular-nums">
                                {order.type === 'mesa'
                                  ? `${db.settings.labels.tableUnitLabel} ${order.tableNumber}`
                                  : ORDER_TYPE_LABEL[order.type]}{' '}
                                · {formatTime(order.createdAt)} ·{' '}
                                <span className={`font-semibold ${meta.colorClass}`}>{meta.shortLabel}</span>
                              </p>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="text-sm font-bold tabular-nums text-ink">
                                {formatBRL(order.total)}
                              </span>
                              {meta.next && (
                                <button
                                  type="button"
                                  onClick={() => props.onUpdateOrderStatus(order.id, meta.next!)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg bg-brand px-3 text-xs font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer"
                                >
                                  {meta.nextLabel}
                                  <ArrowRight className="h-3 w-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>

                {/* Top sellers */}
                <section className="rounded-2xl border border-line bg-surface p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-ink">Mais vendidos</h2>
                    <button
                      type="button"
                      onClick={() => setTab('products')}
                      className="text-xs font-semibold text-brand hover:underline cursor-pointer"
                    >
                      Catálogo
                    </button>
                  </div>
                  {topItems.length === 0 ? (
                    <p className="py-8 text-center text-sm text-ink-muted">Sem vendas registradas.</p>
                  ) : (
                    <div className="divide-y divide-surface-muted">
                      {topItems.map((item, idx) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                          <span className="truncate text-ink">
                            <span className="mr-1.5 font-mono text-xs text-ink-muted">0{idx + 1}.</span>
                            {item.name}
                          </span>
                          <span className="text-xs font-semibold tabular-nums text-ink-muted shrink-0">
                            {item.qty}x · {formatBRL(item.revenue)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            </div>
          )}

          {tab === 'branding' && (
            <AdminBrandingTab
              db={db}
              onSaveSettings={props.onSaveSettings}
              onPreviewSplash={props.onPreviewSplash}
              onOpenWizard={() => setWizardOpen(true)}
              onApplyNichePack={props.onApplyNichePack}
            />
          )}

          {tab === 'orders' && (
            <AdminOrdersTab
              orders={db.orders}
              products={db.products}
              tables={db.tables}
              settings={db.settings}
              onUpdateStatus={props.onUpdateOrderStatus}
              onUpdateOrderDetails={props.onUpdateOrderDetails}
              onDeleteOrder={props.onDeleteOrder}
              onPrintOrder={props.onPrintOrder}
              onCreateManualOrder={props.onCreateManualOrder}
            />
          )}

          {tab === 'products' && (
            <AdminProductsTab
              products={db.products}
              categories={db.categories}
              onSaveProduct={props.onSaveProduct}
              onDuplicateProduct={props.onDuplicateProduct}
              onToggleAvailable={props.onToggleProductAvailable}
              onToggleFeatured={props.onToggleProductFeatured}
              onDeleteProduct={props.onDeleteProduct}
              onBulkAdjustPrices={props.onBulkAdjustPrices}
            />
          )}

          {tab === 'categories' && (
            <AdminCategoriesTab
              categories={db.categories}
              products={db.products}
              onSaveCategory={props.onSaveCategory}
              onMoveCategory={props.onMoveCategory}
              onDeleteCategory={props.onDeleteCategory}
            />
          )}

          {tab === 'tables' && (
            <AdminTablesTab
              tables={db.tables}
              orders={db.orders}
              waiterCalls={db.waiterCalls}
              storeName={db.settings.name}
              unitLabel={db.settings.labels.tableUnitLabel}
              onSetTableCount={props.onSetTableCount}
              onUpdateTable={props.onUpdateTable}
              onCloseTableAccount={props.onCloseTableAccount}
              onResolveCall={props.onResolveCall}
              onPrintAllQRs={props.onPrintAllQRs}
            />
          )}

          {tab === 'coupons' && (
            <AdminCouponsTab
              coupons={db.coupons}
              onSaveCoupon={props.onSaveCoupon}
              onToggleCoupon={props.onToggleCoupon}
              onDeleteCoupon={props.onDeleteCoupon}
            />
          )}

          {tab === 'users' && (
            <AdminUsersTab
              users={db.users}
              orders={db.orders}
              currentUser={currentUser}
              onAddUser={props.onAddUser}
              onToggleRole={props.onToggleUserRole}
              onResetPin={props.onResetUserPin}
              onDeleteUser={props.onDeleteUser}
            />
          )}

          {tab === 'settings' && (
            <AdminSettingsTab
              db={db}
              onSaveSettings={props.onSaveSettings}
              onExportBackup={props.onExportBackup}
              onImportBackup={props.onImportBackup}
              onResetDemo={props.onResetDemo}
            />
          )}
        </main>
      </div>

      <SetupWizardModal
        open={wizardOpen}
        db={db}
        currentUser={currentUser}
        onClose={() => setWizardOpen(false)}
        onPreviewSplash={props.onPreviewSplash}
        onComplete={props.onCompleteSetupWizard}
      />
    </div>
  );
};
