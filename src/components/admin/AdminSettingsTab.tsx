import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Database,
  Download,
  ExternalLink,
  Phone,
  RotateCcw,
  SlidersHorizontal,
  Tag,
  Upload,
} from 'lucide-react';
import type {
  AppDatabase,
  BusinessLabels,
  BusinessRules,
  DayOfWeek,
  DaySchedule,
  StoreSettings,
} from '../../types';
import {
  DAY_LABELS,
  formatWeeklyScheduleSummary,
  isStoreCurrentlyOpen,
  parseBRLInput,
} from '../../utils/format';
import { DEFAULT_LABELS } from '../../utils/theme';

interface AdminSettingsTabProps {
  db: AppDatabase;
  onSaveSettings: (settings: StoreSettings) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  onResetDemo: () => void;
}

const WEEK_ORDER: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];

export const AdminSettingsTab: React.FC<AdminSettingsTabProps> = ({
  db,
  onSaveSettings,
  onExportBackup,
  onImportBackup,
  onResetDemo,
}) => {
  const [form, setForm] = useState<StoreSettings>(db.settings);
  const [deliveryFeeStr, setDeliveryFeeStr] = useState(
    db.settings.deliveryFee.toFixed(2).replace('.', ',')
  );
  const [minDeliveryStr, setMinDeliveryStr] = useState(
    db.settings.minDeliveryOrder.toFixed(2).replace('.', ',')
  );
  const [freeDeliveryStr, setFreeDeliveryStr] = useState(
    db.settings.businessRules.freeDeliveryAbove > 0
      ? db.settings.businessRules.freeDeliveryAbove.toFixed(2).replace('.', ',')
      : ''
  );
  const [serviceFeeStr, setServiceFeeStr] = useState(String(db.settings.serviceFeePercent));
  const [isDirty, setIsDirty] = useState(false);
  const [customHoursEdited, setCustomHoursEdited] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [formError, setFormError] = useState('');
  const backupInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isDirty) {
      setForm(db.settings);
      setDeliveryFeeStr(db.settings.deliveryFee.toFixed(2).replace('.', ','));
      setMinDeliveryStr(db.settings.minDeliveryOrder.toFixed(2).replace('.', ','));
      setFreeDeliveryStr(
        db.settings.businessRules.freeDeliveryAbove > 0
          ? db.settings.businessRules.freeDeliveryAbove.toFixed(2).replace('.', ',')
          : ''
      );
      setServiceFeeStr(String(db.settings.serviceFeePercent));
    }
  }, [db.settings, isDirty]);

  // Keep isOpen aligned if admin toggles top header open/close button
  useEffect(() => {
    setForm((prev) => (prev.isOpen === db.settings.isOpen ? prev : { ...prev, isOpen: db.settings.isOpen }));
  }, [db.settings.isOpen]);

  const patchForm = (patch: Partial<StoreSettings>) => {
    setIsDirty(true);
    setForm((prev) => ({ ...prev, ...patch }));
  };

  const patchRules = (patch: Partial<BusinessRules>) => {
    setIsDirty(true);
    setForm((prev) => ({
      ...prev,
      businessRules: { ...prev.businessRules, ...patch },
    }));
  };

  const patchLabels = (patch: Partial<BusinessLabels>) => {
    setIsDirty(true);
    setForm((prev) => ({
      ...prev,
      labels: { ...prev.labels, ...patch },
    }));
  };

  const updateDaySchedule = (day: DayOfWeek, patch: Partial<DaySchedule>) => {
    setIsDirty(true);
    setForm((prev) => {
      const nextSchedule = prev.weeklySchedule.map((entry) =>
        entry.day === day ? { ...entry, ...patch } : entry
      );
      return {
        ...prev,
        weeklySchedule: nextSchedule,
        openingHours: customHoursEdited ? prev.openingHours : formatWeeklyScheduleSummary(nextSchedule),
      };
    });
  };

  const applyToWeekdays = () => {
    const monday = form.weeklySchedule.find((d) => d.day === 1);
    if (!monday) return;
    setIsDirty(true);
    setForm((prev) => {
      const nextSchedule = prev.weeklySchedule.map((entry) =>
        entry.day >= 1 && entry.day <= 5
          ? { ...entry, open: monday.open, start: monday.start, end: monday.end }
          : entry
      );
      return {
        ...prev,
        weeklySchedule: nextSchedule,
        openingHours: customHoursEdited ? prev.openingHours : formatWeeklyScheduleSummary(nextSchedule),
      };
    });
  };

  const currentUrl = typeof window !== 'undefined' ? window.location.origin : '';

  const handleCopyUrl = async () => {
    if (!currentUrl) return;
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const deliveryFee = deliveryFeeStr.trim() ? parseBRLInput(deliveryFeeStr) : 0;
    const minDeliveryOrder = minDeliveryStr.trim() ? parseBRLInput(minDeliveryStr) : 0;
    const freeDeliveryAbove = freeDeliveryStr.trim() ? parseBRLInput(freeDeliveryStr) : 0;
    const serviceFeePercent = serviceFeeStr.trim() ? parseBRLInput(serviceFeeStr) : 0;

    if (Number.isNaN(deliveryFee) || deliveryFee < 0) {
      setFormError('Informe uma taxa de entrega válida.');
      return;
    }
    if (Number.isNaN(minDeliveryOrder) || minDeliveryOrder < 0) {
      setFormError('Informe um pedido mínimo válido.');
      return;
    }
    if (Number.isNaN(freeDeliveryAbove) || freeDeliveryAbove < 0) {
      setFormError('Informe um valor válido para frete grátis.');
      return;
    }
    if (Number.isNaN(serviceFeePercent) || serviceFeePercent < 0 || serviceFeePercent > 30) {
      setFormError('A taxa de serviço deve ficar entre 0% e 30%.');
      return;
    }
    if (!form.businessRules.acceptPix && !form.businessRules.acceptCard && !form.businessRules.acceptCash) {
      setFormError('Mantenha pelo menos uma forma de pagamento ativa (Pix, Cartão ou Dinheiro).');
      return;
    }

    const sanitizedSchedule = form.weeklySchedule.map((entry) => ({
      ...entry,
      start: /^\d{2}:\d{2}$/.test(entry.start) ? entry.start : '10:30',
      end: /^\d{2}:\d{2}$/.test(entry.end) ? entry.end : '22:00',
    }));

    const invalidSameTimeDay = sanitizedSchedule.find((d) => d.open && d.start === d.end);
    if (invalidSameTimeDay) {
      setFormError(
        `Em ${DAY_LABELS[invalidSameTimeDay.day].full}, o horário de abertura e fechamento não podem ser iguais.`
      );
      return;
    }

    const sanitizedLabels: BusinessLabels = {
      catalogLabel: form.labels.catalogLabel.trim() || DEFAULT_LABELS.catalogLabel,
      cartLabel: form.labels.cartLabel.trim() || DEFAULT_LABELS.cartLabel,
      ordersLabel: form.labels.ordersLabel.trim() || DEFAULT_LABELS.ordersLabel,
      dineInLabel: form.labels.dineInLabel.trim() || DEFAULT_LABELS.dineInLabel,
      pickupLabel: form.labels.pickupLabel.trim() || DEFAULT_LABELS.pickupLabel,
      deliveryLabel: form.labels.deliveryLabel.trim() || DEFAULT_LABELS.deliveryLabel,
      tableUnitLabel: form.labels.tableUnitLabel.trim() || DEFAULT_LABELS.tableUnitLabel,
      waiterCallLabel: form.labels.waiterCallLabel.trim() || DEFAULT_LABELS.waiterCallLabel,
      searchPlaceholder: form.labels.searchPlaceholder.trim() || DEFAULT_LABELS.searchPlaceholder,
    };

    onSaveSettings({
      ...form,
      phone: form.phone.trim(),
      whatsapp: form.whatsapp.trim(),
      email: form.email.trim(),
      instagram: form.instagram.trim(),
      website: form.website.trim(),
      address: form.address.trim(),
      weeklySchedule: sanitizedSchedule,
      openingHours: form.openingHours.trim() || formatWeeklyScheduleSummary(sanitizedSchedule),
      deliveryFee: Math.round(deliveryFee * 100) / 100,
      minDeliveryOrder: Math.round(minDeliveryOrder * 100) / 100,
      serviceFeePercent: Math.round(serviceFeePercent * 100) / 100,
      labels: sanitizedLabels,
      businessRules: {
        ...form.businessRules,
        freeDeliveryAbove: Math.round(freeDeliveryAbove * 100) / 100,
      },
    });
    setIsDirty(false);
    setCustomHoursEdited(false);
  };

  const effectiveNowOpen = isStoreCurrentlyOpen(form);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">
            Contatos, regras de negócio e operação
          </h2>
          <p className="text-xs text-ink-muted">
            Configure canais de contato, formas de pagamento, taxas, nomenclatura do nicho, horários e backup do banco de dados.
          </p>
        </div>
        {isDirty && (
          <p className="text-xs font-semibold text-[#B45309]">Alterações não salvas</p>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* 1. Contacts & Location */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Phone className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-bold text-ink">Contatos e endereço</h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Telefone</label>
              <input
                type="text"
                value={form.phone}
                onChange={(e) => patchForm({ phone: e.target.value })}
                placeholder="(11) 99999-9999"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                WhatsApp (botões e envio de pedidos)
              </label>
              <input
                type="text"
                value={form.whatsapp}
                onChange={(e) => patchForm({ whatsapp: e.target.value })}
                placeholder="(11) 99999-9999"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">E-mail de contato</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => patchForm({ email: e.target.value })}
                placeholder="contato@suaempresa.com.br"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Instagram</label>
              <input
                type="text"
                value={form.instagram}
                onChange={(e) => patchForm({ instagram: e.target.value })}
                placeholder="@suaempresa"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Site oficial</label>
              <input
                type="text"
                value={form.website}
                onChange={(e) => patchForm({ website: e.target.value })}
                placeholder="https://suaempresa.com.br"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Endereço completo</label>
              <input
                type="text"
                value={form.address}
                onChange={(e) => patchForm({ address: e.target.value })}
                placeholder="Rua, número, bairro · Cidade"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>
        </section>

        {/* 2. Business Rules, Channels, Payments & Fees */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-bold text-ink">Regras de negócio, pagamentos e taxas</h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Taxa de {form.labels.deliveryLabel.toLowerCase()} (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={deliveryFeeStr}
                onChange={(e) => {
                  setIsDirty(true);
                  setDeliveryFeeStr(e.target.value);
                }}
                placeholder="0,00"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Grátis acima de (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={freeDeliveryStr}
                onChange={(e) => {
                  setIsDirty(true);
                  setFreeDeliveryStr(e.target.value);
                }}
                placeholder="0 = desativado"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Pedido mínimo entrega (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={minDeliveryStr}
                onChange={(e) => {
                  setIsDirty(true);
                  setMinDeliveryStr(e.target.value);
                }}
                placeholder="20,00"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Taxa de serviço local (%)
              </label>
              <input
                type="text"
                inputMode="decimal"
                value={serviceFeeStr}
                onChange={(e) => {
                  setIsDirty(true);
                  setServiceFeeStr(e.target.value);
                }}
                placeholder="0"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Tempo médio estimado
              </label>
              <input
                type="text"
                value={form.estimatedTime}
                onChange={(e) => patchForm({ estimatedTime: e.target.value })}
                placeholder="20–35 min"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Chave Pix</label>
              <input
                type="text"
                value={form.pixKey}
                onChange={(e) => patchForm({ pixKey: e.target.value })}
                placeholder="CNPJ, e-mail, telefone ou chave aleatória"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm font-mono text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">Nome do titular Pix</label>
              <input
                type="text"
                value={form.pixHolder}
                onChange={(e) => patchForm({ pixHolder: e.target.value })}
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          {/* Channels & Operation Toggles */}
          <div className="space-y-3 pt-2 border-t border-surface-muted">
            <p className="text-xs font-semibold text-ink">Canais de atendimento e comportamento</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(
                [
                  ['isOpen', 'Estabelecimento aberto para pedidos'],
                  ['acceptDineIn', `Atendimento local (${form.labels.dineInLabel})`],
                  ['acceptPickup', `Retirada / Online (${form.labels.pickupLabel})`],
                  ['acceptDelivery', `Entrega (${form.labels.deliveryLabel})`],
                  ['showUnavailableItems', 'Mostrar itens pausados no catálogo'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form[key]}
                    onChange={(e) => patchForm({ [key]: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>

          {/* Payment Methods & Checkout Rules */}
          <div className="space-y-3 pt-2 border-t border-surface-muted">
            <p className="text-xs font-semibold text-ink">Pagamentos aceitos e regras do checkout</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(
                [
                  ['acceptPix', 'Aceitar Pix'],
                  ['acceptCard', 'Aceitar Cartão'],
                  ['acceptCash', 'Aceitar Dinheiro'],
                  ['requireLoginToOrder', 'Exigir conta (2 nomes + PIN) para pedir'],
                  ['enableCoupons', 'Habilitar cupons de desconto'],
                  ['enableOrderNotes', 'Permitir campo de observações'],
                  ['enableWhatsAppCheckout', 'Botão enviar resumo no WhatsApp'],
                  ['enableWaiterCall', `Exibir botão "${form.labels.waiterCallLabel}"`],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className="flex items-center gap-2.5 rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-xs font-medium text-ink cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={form.businessRules[key]}
                    onChange={(e) => patchRules({ [key]: e.target.checked })}
                    className="h-4 w-4 accent-brand"
                  />
                  {label}
                </label>
              ))}
            </div>
          </div>
        </section>

        {/* 3. Custom Niche Labels */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-brand" />
            <h3 className="text-sm font-bold text-ink">Nomenclaturas do seu nicho</h3>
          </div>
          <p className="text-xs text-ink-muted">
            Adapte os nomes dos menus e botões para o vocabulário exato do seu negócio (ex.: Cardápio ou Catálogo; Mesa ou Sala; Pedido feito ou Carrinho).
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(
              [
                ['catalogLabel', 'Aba principal (ex: Cardápio, Catálogo, Serviços)'],
                ['cartLabel', 'Botão de resumo (ex: Pedido feito, Carrinho)'],
                ['ordersLabel', 'Histórico (ex: Meus pedidos, Agendamentos)'],
                ['dineInLabel', 'Modalidade local (ex: Na mesa, Presencial)'],
                ['pickupLabel', 'Modalidade retirada (ex: Retirar, Online)'],
                ['deliveryLabel', 'Modalidade entrega (ex: Entrega, Em domicílio)'],
                ['tableUnitLabel', 'Unidade local (ex: Mesa, Sala, Box)'],
                ['waiterCallLabel', 'Botão de chamado (ex: Chamar atendente)'],
                ['searchPlaceholder', 'Texto da barra de busca'],
              ] as const
            ).map(([key, label]) => (
              <div key={key}>
                <label className="block text-[11px] font-medium text-ink-muted mb-1">{label}</label>
                <input
                  type="text"
                  value={form.labels[key]}
                  onChange={(e) => patchLabels({ [key]: e.target.value })}
                  className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
                />
              </div>
            ))}
          </div>
        </section>

        {/* 4. Days & Hours of Operation */}
        <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-brand" />
              <h3 className="text-sm font-bold text-ink">Dias e horários de funcionamento</h3>
            </div>
            <button
              type="button"
              onClick={applyToWeekdays}
              className="text-xs font-semibold text-brand hover:underline cursor-pointer"
            >
              Copiar horário de segunda para seg–sex
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-ink-muted mb-1">
                Controle de abertura
              </label>
              <select
                value={form.scheduleMode}
                onChange={(e) =>
                  patchForm({ scheduleMode: e.target.value as StoreSettings['scheduleMode'] })
                }
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink focus:border-brand focus:bg-surface focus:outline-none"
              >
                <option value="manual">Manual (abrir/fechar pelo botão)</option>
                <option value="auto">Automático pelos dias e horários abaixo</option>
              </select>
              <p className="mt-1 text-[11px] text-ink-muted">
                Status agora:{' '}
                <span className={effectiveNowOpen ? 'text-herb font-semibold' : 'text-[#991B1B] font-semibold'}>
                  {effectiveNowOpen ? 'Aberto para atendimento' : 'Fechado'}
                </span>
              </p>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-ink-muted">
                  Resumo exibido na capa
                </label>
                {customHoursEdited && (
                  <button
                    type="button"
                    onClick={() => {
                      setCustomHoursEdited(false);
                      patchForm({ openingHours: formatWeeklyScheduleSummary(form.weeklySchedule) });
                    }}
                    className="text-[11px] font-semibold text-brand hover:underline cursor-pointer"
                  >
                    Gerar automático
                  </button>
                )}
              </div>
              <input
                type="text"
                value={form.openingHours}
                onChange={(e) => {
                  setCustomHoursEdited(true);
                  patchForm({ openingHours: e.target.value });
                }}
                placeholder="Ex: Seg a Sáb · 09h às 19h"
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-surface-muted rounded-xl border border-line">
            {WEEK_ORDER.map((day) => {
              const entry =
                form.weeklySchedule.find((d) => d.day === day) || {
                  day,
                  open: false,
                  start: '10:30',
                  end: '22:00',
                };
              return (
                <div
                  key={day}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                >
                  <label className="flex items-center gap-2.5 min-w-[155px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={entry.open}
                      onChange={(e) => updateDaySchedule(day, { open: e.target.checked })}
                      className="h-4 w-4 accent-brand"
                    />
                    <span className={`text-xs font-semibold ${entry.open ? 'text-ink' : 'text-ink-muted/60'}`}>
                      {DAY_LABELS[day].full}
                    </span>
                  </label>

                  {entry.open ? (
                    <div className="flex items-center gap-2 text-xs text-ink-muted">
                      <input
                        type="time"
                        value={entry.start}
                        aria-label={`Abertura ${DAY_LABELS[day].full}`}
                        onChange={(e) => updateDaySchedule(day, { start: e.target.value })}
                        className="h-9 rounded-lg border border-line bg-canvas px-2.5 text-xs tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
                      />
                      <span>até</span>
                      <input
                        type="time"
                        value={entry.end}
                        aria-label={`Fechamento ${DAY_LABELS[day].full}`}
                        onChange={(e) => updateDaySchedule(day, { end: e.target.value })}
                        className="h-9 rounded-lg border border-line bg-canvas px-2.5 text-xs tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
                      />
                    </div>
                  ) : (
                    <span className="text-xs text-ink-muted/60">Fechado</span>
                  )}
                </div>
              );
            })}
          </div>

          {formError && (
            <p className="rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]" role="alert">
              {formError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            {isDirty && (
              <button
                type="button"
                onClick={() => {
                  setForm(db.settings);
                  setDeliveryFeeStr(db.settings.deliveryFee.toFixed(2).replace('.', ','));
                  setMinDeliveryStr(db.settings.minDeliveryOrder.toFixed(2).replace('.', ','));
                  setFreeDeliveryStr(
                    db.settings.businessRules.freeDeliveryAbove > 0
                      ? db.settings.businessRules.freeDeliveryAbove.toFixed(2).replace('.', ',')
                      : ''
                  );
                  setServiceFeeStr(String(db.settings.serviceFeePercent));
                  setIsDirty(false);
                  setCustomHoursEdited(false);
                  setFormError('');
                }}
                className="h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
              >
                Descartar
              </button>
            )}
            <button
              type="submit"
              className="h-11 rounded-xl bg-brand px-6 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
            >
              Salvar regras e contatos
            </button>
          </div>
        </section>
      </form>

      {/* Database backup */}
      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-brand" />
          <h3 className="text-sm font-bold text-ink">Banco de dados e backup</h3>
        </div>
        <p className="text-xs text-ink-muted tabular-nums">
          Armazenamento local persistente (IndexedDB + sincronização entre abas):{' '}
          {db.products.length} itens · {db.categories.length} categorias · {db.tables.length} unidades ·{' '}
          {db.orders.length} pedidos · {db.users.length} usuários · {db.coupons.length} cupons.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar backup (.json)
          </button>
          <input
            ref={backupInputRef}
            type="file"
            accept="application/json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportBackup(f);
              if (backupInputRef.current) backupInputRef.current.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            Importar backup
          </button>
          {confirmReset ? (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  setConfirmReset(false);
                }}
                className="h-9 rounded-xl bg-[#991B1B] px-3.5 text-xs font-semibold text-white cursor-pointer"
              >
                Confirmar restauração
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="h-9 rounded-xl border border-line px-3 text-xs cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restaurar modelo inicial
            </button>
          )}
        </div>
      </section>

      {/* Free hosting links */}
      <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6 space-y-4">
        <h3 className="text-sm font-bold text-ink">Publicar e gerar link público</h3>
        <p className="text-xs text-ink-muted leading-relaxed">
          O projeto inclui <code className="font-mono text-ink">firebase.json</code>,{' '}
          <code className="font-mono text-ink">vercel.json</code> e{' '}
          <code className="font-mono text-ink">netlify.toml</code> prontos para publicação gratuita com link HTTPS compatível com iPhone, Android e computador.
        </p>

        {currentUrl && (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-canvas px-3.5 py-2.5">
            <span className="font-mono text-xs text-ink break-all flex-1">{currentUrl}</span>
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer shrink-0"
            >
              {copiedUrl ? <Check className="h-3.5 w-3.5 text-herb" /> : <Copy className="h-3.5 w-3.5" />}
              {copiedUrl ? 'Copiado' : 'Copiar link'}
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <a
            href="https://app.netlify.com/drop"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas px-4 py-3 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
          >
            <span>Netlify Drop (pasta dist)</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          </a>
          <a
            href="https://vercel.com/new"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas px-4 py-3 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
          >
            <span>Vercel (via GitHub)</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          </a>
          <a
            href="https://console.firebase.google.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-between gap-2 rounded-xl border border-line bg-canvas px-4 py-3 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors"
          >
            <span>Firebase Hosting</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          </a>
        </div>
      </section>
    </div>
  );
};
