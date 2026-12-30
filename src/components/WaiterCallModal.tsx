import React, { useEffect, useState } from 'react';
import { BellRing, Receipt, X } from 'lucide-react';
import type { TableItem } from '../types';

interface WaiterCallModalProps {
  open: boolean;
  tables: TableItem[];
  unitLabel?: string;
  titleLabel?: string;
  initialTableNumber?: number | null;
  onClose: () => void;
  onSend: (tableNumber: number, reason: 'atendimento' | 'conta') => void;
}

export const WaiterCallModal: React.FC<WaiterCallModalProps> = ({
  open,
  tables,
  unitLabel = 'Mesa',
  titleLabel = 'Chamar atendente',
  initialTableNumber,
  onClose,
  onSend,
}) => {
  const [tableNumber, setTableNumber] = useState<number>(initialTableNumber || tables[0]?.number || 1);
  const [reason, setReason] = useState<'atendimento' | 'conta'>('atendimento');

  useEffect(() => {
    if (initialTableNumber && tables.some((t) => t.number === initialTableNumber)) {
      setTableNumber(initialTableNumber);
    } else if (tables.length > 0 && !tables.some((t) => t.number === tableNumber)) {
      setTableNumber(tables[0].number);
    }
  }, [initialTableNumber, tables, tableNumber]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="waiter-modal-title"
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-surface p-6 shadow-xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="waiter-modal-title" className="font-display text-lg font-bold text-ink">
              {titleLabel}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              O aviso aparece imediatamente no painel da equipe.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label htmlFor="waiter-table" className="block text-xs font-medium text-ink-muted mb-1.5">
              Selecione ({unitLabel})
            </label>
            <select
              id="waiter-table"
              value={tableNumber}
              onChange={(e) => setTableNumber(Number(e.target.value))}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm font-medium text-ink focus:border-brand focus:bg-surface focus:outline-none"
            >
              {tables.map((t) => (
                <option key={t.id} value={t.number}>
                  {unitLabel} {t.number} · {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setReason('atendimento')}
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all cursor-pointer ${
                reason === 'atendimento'
                  ? 'border-brand bg-brand-tint text-brand-active'
                  : 'border-line bg-surface text-ink-muted hover:bg-canvas'
              }`}
            >
              <BellRing className="h-4 w-4" />
              Atendimento
            </button>
            <button
              type="button"
              onClick={() => setReason('conta')}
              className={`flex flex-col items-center gap-1.5 rounded-xl border p-3 text-xs font-semibold transition-all cursor-pointer ${
                reason === 'conta'
                  ? 'border-brand bg-brand-tint text-brand-active'
                  : 'border-line bg-surface text-ink-muted hover:bg-canvas'
              }`}
            >
              <Receipt className="h-4 w-4" />
              Fechar conta
            </button>
          </div>

          <button
            type="button"
            disabled={tables.length === 0}
            onClick={() => {
              if (!tables.some((t) => t.number === tableNumber)) return;
              onSend(tableNumber, reason);
              onClose();
            }}
            className="h-11 w-full rounded-xl bg-brand text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] disabled:opacity-45 transition-all cursor-pointer"
          >
            {tables.length === 0 ? `Nenhum(a) ${unitLabel.toLowerCase()} disponível` : 'Enviar chamado'}
          </button>
        </div>
      </div>
    </div>
  );
};
