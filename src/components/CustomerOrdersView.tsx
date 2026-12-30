import React from 'react';
import { ClipboardList, MessageCircle, RotateCcw } from 'lucide-react';
import type { Order, OrderStatus, StoreSettings, User } from '../types';
import {
  buildWhatsAppOrderText,
  formatBRL,
  formatDateTime,
  getCartItemUnitTotal,
  getWhatsAppHref,
  ORDER_STATUS_META,
  ORDER_TYPE_LABEL,
  PAYMENT_LABEL,
} from '../utils/format';

interface CustomerOrdersViewProps {
  currentUser: User | null;
  orders: Order[];
  settings: StoreSettings;
  onOpenAuth: () => void;
  onReorder: (order: Order) => void;
  onBackToMenu: () => void;
}

const PROGRESS_STEPS: OrderStatus[] = ['recebido', 'preparo', 'pronto', 'entregue'];

export const CustomerOrdersView: React.FC<CustomerOrdersViewProps> = ({
  currentUser,
  orders,
  settings,
  onOpenAuth,
  onReorder,
  onBackToMenu,
}) => {
  if (!currentUser) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <ClipboardList className="mx-auto h-10 w-10 text-ink-muted/50" />
        <h1 className="mt-4 font-display text-2xl font-bold text-ink">
          Acompanhe em {settings.labels.ordersLabel}
        </h1>
        <p className="mt-2 text-sm text-ink-muted">
          Entre com seus 2 nomes e senha de 4 dígitos para acompanhar o andamento e seu histórico.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onOpenAuth}
            className="h-11 rounded-xl bg-brand px-6 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
          >
            Entrar ou criar conta
          </button>
          <button
            type="button"
            onClick={onBackToMenu}
            className="h-11 rounded-xl border border-line bg-surface px-5 text-sm font-semibold text-ink hover:bg-surface-muted transition-colors cursor-pointer"
          >
            Voltar para {settings.labels.catalogLabel.toLowerCase()}
          </button>
        </div>
      </div>
    );
  }

  const myOrders = orders
    .filter((o) => o.userId === currentUser.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-ink">
            {settings.labels.ordersLabel}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Olá, {currentUser.firstName}. Aqui está o andamento das suas solicitações.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToMenu}
          className="h-10 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer"
        >
          Ver {settings.labels.catalogLabel.toLowerCase()}
        </button>
      </div>

      {myOrders.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface py-16 px-6 text-center">
          <ClipboardList className="mx-auto h-9 w-9 text-ink-muted/50" />
          <h2 className="mt-3 font-display text-lg font-bold text-ink">Nenhum registro ainda</h2>
          <p className="mt-1 text-sm text-ink-muted">
            Quando você confirmar um pedido, ele aparecerá aqui com o status atualizado.
          </p>
          <button
            type="button"
            onClick={onBackToMenu}
            className="mt-5 h-10 rounded-xl bg-brand px-5 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
          >
            Explorar {settings.labels.catalogLabel.toLowerCase()}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {myOrders.map((order) => {
            const meta = ORDER_STATUS_META[order.status];
            const stepIndex = PROGRESS_STEPS.indexOf(order.status);

            return (
              <article
                key={order.id}
                className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-ink-muted tabular-nums">
                      <span className="font-mono font-semibold text-ink">#{order.code}</span>
                      <span aria-hidden="true"> · </span>
                      {formatDateTime(order.createdAt)}
                      <span aria-hidden="true"> · </span>
                      {order.type === 'mesa'
                        ? `${settings.labels.tableUnitLabel} ${order.tableNumber}`
                        : order.type === 'retirada'
                        ? settings.labels.pickupLabel
                        : settings.labels.deliveryLabel || ORDER_TYPE_LABEL[order.type]}
                    </p>
                    <p className={`mt-1 text-sm font-semibold ${meta.colorClass}`}>{meta.label}</p>
                  </div>
                  <p className="text-lg font-bold text-ink tabular-nums">
                    {formatBRL(order.total)}
                  </p>
                </div>

                {/* Step progress */}
                {order.status !== 'cancelado' && (
                  <div className="grid grid-cols-4 gap-2 pt-1">
                    {PROGRESS_STEPS.map((step, idx) => {
                      const reached = idx <= stepIndex;
                      return (
                        <div key={step} className="space-y-1.5">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              reached ? 'bg-brand' : 'bg-line'
                            }`}
                          />
                          <p
                            className={`text-[11px] font-medium truncate ${
                              reached ? 'text-ink' : 'text-ink-muted/60'
                            }`}
                          >
                            {ORDER_STATUS_META[step].shortLabel}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="border-t border-surface-muted pt-3 space-y-1.5">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between gap-3 text-sm">
                      <span className="text-ink">
                        {item.quantity}x {item.name}
                        {item.selectedExtras.length > 0 && (
                          <span className="text-xs text-ink-muted">
                            {' '}
                            (+ {item.selectedExtras.map((e) => e.name).join(', ')})
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums text-ink-muted shrink-0">
                        {formatBRL(getCartItemUnitTotal(item) * item.quantity)}
                      </span>
                    </div>
                  ))}
                  {order.deliveryAddress && (
                    <p className="pt-1 text-xs text-ink-muted">
                      {settings.labels.deliveryLabel}: {order.deliveryAddress}
                    </p>
                  )}
                  <p className="text-xs text-ink-muted">
                    Pagamento: {PAYMENT_LABEL[order.paymentMethod]}
                    {order.couponCode ? ` · Cupom ${order.couponCode}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 border-t border-surface-muted pt-3">
                  <button
                    type="button"
                    onClick={() => onReorder(order)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Pedir novamente
                  </button>
                  {(settings.whatsapp || settings.phone) && (
                    <a
                      href={getWhatsAppHref(settings.whatsapp || settings.phone, buildWhatsAppOrderText(order, settings))}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-herb hover:bg-herb-tint transition-colors"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Falar no WhatsApp
                    </a>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
