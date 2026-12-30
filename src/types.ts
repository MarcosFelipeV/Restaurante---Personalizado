export type UserRole = 'customer' | 'admin';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  pin: string; // 4-digit numeric string
  role: UserRole;
  createdAt: string;
}

export interface ProductExtra {
  id: string;
  name: string;
  price: number;
}

export type ProductKind = 'product' | 'service';

export interface Product {
  id: string;
  categoryId: string;
  kind: ProductKind;
  name: string;
  description: string;
  price: number;
  promoPrice?: number | null;
  imageUrl?: string;
  fallbackMotif?: 'pf' | 'marmitex' | 'feijoada' | 'porcao' | 'bebida' | 'sobremesa' | 'servico' | 'geral';
  prepTimeMinutes: number;
  serves: string;
  available: boolean;
  featured: boolean;
  extras: ProductExtra[];
  createdAt: string;
  updatedAt: string;
}

export interface Category {
  id: string;
  name: string;
  description: string;
  order: number;
  active: boolean;
}

export type TableStatus = 'livre' | 'ocupada' | 'reservada' | 'conta';

export interface TableItem {
  id: string;
  number: number;
  label: string;
  capacity: number;
  status: TableStatus;
  notes?: string;
}

export type OrderType = 'mesa' | 'retirada' | 'entrega';
export type OrderStatus = 'recebido' | 'preparo' | 'pronto' | 'entregue' | 'cancelado';
export type PaymentMethod = 'pix' | 'cartao' | 'dinheiro';

export interface CartItem {
  id: string; // unique line key
  productId: string;
  name: string;
  imageUrl?: string;
  unitPrice: number;
  quantity: number;
  selectedExtras: ProductExtra[];
  notes: string;
}

export interface Order {
  id: string;
  code: number; // e.g. 1004
  userId?: string;
  customerName: string;
  type: OrderType;
  tableNumber?: number;
  deliveryAddress?: string;
  paymentMethod: PaymentMethod;
  changeFor?: number | null;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  discount: number;
  couponCode?: string;
  total: number;
  status: OrderStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  active: boolean;
}

export interface WaiterCall {
  id: string;
  tableNumber: number;
  reason: 'atendimento' | 'conta';
  customerName: string;
  createdAt: string;
  resolved: boolean;
}

export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6; // 0 = Domingo, 6 = Sábado
export type ScheduleMode = 'manual' | 'auto';

export interface DaySchedule {
  day: DayOfWeek;
  open: boolean;
  start: string; // HH:mm
  end: string; // HH:mm
}

export type NichePresetId = 'restaurante' | 'comercio' | 'clinica' | 'escritorio' | 'personalizado';

export interface BrandTheme {
  presetId: string;
  primary: string; // Main CTA & brand accent hex
  accent: string; // Secondary/success hex
  canvas: string; // Page background hex
  surface: string; // Card background hex
  ink: string; // Main text hex
}

export interface SplashConfig {
  enabled: boolean;
  imageUrl: string;
  backgroundColor: string;
  textColor: string;
  headline: string;
  subtitle: string;
  durationMs: number;
}

export interface PromoBanner {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  ctaLabel: string;
  categoryId?: string;
  active: boolean;
}

export interface BusinessLabels {
  catalogLabel: string; // e.g. "Cardápio", "Catálogo", "Serviços"
  cartLabel: string; // e.g. "Pedido feito", "Carrinho", "Agendamento"
  ordersLabel: string; // e.g. "Meus pedidos", "Meus agendamentos"
  dineInLabel: string; // e.g. "Na mesa", "No local", "Presencial"
  pickupLabel: string; // e.g. "Retirar", "Retirar na loja", "Online"
  deliveryLabel: string; // e.g. "Entrega", "Delivery", "Em domicílio"
  tableUnitLabel: string; // e.g. "Mesa", "Sala", "Guichê", "Unidade"
  waiterCallLabel: string; // e.g. "Chamar garçom", "Chamar atendente"
  searchPlaceholder: string; // e.g. "Buscar produto ou serviço..."
}

export interface BusinessRules {
  acceptPix: boolean;
  acceptCard: boolean;
  acceptCash: boolean;
  requireLoginToOrder: boolean;
  enableCoupons: boolean;
  enableWhatsAppCheckout: boolean;
  enableOrderNotes: boolean;
  enableWaiterCall: boolean;
  freeDeliveryAbove: number; // 0 = disabled
}

export interface StoreSettings {
  appName: string; // App display name (header, title, splash, PWA)
  name: string; // Company / Store legal or commercial name
  nichePresetId: NichePresetId;
  showLogoInHeader: boolean;
  welcomeTitle: string;
  tagline: string;
  aboutTitle: string;
  description: string;
  announcement: string;
  orderConfirmationMessage: string;
  heroImageUrl: string;
  logoImageUrl: string;
  phone: string;
  whatsapp: string;
  email: string;
  instagram: string;
  website: string;
  address: string;
  openingHours: string;
  scheduleMode: ScheduleMode;
  weeklySchedule: DaySchedule[];
  pixKey: string;
  pixHolder: string;
  isOpen: boolean;
  acceptDineIn: boolean;
  acceptPickup: boolean;
  acceptDelivery: boolean;
  deliveryFee: number;
  minDeliveryOrder: number;
  serviceFeePercent: number;
  estimatedTime: string;
  showUnavailableItems: boolean;
  theme: BrandTheme;
  splash: SplashConfig;
  banners: PromoBanner[];
  labels: BusinessLabels;
  businessRules: BusinessRules;
}

export interface AppDatabase {
  version: number;
  nextOrderCode: number;
  settings: StoreSettings;
  categories: Category[];
  products: Product[];
  tables: TableItem[];
  users: User[];
  orders: Order[];
  coupons: Coupon[];
  waiterCalls: WaiterCall[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

export type ActiveView = 'menu' | 'orders' | 'admin';
export type AdminTab =
  | 'overview'
  | 'branding'
  | 'orders'
  | 'products'
  | 'categories'
  | 'tables'
  | 'coupons'
  | 'users'
  | 'settings';
