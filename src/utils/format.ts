import type {
  CartItem,
  Coupon,
  DayOfWeek,
  DaySchedule,
  Order,
  OrderStatus,
  OrderType,
  PaymentMethod,
  Product,
  StoreSettings,
  TableStatus,
} from '../types';

export const PROBOHUB_URL = 'https://probohubapp.com.br';
export const PROBOHUB_DOMAIN = 'probohubapp.com.br';

export const DAY_LABELS: Record<DayOfWeek, { full: string; short: string }> = {
  0: { full: 'Domingo', short: 'Dom' },
  1: { full: 'Segunda-feira', short: 'Seg' },
  2: { full: 'Terça-feira', short: 'Ter' },
  3: { full: 'Quarta-feira', short: 'Qua' },
  4: { full: 'Quinta-feira', short: 'Qui' },
  5: { full: 'Sexta-feira', short: 'Sex' },
  6: { full: 'Sábado', short: 'Sáb' },
};

export function createDefaultWeeklySchedule(): DaySchedule[] {
  return [
    { day: 1, open: true, start: '10:30', end: '22:00' },
    { day: 2, open: true, start: '10:30', end: '22:00' },
    { day: 3, open: true, start: '10:30', end: '22:00' },
    { day: 4, open: true, start: '10:30', end: '22:00' },
    { day: 5, open: true, start: '10:30', end: '22:00' },
    { day: 6, open: true, start: '10:30', end: '22:00' },
    { day: 0, open: false, start: '11:00', end: '16:00' },
  ];
}

export function parseBRLInput(raw: string): number {
  const cleaned = raw.trim().replace(/[^\d.,-]/g, '');
  if (!cleaned) return NaN;
  const lastComma = cleaned.lastIndexOf(',');
  const lastDot = cleaned.lastIndexOf('.');
  let normalized = cleaned;
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    normalized = cleaned.replace(',', '.');
  } else if (lastDot > -1) {
    const parts = cleaned.split('.');
    if (parts.length > 2 || (parts.length === 2 && parts[1].length === 3)) {
      normalized = cleaned.replace(/\./g, '');
    }
  }
  return Number(normalized);
}

function formatHourCompact(hhmm: string): string {
  const [h, m] = (hhmm || '00:00').split(':');
  const hour = String(Number(h) || 0).padStart(2, '0');
  return m && m !== '00' ? `${hour}h${m}` : `${hour}h`;
}

export function formatWeeklyScheduleSummary(schedule: DaySchedule[]): string {
  const openDays = schedule.filter((d) => d.open);
  if (openDays.length === 0) return 'Fechado todos os dias';

  const order: DayOfWeek[] = [1, 2, 3, 4, 5, 6, 0];
  const ordered = order
    .map((day) => schedule.find((d) => d.day === day))
    .filter((d): d is DaySchedule => Boolean(d && d.open));

  const groups: Array<{ start: DayOfWeek; end: DayOfWeek; hours: string }> = [];
  ordered.forEach((d) => {
    const hours = `${formatHourCompact(d.start)} às ${formatHourCompact(d.end)}`;
    const prev = groups[groups.length - 1];
    if (prev && prev.hours === hours && order.indexOf(d.day) === order.indexOf(prev.end) + 1) {
      prev.end = d.day;
    } else {
      groups.push({ start: d.day, end: d.day, hours });
    }
  });

  return groups
    .map((g) => {
      const label =
        g.start === g.end
          ? DAY_LABELS[g.start].short
          : `${DAY_LABELS[g.start].short} a ${DAY_LABELS[g.end].short}`;
      return `${label} · ${g.hours}`;
    })
    .join(' | ');
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map((v) => Number(v) || 0);
  return h * 60 + m;
}

