import React from 'react';
import type { Order, StoreSettings } from '../types';
import {
  formatBRL,
  formatDateTime,
  getCartItemUnitTotal,
  ORDER_TYPE_LABEL,
  PAYMENT_LABEL,
} from '../utils/format';

interface PrintableTicketProps {
  order: Order | null;
  settings: StoreSettings;
}

export const PrintableTicket: React.FC<PrintableTicketProps> = ({ order, settings }) => {
  if (!order) return null;

  return (
    <div id="printable-ticket" className="hidden print:block font-mono text-xs text-black space-y-2">
      <div className="text-center border-b border-dashed border-black pb-2">
        {settings.logoImageUrl && (
          <img
            src={settings.logoImageUrl}
            alt={settings.name}
            className="mx-auto mb-1 h-12 w-12 object-contain"
          />
        )}
        <p className="text-sm font-bold">{settings.name}</p>
        <p>{settings.phone}</p>
        <p className="mt-1 font-bold">COMANDA #{order.code}</p>
        <p>{formatDateTime(order.createdAt)}</p>
      </div>

      <div className="border-b border-dashed border-black pb-2 space-y-0.5">
        <p>Cliente: {order.customerName}</p>
        <p>
          Tipo:{' '}
          {order.type === 'mesa'
            ? `${settings.labels.tableUnitLabel} ${order.tableNumber}`
            : ORDER_TYPE_LABEL[order.type]}
        </p>
        {order.deliveryAddress && <p>End.: {order.deliveryAddress}</p>}
      </div>

      <div className="border-b border-dashed border-black pb-2 space-y-1.5">
        {order.items.map((item) => (
          <div key={item.id}>
            <div className="flex justify-between">
              <span className="font-bold">
                {item.quantity}x {item.name}
              </span>
              <span>{formatBRL(getCartItemUnitTotal(item) * item.quantity)}</span>
            </div>
            {item.selectedExtras.length > 0 && (
              <p className="pl-2">+ {item.selectedExtras.map((e) => e.name).join(', ')}</p>
            )}
            {item.notes && <p className="pl-2">Obs: {item.notes}</p>}
          </div>
        ))}
      </div>

      <div className="space-y-0.5">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{formatBRL(order.subtotal)}</span>
        </div>
        {order.deliveryFee > 0 && (
          <div className="flex justify-between">
            <span>Entrega</span>
            <span>{formatBRL(order.deliveryFee)}</span>
          </div>
        )}
        {order.serviceFee > 0 && (
          <div className="flex justify-between">
            <span>Serviço</span>
            <span>{formatBRL(order.serviceFee)}</span>
          </div>
        )}
        {order.discount > 0 && (
          <div className="flex justify-between">
            <span>Desconto</span>
            <span>-{formatBRL(order.discount)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-sm pt-1 border-t border-black">
          <span>TOTAL</span>
          <span>{formatBRL(order.total)}</span>
        </div>
        <p className="pt-1">
          Pagamento: {PAYMENT_LABEL[order.paymentMethod]}
          {order.paymentMethod === 'dinheiro' && order.changeFor
            ? ` (Troco p/ ${formatBRL(order.changeFor)})`
            : ''}
        </p>
        {order.notes && <p>Obs: {order.notes}</p>}
      </div>

      <p className="pt-3 text-center text-[10px]">
        {settings.appName || settings.name}
        {settings.website ? ` · ${settings.website.replace(/^https?:\/\//i, '')}` : ''}
      </p>
    </div>
  );
};
