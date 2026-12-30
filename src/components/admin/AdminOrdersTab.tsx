import React, { useMemo, useState } from 'react';
import { ArrowRight, Download, Pencil, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import type { CartItem, Order, OrderStatus, OrderType, PaymentMethod, Product, StoreSettings, TableItem } from '../../types';
import {
  exportOrdersCSV,
  formatBRL,
  formatDateTime,
  getCartItemUnitTotal,
  ORDER_STATUS_META,
  ORDER_TYPE_LABEL,
  PAYMENT_LABEL,
} from '../../utils/format';
import { AdminManualOrderModal } from './AdminManualOrderModal';

interface AdminOrdersTabProps {
  orders: Order[];
  products: Product[];
  tables: TableItem[];
  settings: StoreSettings;
  onUpdateStatus: (orderId: string, status: OrderStatus) => void;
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
}

type PeriodFilter = 'all' | 'today' | '7d';

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  orders,
  products,
  tables,
  settings,
  onUpdateStatus,
  onUpdateOrderDetails,
  onDeleteOrder,
  onPrintOrder,
  onCreateManualOrder,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [search, setSearch] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editPayment, setEditPayment] = useState<PaymentMethod>('pix');
  const [editNotes, setEditNotes] = useState('');

  const { labels } = settings;

  const periodFiltered = useMemo(() => {
    if (periodFilter === 'all') return orders;
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const cutoff = periodFilter === 'today' ? startOfToday : startOfToday - 6 * 86_400_000;
    return orders.filter((o) => new Date(o.createdAt).getTime() >= cutoff);
  }, [orders, periodFilter]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return periodFiltered
      .filter((o) => {
        if (statusFilter !== 'all' && o.status !== statusFilter) return false;
        if (q) {
          const unitHay = o.tableNumber
            ? `mesa ${o.tableNumber} ${labels.tableUnitLabel.toLowerCase()} ${o.tableNumber}`
            : '';
          const hay = `${o.code} ${o.customerName} ${unitHay} ${o.deliveryAddress || ''}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [periodFiltered, statusFilter, search, labels.tableUnitLabel]);

  const filteredRevenue = useMemo(
    () => filtered.filter((o) => o.status !== 'cancelado').reduce((sum, o) => sum + o.total, 0),
    [filtered]
  );

  const countByStatus = (s: OrderStatus) => periodFiltered.filter((o) => o.status === s).length;

  const startEdit = (order: Order) => {
    setEditingOrderId(order.id);
    setEditPayment(order.paymentMethod);
    setEditNotes(order.notes || '');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Pedidos</h2>
          <p className="text-xs text-ink-muted tabular-nums">
            {filtered.length} exibidos · {formatBRL(filteredRevenue)} válidos ·{' '}
            {countByStatus('recebido') + countByStatus('preparo') + countByStatus('pronto')} em andamento
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={filtered.length === 0}
            onClick={() => exportOrdersCSV(filtered, settings)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            onClick={() => setManualOpen(true)}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Novo pedido manual
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-1 rounded-xl bg-surface-muted p-1 overflow-x-auto no-scrollbar">
            {(
              [
                ['all', `Todos (${periodFiltered.length})`],
                ['recebido', `Recebidos (${countByStatus('recebido')})`],
                ['preparo', `Preparo (${countByStatus('preparo')})`],
                ['pronto', `Prontos (${countByStatus('pronto')})`],
                ['entregue', `Concluídos (${countByStatus('entregue')})`],
                ['cancelado', `Cancelados (${countByStatus('cancelado')})`],
              ] as const
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setStatusFilter(val)}
                className={`h-8 rounded-lg px-3 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  statusFilter === val
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={periodFilter}
              onChange={(e) => setPeriodFilter(e.target.value as PeriodFilter)}
              aria-label="Filtrar por período"
              className="h-10 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
            >
              <option value="all">Todo o histórico</option>
              <option value="today">Somente hoje</option>
              <option value="7d">Últimos 7 dias</option>
            </select>
            <div className="relative flex-1 lg:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted/70" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Buscar código, cliente ou ${labels.tableUnitLabel.toLowerCase()}...`}
                className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-ink focus:border-brand focus:outline-none"
              />
            </div>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface py-12 px-6 text-center">
          <p className="text-sm font-medium text-ink">Nenhum pedido neste filtro</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const isConfirming = confirmDeleteId === order.id;
            const isEditing = editingOrderId === order.id;

            return (
              <article key={order.id} className="rounded-2xl border border-line bg-surface p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-ink-muted tabular-nums">
                      <span className="font-mono font-bold text-ink">#{order.code}</span>
                      <span aria-hidden="true"> · </span>
                      {formatDateTime(order.createdAt)}
                      <span aria-hidden="true"> · </span>
                      <span className="font-medium text-ink">
                        {order.type === 'mesa'
                          ? `${labels.tableUnitLabel} ${order.tableNumber}`
                          : order.type === 'retirada'
                          ? labels.pickupLabel
                          : labels.deliveryLabel || ORDER_TYPE_LABEL[order.type]}
                      </span>
                    </p>
                    <h3 className="mt-0.5 text-base font-bold text-ink">{order.customerName}</h3>
                    {order.deliveryAddress && (
                      <p className="text-xs text-ink-muted">{order.deliveryAddress}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="text-base font-bold text-ink tabular-nums">{formatBRL(order.total)}</p>
                    <p className={`text-xs font-semibold ${meta.colorClass}`}>{meta.label}</p>
                  </div>
                </div>

                <div className="border-t border-surface-muted pt-3 space-y-1 text-sm">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-3">
                      <div className="min-w-0">
                        <span className="font-medium text-ink">
                          {item.quantity}x {item.name}
                        </span>
                        {item.selectedExtras.length > 0 && (
                          <p className="text-xs text-ink-muted">
                            + {item.selectedExtras.map((e) => e.name).join(', ')}
                          </p>
                        )}
                        {item.notes && <p className="text-xs text-ink-muted italic">Obs: {item.notes}</p>}
                      </div>
                      <span className="tabular-nums text-ink-muted shrink-0">
                        {formatBRL(getCartItemUnitTotal(item) * item.quantity)}
                      </span>
                    </div>
                  ))}

                  {isEditing ? (
                    <div className="mt-2 rounded-xl border border-line bg-canvas p-3 space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Forma de pagamento
                          </label>
                          <select
                            value={editPayment}
                            onChange={(e) => setEditPayment(e.target.value as PaymentMethod)}
                            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink"
                          >
                            {(['pix', 'cartao', 'dinheiro'] as PaymentMethod[]).map((m) => (
                              <option key={m} value={m}>
                                {PAYMENT_LABEL[m]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-ink-muted mb-1">
                            Observação geral
                          </label>
                          <input
                            type="text"
                            value={editNotes}
                            onChange={(e) => setEditNotes(e.target.value)}
                            placeholder="Ex: Pago na entrega"
                            className="h-9 w-full rounded-lg border border-line bg-surface px-2.5 text-xs text-ink"
                          />
                        </div>
                      </div>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingOrderId(null)}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                          Cancelar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateOrderDetails(order.id, {
                              paymentMethod: editPayment,
                              notes: editNotes.trim() || undefined,
                            });
                            setEditingOrderId(null);
                          }}
                          className="h-8 rounded-lg bg-ink px-3 text-xs font-semibold text-surface cursor-pointer"
                        >
                          Salvar detalhes
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="pt-1.5 text-xs text-ink-muted">
                        Pagamento: {PAYMENT_LABEL[order.paymentMethod]}
                        {order.paymentMethod === 'dinheiro' && order.changeFor
                          ? ` (troco para ${formatBRL(order.changeFor)})`
                          : ''}
                        {order.couponCode ? ` · Cupom ${order.couponCode} (-${formatBRL(order.discount)})` : ''}
                      </p>
                      {order.notes && <p className="text-xs text-ink-muted">Obs. geral: {order.notes}</p>}
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-surface-muted pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={order.status}
                      onChange={(e) => onUpdateStatus(order.id, e.target.value as OrderStatus)}
                      aria-label={`Alterar status do pedido ${order.code}`}
                      className="h-9 rounded-xl border border-line bg-canvas px-2.5 text-xs font-semibold text-ink focus:border-brand focus:outline-none"
                    >
                      {(['recebido', 'preparo', 'pronto', 'entregue', 'cancelado'] as OrderStatus[]).map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_META[st].shortLabel}
                        </option>
                      ))}
                    </select>
                    {meta.next && (
                      <button
                        type="button"
                        onClick={() => onUpdateStatus(order.id, meta.next!)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-3.5 text-xs font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
                      >
                        {meta.nextLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(order)}
                      title="Editar pagamento ou observação"
                      aria-label={`Editar pedido ${order.code}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onPrintOrder(order)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      Comanda
                    </button>
                    {isConfirming ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteOrder(order.id);
                            setConfirmDeleteId(null);
                          }}
                          className="h-9 rounded-xl bg-[#991B1B] px-2.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          Confirmar
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-9 rounded-xl border border-line px-2 text-xs text-ink cursor-pointer"
                        >
                          Não
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(order.id)}
                        aria-label={`Excluir pedido ${order.code}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-line bg-surface text-ink-muted hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <AdminManualOrderModal
        open={manualOpen}
        products={products}
        tables={tables}
        settings={settings}
        onClose={() => setManualOpen(false)}
        onCreate={onCreateManualOrder}
      />
    </div>
  );
};