export function isStoreCurrentlyOpen(settings: StoreSettings, now = new Date()): boolean {
  if (!settings.isOpen) return false;
  if (settings.scheduleMode !== 'auto' || !Array.isArray(settings.weeklySchedule)) {
    return settings.isOpen;
  }
  const today = now.getDay() as DayOfWeek;
  const currentMins = now.getHours() * 60 + now.getMinutes();

  const todayEntry = settings.weeklySchedule.find((d) => d.day === today);
  if (todayEntry && todayEntry.open) {
    const startMins = timeToMinutes(todayEntry.start);
    const endMins = timeToMinutes(todayEntry.end);
    if (endMins >= startMins) {
      if (currentMins >= startMins && currentMins <= endMins) return true;
    } else {
      // Overnight shift started today (e.g. 18:00 to 02:00)
      if (currentMins >= startMins) return true;
    }
  }

  // Check if yesterday's overnight shift is still open past midnight
  const yesterday = ((today + 6) % 7) as DayOfWeek;
  const yesterdayEntry = settings.weeklySchedule.find((d) => d.day === yesterday);
  if (yesterdayEntry && yesterdayEntry.open) {
    const yStart = timeToMinutes(yesterdayEntry.start);
    const yEnd = timeToMinutes(yesterdayEntry.end);
    if (yEnd < yStart && currentMins <= yEnd) {
      return true;
    }
  }

  return false;
}

