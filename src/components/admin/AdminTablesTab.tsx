import React, { useEffect, useState } from 'react';
import { BellRing, Check, Copy, Download, Minus, Plus, Printer, QrCode, X } from 'lucide-react';
import QRCode from 'qrcode';
import type { Order, TableItem, TableStatus, WaiterCall } from '../../types';
import { formatBRL, TABLE_STATUS_META } from '../../utils/format';
import { QRCodeImage } from '../QRCodeImage';

interface AdminTablesTabProps {
  tables: TableItem[];
  orders: Order[];
  waiterCalls: WaiterCall[];
  storeName: string;
  unitLabel?: string;
  onSetTableCount: (count: number) => void;
  onUpdateTable: (table: TableItem) => void;
  onCloseTableAccount: (tableNumber: number) => void;
  onResolveCall: (callId: string) => void;
  onPrintAllQRs: () => void;
}

export const AdminTablesTab: React.FC<AdminTablesTabProps> = ({
  tables,
  orders,
  waiterCalls,
  storeName,
  unitLabel = 'Mesa',
  onSetTableCount,
  onUpdateTable,
  onCloseTableAccount,
  onResolveCall,
  onPrintAllQRs,
}) => {
  const [countInput, setCountInput] = useState(String(tables.length));
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editCapacity, setEditCapacity] = useState('4');
  const [editStatus, setEditStatus] = useState<TableStatus>('livre');
  const [editNotes, setEditNotes] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [pendingReduce, setPendingReduce] = useState<{
    target: number;
    affectedTables: number[];
    openOrdersCount: number;
    openCallsCount: number;
  } | null>(null);

  useEffect(() => {
    setCountInput(String(tables.length));
  }, [tables.length]);

  const selectedTable = tables.find((t) => t.id === selectedTableId) || null;

  useEffect(() => {
    if (!selectedTableId) return;
    const target = tables.find((t) => t.id === selectedTableId);
    if (!target) return;
    setEditLabel(target.label);
    setEditCapacity(String(target.capacity));
    setEditStatus(target.status);
    setEditNotes(target.notes || '');
    setCopiedLink(false);
    // Only reset draft inputs when switching which table modal is open
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTableId]);

  const activeCalls = waiterCalls.filter((c) => !c.resolved);

  const getTableOrders = (num: number) =>
    orders.filter(
      (o) =>
        o.type === 'mesa' &&
        o.tableNumber === num &&
        o.status !== 'entregue' &&
        o.status !== 'cancelado'
    );

  const requestSetCount = (rawTarget: number) => {
    const parsed = Math.max(0, Math.min(100, Math.round(rawTarget)));
    setCountInput(String(parsed));
    if (parsed < tables.length) {
      const removedNumbers = tables.filter((t) => t.number > parsed).map((t) => t.number);
      const openOrdersCount = orders.filter(
        (o) =>
          o.type === 'mesa' &&
          o.tableNumber !== undefined &&
          removedNumbers.includes(o.tableNumber) &&
          o.status !== 'entregue' &&
          o.status !== 'cancelado'
      ).length;
      const openCallsCount = activeCalls.filter((c) => removedNumbers.includes(c.tableNumber)).length;
      const occupiedNumbers = tables
        .filter((t) => t.number > parsed && (t.status !== 'livre' || getTableOrders(t.number).length > 0))
        .map((t) => t.number);

      if (openOrdersCount > 0 || openCallsCount > 0 || occupiedNumbers.length > 0) {
        setPendingReduce({
          target: parsed,
          affectedTables: occupiedNumbers.length > 0 ? occupiedNumbers : removedNumbers,
          openOrdersCount,
          openCallsCount,
        });
        return;
      }
    }
    setPendingReduce(null);
    onSetTableCount(parsed);
  };

  const handleApplyCount = () => {
    const parsed = countInput.trim() === '' ? 0 : Number(countInput);
    requestSetCount(Number.isNaN(parsed) ? tables.length : parsed);
  };

  const getTableUrl = (num: number) => {
    const base = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';
    return `${base}?mesa=${num}`;
  };

  const handleCopyTableLink = async (num: number) => {
    try {
      await navigator.clipboard.writeText(getTableUrl(num));
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadQR = async (num: number) => {
    try {
      const url = await QRCode.toDataURL(getTableUrl(num), {
        width: 600,
        margin: 3,
        color: { dark: '#171717', light: '#FFFFFF' },
      });
      const a = document.createElement('a');
      a.href = url;
      a.download = `qr-mesa-${num}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      // Ignore error
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            {unitLabel}s e QR Code
          </h2>
          <p className="text-xs text-ink-muted tabular-nums">
            {tables.length} unidades configuradas · {tables.filter((t) => t.status === 'livre').length} livres ·{' '}
            {tables.filter((t) => t.status === 'ocupada' || t.status === 'conta').length} ocupadas
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tables.length > 0 && (
            <button
              type="button"
              onClick={onPrintAllQRs}
              className="inline-flex h-12 items-center gap-1.5 rounded-2xl border border-line bg-surface px-4 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              Imprimir todos os QR Codes
            </button>
          )}

          {/* Total units control */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-2">
            <span className="px-1.5 text-xs font-medium text-ink-muted">Total ({unitLabel}):</span>
            <div className="flex items-center rounded-xl border border-line bg-canvas">
              <button
                type="button"
                onClick={() => requestSetCount(Math.max(0, tables.length - 1))}
                aria-label="Diminuir quantidade"
                className="flex h-9 w-9 items-center justify-center text-ink hover:bg-surface-muted rounded-l-xl cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <input
                type="number"
                min={0}
                max={100}
                value={countInput}
                onChange={(e) => setCountInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleApplyCount();
                }}
                aria-label="Quantidade de unidades"
                className="h-9 w-14 bg-transparent text-center text-sm font-semibold tabular-nums text-ink focus:outline-none"
              />
              <button
                type="button"
                onClick={() => requestSetCount(Math.min(100, tables.length + 1))}
                aria-label="Aumentar quantidade"
                className="flex h-9 w-9 items-center justify-center text-ink hover:bg-surface-muted rounded-r-xl cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={handleApplyCount}
              className="h-9 rounded-xl bg-brand px-3.5 text-xs font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
            >
              Aplicar
            </button>
          </div>
        </div>
      </div>

      {/* Warning when reducing units that have active orders or calls */}
      {pendingReduce && (
        <div className="rounded-2xl border border-[#B45309]/40 bg-[#FEF6E7] p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-0.5 text-xs text-[#78350F]">
            <p className="font-bold">
              Atenção antes de reduzir para {pendingReduce.target} {unitLabel.toLowerCase()}(s)
            </p>
            <p>
              As unidades {pendingReduce.affectedTables.join(', ')} têm atividade registrada
              {pendingReduce.openOrdersCount > 0 ? ` (${pendingReduce.openOrdersCount} pedido(s) em aberto)` : ''}
              {pendingReduce.openCallsCount > 0 ? ` (${pendingReduce.openCallsCount} chamado(s) pendente(s))` : ''}.
              Os pedidos continuam salvos no histórico, mas essas unidades sairão do mapa.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setCountInput(String(tables.length));
                setPendingReduce(null);
              }}
              className="h-9 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                onSetTableCount(pendingReduce.target);
                setPendingReduce(null);
              }}
              className="h-9 rounded-xl bg-[#B45309] px-3.5 text-xs font-semibold text-white cursor-pointer"
            >
              Reduzir mesmo assim
            </button>
          </div>
        </div>
      )}

      {/* Pending calls */}
      {activeCalls.length > 0 && (
        <div className="rounded-2xl border border-brand/40 bg-brand-tint p-4 space-y-2.5">
          <p className="flex items-center gap-2 text-xs font-bold text-brand-active">
            <BellRing className="h-4 w-4" />
            Chamados aguardando atendimento ({activeCalls.length})
          </p>
          <div className="space-y-2">
            {activeCalls.map((call) => (
              <div
                key={call.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface px-3.5 py-2.5 text-sm"
              >
                <div>
                  <span className="font-bold text-ink">
                    {unitLabel} {call.tableNumber}
                  </span>
                  <span className="text-ink-muted">
                    {' '}
                    · {call.reason === 'conta' ? 'Solicitou fechamento' : 'Chamou atendimento'} ({call.customerName})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onResolveCall(call.id)}
                  className="h-8 rounded-lg bg-herb px-3 text-xs font-semibold text-white hover:opacity-90 cursor-pointer"
                >
                  Atendido
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tables grid */}
      {tables.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface py-12 px-6 text-center">
          <p className="text-sm font-medium text-ink">Nenhuma unidade ({unitLabel.toLowerCase()}) cadastrada</p>
          <p className="mt-1 text-xs text-ink-muted">
            Use o controle acima para definir a quantidade de unidades do seu estabelecimento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {tables.map((table) => {
            const meta = TABLE_STATUS_META[table.status];
            const openOrders = getTableOrders(table.number);
            const openTotal = openOrders.reduce((s, o) => s + o.total, 0);
            const hasCall = activeCalls.some((c) => c.tableNumber === table.number);

            return (
              <button
                key={table.id}
                type="button"
                onClick={() => setSelectedTableId(table.id)}
                className={`flex flex-col items-start justify-between rounded-2xl border p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm active:scale-[0.98] cursor-pointer min-h-[126px] ${meta.borderClass} ${meta.bgClass}`}
              >
                <div className="flex w-full items-start justify-between gap-2">
                  <span className="font-display text-lg font-bold text-ink tabular-nums">
                    {unitLabel} {table.number}
                  </span>
                  {hasCall ? (
                    <BellRing className="h-4 w-4 text-brand shrink-0" aria-label="Chamando atendimento" />
                  ) : (
                    <QrCode className="h-4 w-4 text-ink-muted shrink-0" />
                  )}
                </div>

                <div className="mt-3 w-full space-y-0.5">
                  <p className={`text-xs font-semibold ${meta.textClass}`}>
                    {hasCall ? 'Chamando' : meta.label}
                  </p>
                  <p className="text-[11px] text-[#52524E] truncate">
                    {table.label} · {table.capacity} lug.
                  </p>
                  {openTotal > 0 && (
                    <p className="pt-1 text-xs font-bold text-[#171717] tabular-nums">
                      {formatBRL(openTotal)} ({openOrders.length})
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Table edit & QR modal */}
      {selectedTable && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 animate-fade-in"
          onClick={() => setSelectedTableId(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="w-full max-w-lg rounded-t-3xl sm:rounded-2xl bg-white p-6 shadow-xl animate-slide-up max-h-[92vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold text-ink">
                  {unitLabel} {selectedTable.number}
                </h3>
                <p className="text-xs text-ink-muted">{storeName}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTableId(null)}
                aria-label="Fechar"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">Área / identificação</label>
                <input
                  type="text"
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  placeholder="Ex: Salão, Recepção, Andar 1"
                  className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-ink-muted mb-1">Capacidade</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={editCapacity}
                  onChange={(e) => setEditCapacity(e.target.value)}
                  className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-muted mb-1">Situação atual</label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(['livre', 'ocupada', 'reservada', 'conta'] as TableStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setEditStatus(st)}
                      className={`h-9 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                        editStatus === st
                          ? 'border-brand bg-brand-tint text-brand'
                          : 'border-line bg-surface text-ink-muted hover:bg-canvas'
                      }`}
                    >
                      {TABLE_STATUS_META[st].label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-ink-muted mb-1">Observação (opcional)</label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Ex: Reservada para 14h - Cliente Maria"
                  className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateTable({
                    ...selectedTable,
                    label: editLabel.trim() || 'Atendimento',
                    capacity: Math.max(1, Math.round(Number(editCapacity) || 4)),
                    status: editStatus,
                    notes: editNotes.trim(),
                  });
                  setSelectedTableId(null);
                }}
                className="h-10 rounded-xl bg-brand px-5 text-xs font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
              >
                Salvar {unitLabel.toLowerCase()}
              </button>
              {(selectedTable.status !== 'livre' || getTableOrders(selectedTable.number).length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    onCloseTableAccount(selectedTable.number);
                    setSelectedTableId(null);
                  }}
                  className="h-10 rounded-xl border border-herb/40 bg-herb-tint px-4 text-xs font-semibold text-herb hover:opacity-90 cursor-pointer"
                >
                  Fechar conta e liberar
                </button>
              )}
            </div>

            {/* QR Code section */}
            <div className="border-t border-line pt-5 flex flex-col sm:flex-row items-center gap-4">
              <QRCodeImage value={getTableUrl(selectedTable.number)} size={140} alt={`QR Code ${unitLabel} ${selectedTable.number}`} />
              <div className="flex-1 space-y-2 text-center sm:text-left">
                <p className="text-sm font-semibold text-ink">QR Code · {unitLabel} {selectedTable.number}</p>
                <p className="text-xs text-ink-muted">
                  Ao apontar a câmera, o cliente abre o aplicativo com {unitLabel} {selectedTable.number} já selecionada.
                </p>
                <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleDownloadQR(selectedTable.number)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-ink px-3.5 text-xs font-semibold text-surface hover:opacity-90 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Baixar PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopyTableLink(selectedTable.number)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                  >
                    {copiedLink ? <Check className="h-3.5 w-3.5 text-herb" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedLink ? 'Link copiado' : 'Copiar link'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
