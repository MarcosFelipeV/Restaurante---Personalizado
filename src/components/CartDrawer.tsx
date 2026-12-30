import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  MessageCircle,
  Minus,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CartItem,
  Coupon,
  Order,
  OrderType,
  PaymentMethod,
  Product,
  StoreSettings,
  TableItem,
  User,
} from '../types';
import {
  buildWhatsAppOrderText,
  calculateCouponDiscount,
  formatBRL,
  getCartItemUnitTotal,
  getCartSubtotal,
  getWhatsAppHref,
  parseBRLInput,
  PAYMENT_LABEL,
} from '../utils/format';
import { FoodImage } from './FoodImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  settings: StoreSettings;
  storeOpen: boolean;
  tables: TableItem[];
  coupons: Coupon[];
  currentUser: User | null;
  initialTableNumber?: number | null;
  onClose: () => void;
  onUpdateQty: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearCart: () => void;
  onRequireAuth: (message: string) => void;
  onPlaceOrder: (payload: {
    customerName?: string;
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
  }) => Order;
  onGoToOrders: () => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  products,
  settings,
  storeOpen,
  tables,
  coupons,
  currentUser,
  initialTableNumber,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onRequireAuth,
  onPlaceOrder,
  onGoToOrders,
}) => {
  const { labels, businessRules } = settings;

  const defaultType: OrderType =
    settings.acceptDineIn && tables.length > 0
      ? 'mesa'
      : settings.acceptPickup
      ? 'retirada'
      : 'entrega';

  const enabledPayments: PaymentMethod[] = [
    ...(businessRules.acceptPix ? (['pix'] as const) : []),
    ...(businessRules.acceptCard ? (['cartao'] as const) : []),
    ...(businessRules.acceptCash ? (['dinheiro'] as const) : []),
  ];

  const [orderType, setOrderType] = useState<OrderType>(initialTableNumber ? 'mesa' : defaultType);
  const [tableNumber, setTableNumber] = useState<number>(initialTableNumber || tables[0]?.number || 1);
  const [guestName, setGuestName] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(enabledPayments[0] || 'pix');
  const [changeFor, setChangeFor] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState<string | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);

  useEffect(() => {
    if (initialTableNumber && tables.some((t) => t.number === initialTableNumber)) {
      setOrderType('mesa');
      setTableNumber(initialTableNumber);
    }
  }, [initialTableNumber, tables]);

  useEffect(() => {
    if (tables.length > 0 && !tables.some((t) => t.number === tableNumber)) {
      setTableNumber(tables[0].number);
    }
  }, [tables, tableNumber]);

  const availableTypes: OrderType[] = [
    ...(settings.acceptDineIn && tables.length > 0 ? (['mesa'] as const) : []),
    ...(settings.acceptPickup ? (['retirada'] as const) : []),
    ...(settings.acceptDelivery ? (['entrega'] as const) : []),
  ];

  useEffect(() => {
    if (availableTypes.length > 0 && !availableTypes.includes(orderType)) {
      setOrderType(availableTypes[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.acceptDineIn, settings.acceptPickup, settings.acceptDelivery, tables.length, orderType]);

  useEffect(() => {
    if (enabledPayments.length > 0 && !enabledPayments.includes(paymentMethod)) {
      setPaymentMethod(enabledPayments[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessRules.acceptPix, businessRules.acceptCard, businessRules.acceptCash, paymentMethod]);

  useEffect(() => {
    if (open) {
      setError('');
    }
  }, [open]);

  useEffect(() => {
    if (items.length === 0) {
      setAppliedCouponCode(null);
      setCouponFeedback(null);
    }
  }, [items.length]);

  if (!open) return null;

  const unavailableCartItems = items.filter((item) => {
    const live = products.find((p) => p.id === item.productId);
    return !live || !live.available;
  });

  const appliedCoupon =
    businessRules.enableCoupons && appliedCouponCode
      ? coupons.find((c) => c.code.toUpperCase() === appliedCouponCode && c.active) || null
      : null;

  const subtotal = getCartSubtotal(items);
  const couponEligible = !appliedCoupon || (appliedCoupon.active && subtotal >= appliedCoupon.minOrder);
  const freeDeliveryQualified =
    orderType === 'entrega' &&
    businessRules.freeDeliveryAbove > 0 &&
    subtotal >= businessRules.freeDeliveryAbove;
  const deliveryFee =
    orderType === 'entrega' ? (freeDeliveryQualified ? 0 : settings.deliveryFee) : 0;
  const serviceFee =
    orderType === 'mesa' && settings.serviceFeePercent > 0
      ? Math.round(subtotal * (settings.serviceFeePercent / 100) * 100) / 100
      : 0;
  const discount = couponEligible ? calculateCouponDiscount(subtotal, appliedCoupon) : 0;
  const total = Math.max(0, Math.round((subtotal + deliveryFee + serviceFee - discount) * 100) / 100);

  const getOrderTypeLabel = (t: OrderType) =>
    t === 'mesa' ? labels.dineInLabel : t === 'retirada' ? labels.pickupLabel : labels.deliveryLabel;

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      setAppliedCouponCode(null);
      setCouponFeedback(null);
      return;
    }
    const found = coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!found) {
      setAppliedCouponCode(null);
      setCouponFeedback({ ok: false, text: 'Cupom inválido ou inativo.' });
      return;
    }
    if (subtotal < found.minOrder) {
      setAppliedCouponCode(null);
      setCouponFeedback({
        ok: false,
        text: `Pedido mínimo de ${formatBRL(found.minOrder)} para este cupom.`,
      });
      return;
    }
    setAppliedCouponCode(found.code.toUpperCase());
    setCouponFeedback({ ok: true, text: `Cupom ${found.code} aplicado.` });
  };

  const handleCopyPix = async () => {
    if (!settings.pixKey) return;
    try {
      await navigator.clipboard.writeText(settings.pixKey);
      setCopiedPix(true);
      setTimeout(() => setCopiedPix(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmit = () => {
    setError('');
    if (!storeOpen) {
      setError(`${settings.name} está fechado para novos pedidos no momento.`);
      return;
    }
    if (availableTypes.length === 0) {
      setError('Nenhuma modalidade de atendimento está ativa no momento.');
      return;
    }
    if (enabledPayments.length === 0) {
      setError('Nenhuma forma de pagamento está ativa no momento.');
      return;
    }
    if (items.length === 0) return;
    if (unavailableCartItems.length > 0) {
      setError('Remova os itens indisponíveis antes de confirmar.');
      return;
    }

    if (!currentUser && businessRules.requireLoginToOrder) {
      onRequireAuth('Entre ou crie sua conta em segundos (2 nomes + 4 dígitos) para confirmar.');
      return;
    }
    if (!currentUser && !businessRules.requireLoginToOrder && guestName.trim().length < 2) {
      setError('Informe seu nome para identificar o pedido.');
      return;
    }

    if (orderType === 'mesa' && !tables.some((t) => t.number === tableNumber)) {
      setError(`Selecione uma opção válida de ${labels.tableUnitLabel.toLowerCase()}.`);
      return;
    }

    if (orderType === 'entrega') {
      if (subtotal < settings.minDeliveryOrder) {
        setError(`O valor mínimo para ${labels.deliveryLabel.toLowerCase()} é ${formatBRL(settings.minDeliveryOrder)}.`);
        return;
      }
      if (deliveryAddress.trim().length < 6) {
        setError('Informe o endereço completo (rua, número e bairro/referência).');
        return;
      }
    }

    let parsedChange: number | null = null;
    if (paymentMethod === 'dinheiro' && changeFor.trim()) {
      const normalized = parseBRLInput(changeFor);
      if (Number.isNaN(normalized) || normalized < total) {
        setError(`O valor para troco deve ser maior ou igual a ${formatBRL(total)}.`);
        return;
      }
      parsedChange = normalized;
    }

    const created = onPlaceOrder({
      customerName: currentUser
        ? `${currentUser.firstName} ${currentUser.lastName}`
        : guestName.trim(),
      type: orderType,
      tableNumber: orderType === 'mesa' ? tableNumber : undefined,
      deliveryAddress: orderType === 'entrega' ? deliveryAddress.trim() : undefined,
      paymentMethod,
      changeFor: parsedChange,
      couponCode: appliedCoupon && discount > 0 ? appliedCoupon.code : undefined,
      discount,
      deliveryFee,
      serviceFee,
      notes: businessRules.enableOrderNotes && orderNotes.trim() ? orderNotes.trim() : undefined,
    });

    setConfirmedOrder(created);
    setAppliedCouponCode(null);
    setCouponInput('');
    setCouponFeedback(null);
    setOrderNotes('');
    setChangeFor('');
  };

  const handleCloseDrawer = () => {
    setConfirmedOrder(null);
    onClose();
  };

  const whatsappContact = settings.whatsapp.trim() || settings.phone.trim();

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 animate-fade-in"
      onClick={handleCloseDrawer}
      role="dialog"
      aria-modal="true"
      aria-label={labels.cartLabel}
    >
      <div
        className="flex h-full w-full max-w-md flex-col bg-surface shadow-2xl animate-slide-in-right"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">
              {confirmedOrder ? `Pedido #${confirmedOrder.code}` : labels.cartLabel}
            </h2>
            {!confirmedOrder && items.length > 0 && (
              <p className="text-xs text-ink-muted tabular-nums">
                {items.reduce((s, i) => s + i.quantity, 0)}{' '}
                {items.reduce((s, i) => s + i.quantity, 0) === 1 ? 'item' : 'itens'}
                {settings.estimatedTime.trim() ? ` · Tempo médio ${settings.estimatedTime}` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label={`Fechar ${labels.cartLabel}`}
            className="flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Confirmed state */}
        {confirmedOrder ? (
          <div className="flex flex-1 flex-col justify-between overflow-y-auto p-6">
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center pt-4">
                <CheckCircle2 className="h-12 w-12 text-herb" />
                <h3 className="mt-3 font-display text-2xl font-bold text-ink">
                  Pedido confirmado
                </h3>
                <p className="mt-1 text-sm text-ink-muted">
                  Código <span className="font-mono font-semibold text-ink">#{confirmedOrder.code}</span> ·{' '}
                  {confirmedOrder.type === 'mesa'
                    ? `${labels.tableUnitLabel} ${confirmedOrder.tableNumber}`
                    : getOrderTypeLabel(confirmedOrder.type)}
                </p>
                {settings.orderConfirmationMessage.trim() && (
                  <p className="mt-2 text-xs text-ink-muted leading-relaxed max-w-xs">
                    {settings.orderConfirmationMessage}
                  </p>
                )}
              </div>

              {confirmedOrder.paymentMethod === 'pix' && settings.pixKey && (
                <div className="rounded-xl border border-line bg-canvas p-4 space-y-2">
                  <p className="text-xs font-semibold text-ink">Chave Pix para pagamento</p>
                  <p className="font-mono text-xs text-ink-muted break-all">{settings.pixKey}</p>
                  {settings.pixHolder && (
                    <p className="text-xs text-ink-muted">Titular: {settings.pixHolder}</p>
                  )}
                  <button
                    type="button"
                    onClick={handleCopyPix}
                    className="mt-1 inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer"
                  >
                    {copiedPix ? <Check className="h-3.5 w-3.5 text-herb" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedPix ? 'Chave copiada' : 'Copiar chave Pix'}
                  </button>
                </div>
              )}

              <div className="border-t border-line pt-4 space-y-2">
                {confirmedOrder.items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-2 text-sm">
                    <span className="text-ink">
                      {item.quantity}x {item.name}
                    </span>
                    <span className="tabular-nums text-ink-muted shrink-0">
                      {formatBRL(getCartItemUnitTotal(item) * item.quantity)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between border-t border-line pt-2.5 text-base font-bold text-ink">
                  <span>Total</span>
                  <span className="tabular-nums">{formatBRL(confirmedOrder.total)}</span>
                </div>
                <p className="text-xs text-ink-muted">
                  Pagamento: {PAYMENT_LABEL[confirmedOrder.paymentMethod]}
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-2.5 pb-safe">
              {businessRules.enableWhatsAppCheckout && whatsappContact && (
                <a
                  href={getWhatsAppHref(whatsappContact, buildWhatsAppOrderText(confirmedOrder, settings))}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-herb text-sm font-semibold text-white hover:opacity-90 active:scale-[0.98] transition-all"
                >
                  <MessageCircle className="h-4 w-4" />
                  Enviar resumo no WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                  onGoToOrders();
                }}
                className="flex h-12 w-full items-center justify-center rounded-xl bg-ink text-sm font-semibold text-surface hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
              >
                Acompanhar em {labels.ordersLabel}
              </button>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
            <ShoppingBag className="h-10 w-10 text-ink-muted/50" />
            <h3 className="mt-3 font-display text-lg font-bold text-ink">
              {labels.cartLabel} vazio
            </h3>
            <p className="mt-1 text-sm text-ink-muted max-w-xs">
              Explore as opções em {labels.catalogLabel.toLowerCase()} e adicione os itens desejados.
            </p>
            <button
              type="button"
              onClick={handleCloseDrawer}
              className="mt-5 h-11 rounded-xl bg-brand px-6 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
            >
              Ver {labels.catalogLabel.toLowerCase()}
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
              {/* Items list */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-ink-muted">Itens escolhidos</span>
                  <button
                    type="button"
                    onClick={onClearCart}
                    className="text-xs font-medium text-ink-muted hover:text-[#991B1B] transition-colors cursor-pointer"
                  >
                    Limpar {labels.cartLabel.toLowerCase()}
                  </button>
                </div>
                <div className="divide-y divide-surface-muted">
                  {items.map((item) => {
                    const unit = getCartItemUnitTotal(item);
                    const liveProd = products.find((p) => p.id === item.productId);
                    const isItemUnavailable = !liveProd || !liveProd.available;
                    return (
                      <div key={item.id} className={`flex gap-3 py-3.5 ${isItemUnavailable ? 'opacity-65' : ''}`}>
                        <FoodImage
                          src={item.imageUrl}
                          alt={item.name}
                          compact
                          className="h-16 w-16 shrink-0 rounded-xl"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-ink leading-snug">
                              {item.name}
                            </p>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.id)}
                              aria-label={`Remover ${item.name}`}
                              className="p-1 text-ink-muted hover:text-[#991B1B] transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                          {isItemUnavailable && (
                            <p className="mt-0.5 text-xs font-semibold text-[#991B1B]">
                              Item indisponível no momento — remova para continuar.
                            </p>
                          )}
                          {item.selectedExtras.length > 0 && (
                            <p className="mt-0.5 text-xs text-ink-muted">
                              + {item.selectedExtras.map((e) => e.name).join(', ')}
                            </p>
                          )}
                          {item.notes && (
                            <p className="mt-0.5 text-xs text-ink-muted italic">“{item.notes}”</p>
                          )}
                          <div className="mt-2.5 flex items-center justify-between gap-2">
                            <div className="flex items-center rounded-lg border border-line bg-canvas">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.id, -1)}
                                aria-label="Diminuir"
                                className="flex h-8 w-8 items-center justify-center text-ink hover:bg-surface-muted rounded-l-lg cursor-pointer"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-7 text-center text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.id, 1)}
                                aria-label="Aumentar"
                                className="flex h-8 w-8 items-center justify-center text-ink hover:bg-surface-muted rounded-r-lg cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <span className="text-sm font-semibold text-ink tabular-nums">
                              {formatBRL(unit * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Guest name when login is optional */}
              {!currentUser && !businessRules.requireLoginToOrder && (
                <div className="border-t border-line pt-4">
                  <label htmlFor="cart-guest-name" className="block text-xs font-semibold text-ink-muted mb-1.5">
                    Seu nome para identificação
                  </label>
                  <input
                    id="cart-guest-name"
                    type="text"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Ex: Ana Souza"
                    className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
              )}

              {/* Order Type */}
              {availableTypes.length === 0 ? (
                <div className="rounded-xl bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B]">
                  Nenhuma modalidade de atendimento está ativa no momento.
                </div>
              ) : (
                <div className="border-t border-line pt-4 space-y-3">
                  <span className="block text-xs font-semibold text-ink-muted">Modalidade de atendimento</span>
                  <div
                    className={`grid gap-1.5 rounded-xl bg-surface-muted p-1 ${
                      availableTypes.length === 1
                        ? 'grid-cols-1'
                        : availableTypes.length === 2
                        ? 'grid-cols-2'
                        : 'grid-cols-3'
                    }`}
                  >
                    {availableTypes.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setOrderType(t)}
                        className={`h-10 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap px-2 truncate ${
                          orderType === t
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {getOrderTypeLabel(t)}
                      </button>
                    ))}
                  </div>

                  {orderType === 'mesa' && (
                    <div>
                      <label htmlFor="cart-table-select" className="block text-xs font-medium text-ink-muted mb-1.5">
                        Selecionar {labels.tableUnitLabel.toLowerCase()}
                      </label>
                      <select
                        id="cart-table-select"
                        value={tableNumber}
                        onChange={(e) => setTableNumber(Number(e.target.value))}
                        className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
                      >
                        {tables.map((t) => (
                          <option key={t.id} value={t.number}>
                            {labels.tableUnitLabel} {t.number} · {t.label} ({t.capacity} lugares)
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {orderType === 'entrega' && (
                    <div>
                      <label htmlFor="cart-address" className="block text-xs font-medium text-ink-muted mb-1.5">
                        Endereço de {labels.deliveryLabel.toLowerCase()}
                      </label>
                      <input
                        id="cart-address"
                        type="text"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        placeholder="Rua, número, bairro e complemento"
                        className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                      />
                      <p className="mt-1 text-xs text-ink-muted">
                        {freeDeliveryQualified
                          ? `${labels.deliveryLabel} grátis aplicado!`
                          : settings.deliveryFee > 0
                          ? `Taxa: ${formatBRL(settings.deliveryFee)}`
                          : `${labels.deliveryLabel} grátis`}
                        {settings.minDeliveryOrder > 0 && ` · Mínimo: ${formatBRL(settings.minDeliveryOrder)}`}
                      </p>
                      {!freeDeliveryQualified &&
                        businessRules.freeDeliveryAbove > 0 &&
                        settings.deliveryFee > 0 && (
                          <p className="mt-0.5 text-xs font-medium text-herb">
                            Faltam {formatBRL(Math.max(0, businessRules.freeDeliveryAbove - subtotal))} para ganhar {labels.deliveryLabel.toLowerCase()} grátis.
                          </p>
                        )}
                    </div>
                  )}
                </div>
              )}

              {/* Coupon */}
              {businessRules.enableCoupons && (
                <div className="border-t border-line pt-4">
                  <label htmlFor="cart-coupon" className="block text-xs font-semibold text-ink-muted mb-1.5">
                    Cupom de desconto
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted/70" />
                      <input
                        id="cart-coupon"
                        type="text"
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        placeholder="Digite o código"
                        className="h-10 w-full rounded-xl border border-line bg-canvas pl-9 pr-3 text-sm uppercase text-ink placeholder:normal-case placeholder:text-ink-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleApplyCoupon}
                      className="h-10 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer"
                    >
                      Aplicar
                    </button>
                  </div>
                  {(couponFeedback || (appliedCouponCode && !appliedCoupon)) && (
                    <p className={`mt-1.5 text-xs font-medium ${appliedCoupon && couponEligible ? 'text-herb' : 'text-[#991B1B]'}`}>
                      {appliedCouponCode && !appliedCoupon
                        ? 'Este cupom não está mais ativo.'
                        : appliedCoupon && !couponEligible
                        ? `Adicione mais ${formatBRL(appliedCoupon.minOrder - subtotal)} para usar o cupom ${appliedCoupon.code}.`
                        : couponFeedback?.text}
                    </p>
                  )}
                </div>
              )}

              {/* Payment */}
              <div className="border-t border-line pt-4 space-y-3">
                <span className="block text-xs font-semibold text-ink-muted">Forma de pagamento</span>
                {enabledPayments.length === 0 ? (
                  <p className="text-xs text-[#991B1B]">Nenhuma forma de pagamento habilitada.</p>
                ) : (
                  <div
                    className={`grid gap-1.5 rounded-xl bg-surface-muted p-1 ${
                      enabledPayments.length === 1
                        ? 'grid-cols-1'
                        : enabledPayments.length === 2
                        ? 'grid-cols-2'
                        : 'grid-cols-3'
                    }`}
                  >
                    {enabledPayments.map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`h-10 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                          paymentMethod === method
                            ? 'bg-surface text-ink shadow-xs'
                            : 'text-ink-muted hover:text-ink'
                        }`}
                      >
                        {PAYMENT_LABEL[method]}
                      </button>
                    ))}
                  </div>
                )}
                {paymentMethod === 'dinheiro' && enabledPayments.includes('dinheiro') && (
                  <div>
                    <label htmlFor="cart-change" className="block text-xs font-medium text-ink-muted mb-1.5">
                      Precisa de troco para quanto? (opcional)
                    </label>
                    <input
                      id="cart-change"
                      type="text"
                      inputMode="decimal"
                      value={changeFor}
                      onChange={(e) => setChangeFor(e.target.value)}
                      placeholder="Ex: 50,00"
                      className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* General notes */}
              {businessRules.enableOrderNotes && (
                <div className="border-t border-line pt-4">
                  <label htmlFor="cart-notes" className="block text-xs font-semibold text-ink-muted mb-1.5">
                    Observações gerais (opcional)
                  </label>
                  <input
                    id="cart-notes"
                    type="text"
                    value={orderNotes}
                    onChange={(e) => setOrderNotes(e.target.value)}
                    placeholder="Preferências, horário, referências..."
                    className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink placeholder:text-ink-muted/60 focus:border-brand focus:bg-surface focus:outline-none"
                  />
                </div>
              )}

              {/* Totals */}
              <div className="border-t border-line pt-4 space-y-1.5 text-sm">
                <div className="flex justify-between text-ink-muted">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatBRL(subtotal)}</span>
                </div>
                {orderType === 'entrega' && (
                  <div className="flex justify-between text-ink-muted">
                    <span>{labels.deliveryLabel}</span>
                    <span className={`tabular-nums ${freeDeliveryQualified ? 'text-herb font-medium' : ''}`}>
                      {deliveryFee > 0 ? formatBRL(deliveryFee) : 'Grátis'}
                    </span>
                  </div>
                )}
                {serviceFee > 0 && (
                  <div className="flex justify-between text-ink-muted">
                    <span>Serviço ({settings.serviceFeePercent}%)</span>
                    <span className="tabular-nums">{formatBRL(serviceFee)}</span>
                  </div>
                )}
                {discount > 0 && (
                  <div className="flex justify-between text-herb font-medium">
                    <span>Desconto ({appliedCoupon?.code})</span>
                    <span className="tabular-nums">- {formatBRL(discount)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-line text-base font-bold text-ink">
                  <span>Total</span>
                  <span className="tabular-nums">{formatBRL(total)}</span>
                </div>
              </div>

              {error && (
                <p className="rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]" role="alert">
                  {error}
                </p>
              )}
            </div>

            {/* Footer CTA */}
            <div className="border-t border-line bg-surface px-5 py-4 pb-safe">
              {!currentUser && businessRules.requireLoginToOrder && (
                <p className="mb-2 text-center text-xs text-ink-muted">
                  Você será identificado com apenas 2 nomes e senha de 4 dígitos.
                </p>
              )}
              <button
                type="button"
                onClick={handleSubmit}
                disabled={
                  !storeOpen ||
                  availableTypes.length === 0 ||
                  enabledPayments.length === 0 ||
                  unavailableCartItems.length > 0
                }
                className="flex h-12 w-full items-center justify-between rounded-xl bg-brand px-5 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] active:bg-brand-active disabled:opacity-45 transition-all cursor-pointer"
              >
                <span>
                  {currentUser || !businessRules.requireLoginToOrder
                    ? 'Confirmar pedido'
                    : 'Entrar e confirmar'}
                </span>
                <span className="tabular-nums">{formatBRL(total)}</span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