export function exportOrdersCSV(orders: Order[], settings?: StoreSettings): void {
  const escapeCell = (val: string | number | undefined | null) => {
    let str = String(val ?? '');
    if (/^[=+@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  };
  const unitLabel = settings?.labels?.tableUnitLabel || 'Unidade';
  const typeLabel = (t: OrderType) =>
    t === 'mesa'
      ? settings?.labels?.dineInLabel || ORDER_TYPE_LABEL.mesa
      : t === 'retirada'
      ? settings?.labels?.pickupLabel || ORDER_TYPE_LABEL.retirada
      : settings?.labels?.deliveryLabel || ORDER_TYPE_LABEL.entrega;
  const slug = (settings?.appName || settings?.name || 'aplicativo')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'aplicativo';

  const headers = [
    'Codigo',
    'Data',
    'Cliente',
    'Modalidade',
    unitLabel,
    'Endereco',
    'Pagamento',
    'Status',
    'Subtotal',
    'Entrega',
    'Servico',
    'Desconto',
    'Cupom',
    'Total',
    'Itens',
  ];
  const rows = orders.map((o) => [
    `#${o.code}`,
    formatDateTime(o.createdAt),
    o.customerName,
    typeLabel(o.type),
    o.tableNumber ?? '',
    o.deliveryAddress ?? '',
    PAYMENT_LABEL[o.paymentMethod],
    ORDER_STATUS_META[o.status].shortLabel,
    o.subtotal.toFixed(2).replace('.', ','),
    o.deliveryFee.toFixed(2).replace('.', ','),
    o.serviceFee.toFixed(2).replace('.', ','),
    o.discount.toFixed(2).replace('.', ','),
    o.couponCode ?? '',
    o.total.toFixed(2).replace('.', ','),
    o.items.map((i) => `${i.quantity}x ${i.name}`).join('; '),
  ]);
  const csv = '\uFEFF' + [headers, ...rows].map((row) => row.map(escapeCell).join(';')).join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pedidos-${slug}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatBRL(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function normalizeName(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function getEffectivePrice(product: Product): number {
  if (
    typeof product.promoPrice === 'number' &&
    product.promoPrice > 0 &&
    product.promoPrice < product.price
  ) {
    return product.promoPrice;
  }
  return product.price;
}

export function getCartItemUnitTotal(item: CartItem): number {
  const extrasTotal = item.selectedExtras.reduce((sum, e) => sum + e.price, 0);
  return item.unitPrice + extrasTotal;
}

export function getCartSubtotal(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + getCartItemUnitTotal(item) * item.quantity, 0);
}

export function calculateCouponDiscount(subtotal: number, coupon: Coupon | null): number {
  if (!coupon || !coupon.active) return 0;
  if (subtotal < coupon.minOrder) return 0;
  if (coupon.discountType === 'percent') {
    return Math.min(subtotal, Math.round(subtotal * (coupon.value / 100) * 100) / 100);
  }
  return Math.min(subtotal, coupon.value);
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; shortLabel: string; colorClass: string; bgClass: string; next?: OrderStatus; nextLabel?: string }
> = {
  recebido: {
    label: 'Pedido recebido',
    shortLabel: 'Recebido',
    colorClass: 'text-brand',
    bgClass: 'bg-brand-tint',
    next: 'preparo',
    nextLabel: 'Iniciar preparo',
  },
  preparo: {
    label: 'Em preparo',
    shortLabel: 'Preparando',
    colorClass: 'text-[#B45309]',
    bgClass: 'bg-[#FEF6E7]',
    next: 'pronto',
    nextLabel: 'Marcar pronto',
  },
  pronto: {
    label: 'Pronto para atendimento',
    shortLabel: 'Pronto',
    colorClass: 'text-herb',
    bgClass: 'bg-herb-tint',
    next: 'entregue',
    nextLabel: 'Concluir',
  },
  entregue: {
    label: 'Concluído',
    shortLabel: 'Concluído',
    colorClass: 'text-ink-muted',
    bgClass: 'bg-surface-muted',
  },
  cancelado: {
    label: 'Cancelado',
    shortLabel: 'Cancelado',
    colorClass: 'text-[#991B1B]',
    bgClass: 'bg-[#FEF2F2]',
  },
};

export const ORDER_TYPE_LABEL: Record<OrderType, string> = {
  mesa: 'No local',
  retirada: 'Retirada no balcão',
  entrega: 'Entrega',
};

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  pix: 'Pix',
  cartao: 'Cartão',
  dinheiro: 'Dinheiro',
};

export const TABLE_STATUS_META: Record<
  TableStatus,
  { label: string; borderClass: string; bgClass: string; textClass: string }
> = {
  livre: {
    label: 'Livre',
    borderClass: 'border-line',
    bgClass: 'bg-surface',
    textClass: 'text-herb',
  },
  ocupada: {
    label: 'Ocupada',
    borderClass: 'border-brand/45',
    bgClass: 'bg-brand-tint',
    textClass: 'text-brand',
  },
  reservada: {
    label: 'Reservada',
    borderClass: 'border-[#B45309]/40',
    bgClass: 'bg-[#FEF6E7]/70',
    textClass: 'text-[#B45309]',
  },
  conta: {
    label: 'Pedindo conta',
    borderClass: 'border-ink/40',
    bgClass: 'bg-surface-muted',
    textClass: 'text-ink',
  },
};

export function compressImageFile(file: File, maxDimension = 960, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagem não suportado.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function buildWhatsAppOrderText(order: Order, settings: StoreSettings): string {
  const unitLabel = settings.labels?.tableUnitLabel || 'Mesa';
  const pickupLabel = settings.labels?.pickupLabel || 'Retirada no balcão';
  const deliveryLabel = settings.labels?.deliveryLabel || 'Entrega';
  const lines: string[] = [
    `*Novo pedido #${order.code} — ${settings.name}*`,
    `Cliente: ${order.customerName}`,
    order.type === 'mesa'
      ? `Modalidade: ${unitLabel} ${order.tableNumber}`
      : order.type === 'retirada'
      ? `Modalidade: ${pickupLabel}`
      : `Modalidade: ${deliveryLabel} — ${order.deliveryAddress || 'Endereço não informado'}`,
    '',
    '*Itens:*',
    ...order.items.map((item) => {
      const extras =
        item.selectedExtras.length > 0
          ? ` (+ ${item.selectedExtras.map((e) => e.name).join(', ')})`
          : '';
      const obs = item.notes ? ` [${item.notes}]` : '';
      return `• ${item.quantity}x ${item.name}${extras}${obs} — ${formatBRL(
        getCartItemUnitTotal(item) * item.quantity
      )}`;
    }),
    '',
    `Subtotal: ${formatBRL(order.subtotal)}`,
  ];
  if (order.deliveryFee > 0) lines.push(`${deliveryLabel}: ${formatBRL(order.deliveryFee)}`);
  if (order.serviceFee > 0) lines.push(`Serviço: ${formatBRL(order.serviceFee)}`);
  if (order.discount > 0) lines.push(`Desconto: -${formatBRL(order.discount)}`);
  lines.push(`*Total: ${formatBRL(order.total)}*`);
  lines.push(
    `Pagamento: ${PAYMENT_LABEL[order.paymentMethod]}${
      order.paymentMethod === 'dinheiro' && order.changeFor
        ? ` (troco para ${formatBRL(order.changeFor)})`
        : ''
    }`
  );
  if (order.notes) lines.push(`Observação: ${order.notes}`);
  return lines.join('\n');
}

export function getWhatsAppHref(phone: string, text: string): string {
  const digits = phone.replace(/\D/g, '');
  const withCountry = digits.length >= 12 ? digits : digits ? `55${digits}` : '';
  const encoded = encodeURIComponent(text);
  return withCountry ? `https://wa.me/${withCountry}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}
