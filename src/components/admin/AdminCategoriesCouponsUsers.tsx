import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Eye, EyeOff, KeyRound, Pencil, Plus, ShieldCheck, Trash2, UserRound } from 'lucide-react';
import type { Category, Coupon, Order, Product, User, UserRole } from '../../types';
import { formatBRL, formatDate, generateId, normalizeName, parseBRLInput } from '../../utils/format';

/* ========================= CATEGORIES TAB ========================= */

interface AdminCategoriesTabProps {
  categories: Category[];
  products: Product[];
  onSaveCategory: (cat: Category, isNew: boolean) => void;
  onMoveCategory: (id: string, direction: -1 | 1) => void;
  onDeleteCategory: (id: string) => void;
}

export const AdminCategoriesTab: React.FC<AdminCategoriesTabProps> = ({
  categories,
  products,
  onSaveCategory,
  onMoveCategory,
  onDeleteCategory,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const sorted = [...categories].sort((a, b) => a.order - b.order);

  const startEdit = (cat: Category) => {
    setEditingId(cat.id);
    setName(cat.name);
    setDescription(cat.description);
    setActive(cat.active);
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setDescription('');
    setActive(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (editingId) {
      const existing = categories.find((c) => c.id === editingId);
      if (!existing) return;
      onSaveCategory({ ...existing, name: name.trim(), description: description.trim(), active }, false);
    } else {
      const maxOrder = categories.reduce((m, c) => Math.max(m, c.order), 0);
      onSaveCategory(
        { id: generateId('cat'), name: name.trim(), description: description.trim(), order: maxOrder + 1, active },
        true
      );
    }
    resetForm();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-ink">Categorias do catálogo</h2>
        <p className="text-xs text-ink-muted">
          Crie, renomeie, oculte ou altere a ordem das seções exibidas para os clientes.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-line bg-surface p-5 space-y-4">
        <p className="text-sm font-semibold text-ink">
          {editingId ? 'Editar categoria' : 'Adicionar nova categoria'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nome da categoria (ex: Destaques)"
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição curta (opcional)"
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            Visível no catálogo
          </label>
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="h-9 rounded-xl border border-line px-3.5 text-xs font-medium text-ink cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingId ? 'Salvar' : 'Criar categoria'}
            </button>
          </div>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface divide-y divide-surface-muted">
        {sorted.map((cat, idx) => {
          const itemCount = products.filter((p) => p.categoryId === cat.id).length;
          const isConfirming = confirmDeleteId === cat.id;
          return (
            <div key={cat.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">
                  {cat.name}{' '}
                  {!cat.active && <span className="text-xs font-normal text-ink-subtle">(Oculta)</span>}
                </p>
                <p className="text-xs text-ink-muted tabular-nums">
                  {itemCount} {itemCount === 1 ? 'item' : 'itens'}
                  {cat.description ? ` · ${cat.description}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => onMoveCategory(cat.id, -1)}
                  aria-label="Mover para cima"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-muted disabled:opacity-30 hover:bg-surface-muted cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === sorted.length - 1}
                  onClick={() => onMoveCategory(cat.id, 1)}
                  aria-label="Mover para baixo"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-muted disabled:opacity-30 hover:bg-surface-muted cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onSaveCategory({ ...cat, active: !cat.active }, false)}
                  title={cat.active ? 'Ocultar categoria' : 'Mostrar categoria'}
                  aria-label={cat.active ? 'Ocultar categoria' : 'Mostrar categoria'}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                    cat.active
                      ? 'border-line text-herb hover:bg-herb-tint'
                      : 'border-line text-ink-subtle hover:bg-surface-muted'
                  }`}
                >
                  {cat.active ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => startEdit(cat)}
                  aria-label="Editar categoria"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                {sorted.length > 1 &&
                  (isConfirming ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCategory(cat.id);
                          setConfirmDeleteId(null);
                          if (editingId === cat.id) resetForm();
                        }}
                        className="h-8 rounded-lg bg-[#991B1B] px-2.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Excluir
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 rounded-lg border border-line px-2 text-xs text-ink cursor-pointer"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(cat.id)}
                      aria-label="Excluir categoria"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-subtle hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ========================= COUPONS TAB ========================= */

interface AdminCouponsTabProps {
  coupons: Coupon[];
  onSaveCoupon: (coupon: Coupon, isNew: boolean) => void;
  onToggleCoupon: (id: string) => void;
  onDeleteCoupon: (id: string) => void;
}

export const AdminCouponsTab: React.FC<AdminCouponsTabProps> = ({
  coupons,
  onSaveCoupon,
  onToggleCoupon,
  onDeleteCoupon,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percent' | 'fixed'>('percent');
  const [valueStr, setValueStr] = useState('10');
  const [minOrderStr, setMinOrderStr] = useState('25');
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setCode('');
    setDescription('');
    setDiscountType('percent');
    setValueStr('10');
    setMinOrderStr('25');
    setActive(true);
    setError('');
  };

  const startEdit = (coupon: Coupon) => {
    setEditingId(coupon.id);
    setCode(coupon.code);
    setDescription(coupon.description);
    setDiscountType(coupon.discountType);
    setValueStr(String(coupon.value).replace('.', ','));
    setMinOrderStr(String(coupon.minOrder).replace('.', ','));
    setActive(coupon.active);
    setError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanCode = code.trim().toUpperCase().replace(/\s+/g, '');
    const value = parseBRLInput(valueStr);
    const minOrder = minOrderStr.trim() ? parseBRLInput(minOrderStr) : 0;

    if (!cleanCode) {
      setError('Informe o código do cupom.');
      return;
    }
    const duplicate = coupons.some((c) => c.code.toUpperCase() === cleanCode && c.id !== editingId);
    if (duplicate) {
      setError('Já existe um cupom com este código.');
      return;
    }
    if (Number.isNaN(value) || value <= 0) {
      setError('Informe um valor de desconto maior que zero.');
      return;
    }
    if (discountType === 'percent' && value > 100) {
      setError('O percentual de desconto não pode ultrapassar 100%.');
      return;
    }
    if (Number.isNaN(minOrder) || minOrder < 0) {
      setError('Informe um pedido mínimo válido.');
      return;
    }

    onSaveCoupon(
      {
        id: editingId || generateId('cpn'),
        code: cleanCode,
        description:
          description.trim() ||
          `${discountType === 'percent' ? `${value}%` : formatBRL(value)} de desconto`,
        discountType,
        value: Math.round(value * 100) / 100,
        minOrder: Math.max(0, Math.round(minOrder * 100) / 100),
        active,
      },
      !editingId
    );
    resetForm();
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-ink">Cupons de desconto</h2>
        <p className="text-xs text-ink-muted">
          Crie, edite, pause ou exclua códigos promocionais aplicáveis ao finalizar o pedido.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="rounded-2xl border border-line bg-surface p-5 space-y-4">
        <p className="text-sm font-semibold text-ink">
          {editingId ? 'Editar cupom' : 'Novo cupom'}
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Código (ex: SEXTA15)"
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink uppercase font-mono focus:border-brand focus:bg-surface focus:outline-none"
          />
          <select
            value={discountType}
            onChange={(e) => setDiscountType(e.target.value as 'percent' | 'fixed')}
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
          >
            <option value="percent">Percentual (%)</option>
            <option value="fixed">Valor fixo (R$)</option>
          </select>
          <input
            type="text"
            inputMode="decimal"
            value={valueStr}
            onChange={(e) => setValueStr(e.target.value)}
            placeholder={discountType === 'percent' ? 'Ex: 10' : 'Ex: 5,00'}
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink tabular-nums focus:border-brand focus:bg-surface focus:outline-none"
          />
          <input
            type="text"
            inputMode="decimal"
            value={minOrderStr}
            onChange={(e) => setMinOrderStr(e.target.value)}
            placeholder="Mínimo (R$)"
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink tabular-nums focus:border-brand focus:bg-surface focus:outline-none"
          />
        </div>
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Descrição interna / regra (opcional)"
            className="h-10 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
          />
          <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer whitespace-nowrap">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="h-4 w-4 accent-brand"
            />
            Ativo
          </label>
          <div className="flex items-center gap-2">
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="h-10 rounded-xl border border-line px-3.5 text-xs font-medium text-ink cursor-pointer"
              >
                Cancelar
              </button>
            )}
            <button
              type="submit"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand px-5 text-xs font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingId ? 'Salvar cupom' : 'Criar cupom'}
            </button>
          </div>
        </div>
        {error && <p className="text-xs font-medium text-[#991B1B]">{error}</p>}
      </form>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface divide-y divide-surface-muted">
        {coupons.length === 0 ? (
          <p className="p-8 text-center text-sm text-ink-muted">Nenhum cupom cadastrado.</p>
        ) : (
          coupons.map((c) => {
            const isConfirming = confirmDeleteId === c.id;
            return (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-mono text-sm font-bold text-ink">
                    {c.code}{' '}
                    <span className="font-sans text-xs font-semibold text-brand">
                      {c.discountType === 'percent' ? `${c.value}%` : formatBRL(c.value)}
                    </span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    {c.description} · Mínimo {formatBRL(c.minOrder)} ·{' '}
                    <span className={c.active ? 'text-herb font-medium' : 'text-ink-subtle'}>
                      {c.active ? 'Ativo' : 'Pausado'}
                    </span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCoupon(c.id);
                          setConfirmDeleteId(null);
                          if (editingId === c.id) resetForm();
                        }}
                        className="h-8 rounded-lg bg-[#991B1B] px-2.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Excluir
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 rounded-lg border border-line px-2 text-xs text-ink cursor-pointer"
                      >
                        Não
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleCoupon(c.id)}
                        className="h-8 rounded-lg border border-line px-3 text-xs font-medium text-ink hover:bg-surface-muted cursor-pointer"
                      >
                        {c.active ? 'Pausar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(c)}
                        aria-label={`Editar cupom ${c.code}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink hover:bg-surface-muted cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(c.id)}
                        aria-label={`Excluir cupom ${c.code}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-subtle hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

/* ========================= USERS TAB ========================= */

interface AdminUsersTabProps {
  users: User[];
  orders: Order[];
  currentUser: User;
  onAddUser: (user: User) => void;
  onToggleRole: (userId: string) => void;
  onResetPin: (userId: string, newPin: string) => void;
  onDeleteUser: (userId: string) => void;
}

export const AdminUsersTab: React.FC<AdminUsersTabProps> = ({
  users,
  orders,
  currentUser,
  onAddUser,
  onToggleRole,
  onResetPin,
  onDeleteUser,
}) => {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [pin, setPin] = useState('');
  const [role, setRole] = useState<UserRole>('customer');
  const [error, setError] = useState('');
  const [resetId, setResetId] = useState<string | null>(null);
  const [newPin, setNewPin] = useState('');
  const [resetError, setResetError] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const adminCount = users.filter((u) => u.role === 'admin').length;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!firstName.trim() || !lastName.trim()) {
      setError('Informe primeiro e último nome.');
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('A senha precisa ter exatamente 4 números.');
      return;
    }
    const exactDuplicate = users.some(
      (u) =>
        normalizeName(u.firstName) === normalizeName(firstName) &&
        normalizeName(u.lastName) === normalizeName(lastName) &&
        u.pin === pin
    );
    if (exactDuplicate) {
      setError('Já existe um usuário com esses mesmos nomes e essa mesma senha. Escolha outra senha de 4 dígitos.');
      return;
    }
    onAddUser({
      id: generateId('usr'),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      pin,
      role,
      createdAt: new Date().toISOString(),
    });
    setFirstName('');
    setLastName('');
    setPin('');
    setRole('customer');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-ink">Usuários e administradores</h2>
        <p className="text-xs text-ink-muted tabular-nums">
          {users.length} cadastrados · {adminCount}{' '}
          {adminCount === 1 ? 'administrador' : 'administradores'}
        </p>
      </div>

      <form onSubmit={handleCreate} className="rounded-2xl border border-line bg-surface p-5 space-y-3">
        <p className="text-sm font-semibold text-ink">Cadastrar novo usuário</p>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <input
            type="text"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            placeholder="Primeiro nome"
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
          />
          <input
            type="text"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            placeholder="Último nome"
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
          />
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="PIN (4 dígitos)"
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink font-mono focus:border-brand focus:bg-surface focus:outline-none"
          />
          <select
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
          >
            <option value="customer">Cliente</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
        {error && <p className="text-xs font-medium text-[#991B1B]">{error}</p>}
        <button
          type="submit"
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg hover:bg-brand-hover cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          Adicionar usuário
        </button>
      </form>

      <div className="overflow-hidden rounded-2xl border border-line bg-surface divide-y divide-surface-muted">
        {users.map((u) => {
          const isSelf = u.id === currentUser.id;
          const isLastAdmin = u.role === 'admin' && adminCount <= 1;
          const orderCount = orders.filter((o) => o.userId === u.id).length;

          return (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-ink-muted">
                  {u.role === 'admin' ? <ShieldCheck className="h-4 w-4 text-brand" /> : <UserRound className="h-4 w-4" />}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">
                    {u.firstName} {u.lastName} {isSelf && <span className="text-xs font-normal text-ink-subtle">(você)</span>}
                  </p>
                  <p className="text-xs text-ink-muted tabular-nums">
                    {u.role === 'admin' ? 'Administrador' : 'Cliente'} · Desde {formatDate(u.createdAt)} ·{' '}
                    {orderCount} {orderCount === 1 ? 'pedido' : 'pedidos'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {resetId === u.id ? (
                  <div className="flex flex-col items-end gap-1">
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        value={newPin}
                        onChange={(e) => {
                          setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setResetError('');
                        }}
                        placeholder="4 dígitos"
                        className="h-8 w-20 rounded-lg border border-line bg-canvas px-2 text-xs text-ink font-mono focus:border-brand focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={!/^\d{4}$/.test(newPin)}
                        onClick={() => {
                          const conflict = users.some(
                            (other) =>
                              other.id !== u.id &&
                              normalizeName(other.firstName) === normalizeName(u.firstName) &&
                              normalizeName(other.lastName) === normalizeName(u.lastName) &&
                              other.pin === newPin
                          );
                          if (conflict) {
                            setResetError('Outra conta com esse mesmo nome já usa esse PIN.');
                            return;
                          }
                          onResetPin(u.id, newPin);
                          setResetId(null);
                          setNewPin('');
                          setResetError('');
                        }}
                        className="h-8 rounded-lg bg-herb px-2.5 text-xs font-semibold text-white disabled:opacity-40 cursor-pointer"
                      >
                        Salvar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetId(null);
                          setNewPin('');
                          setResetError('');
                        }}
                        className="h-8 rounded-lg border border-line px-2 text-xs text-ink cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                    {resetError && <p className="text-[11px] font-medium text-[#991B1B]">{resetError}</p>}
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isLastAdmin}
                      onClick={() => onToggleRole(u.id)}
                      className="h-8 rounded-lg border border-line px-2.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-40 cursor-pointer"
                    >
                      {u.role === 'admin' ? 'Tornar cliente' : 'Tornar admin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setResetId(u.id);
                        setNewPin('');
                        setResetError('');
                      }}
                      title="Redefinir senha"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-medium text-ink-muted hover:bg-surface-muted cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      PIN
                    </button>
                    {!isSelf && !isLastAdmin && (
                      confirmDeleteId === u.id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteUser(u.id);
                              setConfirmDeleteId(null);
                            }}
                            className="h-8 rounded-lg bg-[#991B1B] px-2.5 text-xs font-semibold text-white cursor-pointer"
                          >
                            Excluir
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 rounded-lg border border-line px-2 text-xs text-ink cursor-pointer"
                          >
                            Não
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(u.id)}
                          aria-label={`Excluir ${u.firstName}`}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-line text-ink-subtle hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
