import React, { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import type { CartItem, OrderType, PaymentMethod, Product, StoreSettings, TableItem } from '../../types';
import { formatBRL, generateId, getEffectivePrice, PAYMENT_LABEL } from '../../utils/format';

interface AdminManualOrderModalProps {
  open: boolean;
  products: Product[];
  tables: TableItem[];
  settings: StoreSettings;
  onClose: () => void;
  onCreate: (payload: {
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

export const AdminManualOrderModal: React.FC<AdminManualOrderModalProps> = ({
  open,
  products,
  tables,
  settings,
  onClose,
  onCreate,
}) => {
  const { labels, businessRules } = settings;
  const [customerName, setCustomerName] = useState('');
  const [type, setType] = useState<OrderType>(
    tables.length > 0 && settings.acceptDineIn ? 'mesa' : settings.acceptPickup ? 'retirada' : 'entrega'
  );
  const [tableNumber, setTableNumber] = useState<number>(tables[0]?.number || 1);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('dinheiro');
  const [notes, setNotes] = useState('');
  const [itemSearch, setItemSearch] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [error, setError] = useState('');

  useEffect(() => {
    if (tables.length > 0 && !tables.some((t) => t.number === tableNumber)) {
      setTableNumber(tables[0].number);
    } else if (tables.length === 0 && type === 'mesa') {
      setType('retirada');
    }
  }, [tables, tableNumber, type]);

  if (!open) return null;

  const availableProducts = products.filter((p) => p.available);
  const visibleProducts = itemSearch.trim()
    ? availableProducts.filter((p) =>
        p.name.toLowerCase().includes(itemSearch.trim().toLowerCase())
      )
    : availableProducts;

  const adjust = (id: string, delta: number) => {
    setQuantities((prev) => {
      const next = Math.max(0, (prev[id] || 0) + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: next };
    });
  };

  const selectedEntries = availableProducts.filter((p) => (quantities[p.id] || 0) > 0);
  const subtotal = Math.round(
    selectedEntries.reduce((s, p) => s + getEffectivePrice(p) * quantities[p.id], 0) * 100
  ) / 100;
  const freeDeliveryQualified =
    type === 'entrega' &&
    businessRules.freeDeliveryAbove > 0 &&
    subtotal >= businessRules.freeDeliveryAbove;
  const deliveryFee = type === 'entrega' ? (freeDeliveryQualified ? 0 : settings.deliveryFee) : 0;
  const serviceFee =
    type === 'mesa' && settings.serviceFeePercent > 0
      ? Math.round(subtotal * (settings.serviceFeePercent / 100) * 100) / 100
      : 0;
  const total = Math.round((subtotal + deliveryFee + serviceFee) * 100) / 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (selectedEntries.length === 0) {
      setError('Selecione pelo menos um item do catálogo.');
      return;
    }
    if (type === 'mesa' && !tables.some((t) => t.number === tableNumber)) {
      setError(`Cadastre ao menos um(a) ${labels.tableUnitLabel.toLowerCase()} ou escolha outra modalidade.`);
      return;
    }
    if (type === 'entrega' && deliveryAddress.trim().length < 5) {
      setError(`Informe o endereço de ${labels.deliveryLabel.toLowerCase()}.`);
      return;
    }
    const items: CartItem[] = selectedEntries.map((p) => ({
      id: generateId('ci'),
      productId: p.id,
      name: p.name,
      imageUrl: p.imageUrl,
      unitPrice: getEffectivePrice(p),
      quantity: quantities[p.id],
      selectedExtras: [],
      notes: '',
    }));
    onCreate({
      customerName:
        customerName.trim() || (type === 'mesa' ? `${labels.tableUnitLabel} ${tableNumber}` : 'Cliente atendimento'),
      type,
      tableNumber: type === 'mesa' ? tableNumber : undefined,
      deliveryAddress: type === 'entrega' ? deliveryAddress.trim() : undefined,
      paymentMethod,
      items,
      deliveryFee,
      notes: notes.trim() || undefined,
    });
    setCustomerName('');
    setQuantities({});
    setItemSearch('');
    setNotes('');
    setDeliveryAddress('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-surface shadow-xl animate-slide-up max-h-[92vh]"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 className="font-display text-lg font-bold text-ink">Lançar pedido manual</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Nome do cliente</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Ex: José (ou deixe vazio)"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Modalidade</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as OrderType)}
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              >
                {tables.length > 0 && <option value="mesa">{labels.dineInLabel}</option>}
                <option value="retirada">{labels.pickupLabel}</option>
                <option value="entrega">{labels.deliveryLabel}</option>
              </select>
            </div>
            {type === 'mesa' && (
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">{labels.tableUnitLabel}</label>
                <select
                  value={tableNumber}
                  onChange={(e) => setTableNumber(Number(e.target.value))}
                  className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                >
                  {tables.map((t) => (
                    <option key={t.id} value={t.number}>
                      {labels.tableUnitLabel} {t.number} · {t.label}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {type === 'entrega' && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-muted mb-1">Endereço</label>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Rua, número e bairro"
                  className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Pagamento</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              >
                {(['dinheiro', 'pix', 'cartao'] as PaymentMethod[]).map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_LABEL[m]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="border-t border-line pt-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink-muted">Selecione os itens</p>
              <input
                type="search"
                value={itemSearch}
                onChange={(e) => setItemSearch(e.target.value)}
                placeholder="Filtrar item..."
                className="h-8 w-44 rounded-lg border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div className="max-h-60 overflow-y-auto divide-y divide-surface-muted rounded-xl border border-line px-3">
              {visibleProducts.length === 0 ? (
                <p className="py-6 text-center text-xs text-ink-muted">
                  {availableProducts.length === 0
                    ? 'Nenhum item disponível no catálogo.'
                    : 'Nenhum item encontrado para essa busca.'}
                </p>
              ) : (
                visibleProducts.map((p) => {
                  const qty = quantities[p.id] || 0;
                  return (
                    <div key={p.id} className="flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-ink truncate">{p.name}</p>
                        <p className="text-xs text-ink-muted tabular-nums">{formatBRL(getEffectivePrice(p))}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => adjust(p.id, -1)}
                          disabled={qty === 0}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink disabled:opacity-30 hover:bg-surface-muted cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-6 text-center text-xs font-semibold tabular-nums text-ink">{qty}</span>
                        <button
                          type="button"
                          onClick={() => adjust(p.id, 1)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-ink-muted mb-1">Observação (opcional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Preferências, horário, referências..."
              className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-medium text-[#991B1B]">{error}</p>}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line px-6 py-4 pb-safe">
          <div>
            <p className="text-xs text-ink-muted">
              Total
              {serviceFee > 0 ? ` (incl. serviço ${formatBRL(serviceFee)})` : ''}
              {deliveryFee > 0 ? ` (incl. ${labels.deliveryLabel.toLowerCase()} ${formatBRL(deliveryFee)})` : ''}
            </p>
            <p className="text-base font-bold text-ink tabular-nums">{formatBRL(total)}</p>
          </div>
          <button
            type="submit"
            className="h-11 rounded-xl bg-brand px-6 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
          >
            Registrar pedido
          </button>
        </div>
      </form>
    </div>
  );
};
