import React, { useMemo, useState } from 'react';
import { Copy, Percent, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import type { Category, Product } from '../../types';
import { formatBRL, getEffectivePrice, parseBRLInput } from '../../utils/format';
import { FoodImage } from '../FoodImage';
import { AdminProductModal } from './AdminProductModal';

interface AdminProductsTabProps {
  products: Product[];
  categories: Category[];
  onSaveProduct: (product: Product, isNew: boolean) => void;
  onDuplicateProduct: (product: Product) => void;
  onToggleAvailable: (id: string) => void;
  onToggleFeatured: (id: string) => void;
  onDeleteProduct: (id: string) => void;
  onBulkAdjustPrices: (categoryId: string, percent: number, includePromo: boolean) => void;
}

export const AdminProductsTab: React.FC<AdminProductsTabProps> = ({
  products,
  categories,
  onSaveProduct,
  onDuplicateProduct,
  onToggleAvailable,
  onToggleFeatured,
  onDeleteProduct,
  onBulkAdjustPrices,
}) => {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused' | 'promo'>('all');
  const [editing, setEditing] = useState<Product | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkCategoryId, setBulkCategoryId] = useState('all');
  const [bulkPercentStr, setBulkPercentStr] = useState('5');
  const [bulkIncludePromo, setBulkIncludePromo] = useState(true);
  const [bulkError, setBulkError] = useState('');

  const catMap = useMemo(() => {
    const m = new Map<string, Category>();
    categories.forEach((c) => m.set(c.id, c));
    return m;
  }, [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products
      .filter((p) => {
        if (catFilter !== 'all' && p.categoryId !== catFilter) return false;
        if (statusFilter === 'active' && !p.available) return false;
        if (statusFilter === 'paused' && p.available) return false;
        if (statusFilter === 'promo' && !(p.promoPrice && p.promoPrice < p.price)) return false;
        if (q) {
          const hay = `${p.name} ${p.description} ${catMap.get(p.categoryId)?.name || ''}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }, [products, catFilter, statusFilter, search, catMap]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-ink">Produtos e serviços</h2>
          <p className="text-xs text-ink-muted tabular-nums">
            {products.length} cadastrados · {products.filter((p) => p.available).length} disponíveis ·{' '}
            {products.filter((p) => !p.available).length} pausados
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBulkOpen((v) => !v);
              setBulkError('');
            }}
            className={`inline-flex h-10 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              bulkOpen
                ? 'border-ink bg-ink text-surface'
                : 'border-line bg-surface text-ink hover:bg-surface-muted'
            }`}
          >
            <Percent className="h-3.5 w-3.5" />
            Reajustar preços
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(null);
              setModalOpen(true);
            }}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-xs font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Novo produto ou serviço
          </button>
        </div>
      </div>

      {bulkOpen && (
        <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5 space-y-3 animate-slide-up">
          <div>
            <p className="text-sm font-bold text-ink">Reajuste de preços em massa</p>
            <p className="text-xs text-ink-muted">
              Aplique um percentual positivo (aumento) ou negativo (desconto) em todos os itens ou em uma categoria.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={bulkCategoryId}
              onChange={(e) => setBulkCategoryId(e.target.value)}
              aria-label="Categoria para reajuste"
              className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
            >
              <option value="all">Todo o catálogo</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <input
              type="text"
              inputMode="decimal"
              value={bulkPercentStr}
              onChange={(e) => setBulkPercentStr(e.target.value)}
              placeholder="Ex: 10 ou -5"
              className="h-10 rounded-xl border border-line bg-canvas px-3 text-sm text-ink tabular-nums focus:border-brand focus:bg-surface focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const pct = parseBRLInput(bulkPercentStr);
                if (Number.isNaN(pct) || pct === 0 || pct <= -95 || pct > 300) {
                  setBulkError('Informe um percentual válido entre -94% e +300% (diferente de zero).');
                  return;
                }
                setBulkError('');
                onBulkAdjustPrices(bulkCategoryId, pct, bulkIncludePromo);
                setBulkOpen(false);
              }}
              className="h-10 rounded-xl bg-ink px-4 text-xs font-semibold text-surface hover:opacity-90 cursor-pointer"
            >
              Aplicar reajuste
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="inline-flex items-center gap-2 text-xs text-ink-muted cursor-pointer">
              <input
                type="checkbox"
                checked={bulkIncludePromo}
                onChange={(e) => setBulkIncludePromo(e.target.checked)}
                className="h-4 w-4 accent-brand"
              />
              Reajustar também preços promocionais ativos
            </label>
            {bulkError && <p className="text-xs font-medium text-[#991B1B]">{bulkError}</p>}
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou descrição..."
            className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-ink focus:border-brand focus:outline-none"
          />
        </div>
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          aria-label="Filtrar por categoria"
          className="h-10 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-brand focus:outline-none"
        >
          <option value="all">Todas as categorias</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex items-center gap-1 rounded-xl bg-surface-muted p-1 overflow-x-auto no-scrollbar">
          {(
            [
              ['all', 'Todos'],
              ['active', 'Ativos'],
              ['paused', 'Pausados'],
              ['promo', 'Ofertas'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`h-8 rounded-lg px-3 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === val
                  ? 'bg-surface text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Table / List */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface py-12 px-6 text-center">
          <p className="text-sm font-medium text-ink">Nenhum item encontrado</p>
          <p className="mt-1 text-xs text-ink-muted">Ajuste os filtros ou cadastre um novo produto ou serviço.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-surface divide-y divide-surface-muted">
          {filtered.map((product) => {
            const cat = catMap.get(product.categoryId);
            const eff = getEffectivePrice(product);
            const hasPromo = eff < product.price;
            const isConfirming = confirmDeleteId === product.id;

            return (
              <div
                key={product.id}
                className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-canvas/60 transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <FoodImage
                    src={product.imageUrl}
                    alt={product.name}
                    motif={product.fallbackMotif}
                    compact
                    className="h-14 w-16 shrink-0 rounded-xl border border-line"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-semibold text-ink truncate">{product.name}</p>
                      {product.featured && (
                        <Star className="h-3.5 w-3.5 shrink-0 fill-[#B45309] text-[#B45309]" aria-label="Destaque" />
                      )}
                    </div>
                    <p className="text-xs text-ink-muted truncate">
                      {cat?.name || 'Sem categoria'} · {product.kind === 'service' ? 'Serviço' : 'Produto'} ·{' '}
                      {product.available ? (
                        <span className="text-herb font-medium">Disponível</span>
                      ) : (
                        <span className="text-[#991B1B] font-medium">Pausado</span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end shrink-0">
                  <div className="text-left sm:text-right mr-2">
                    <p className="text-sm font-bold text-ink tabular-nums">{formatBRL(eff)}</p>
                    {hasPromo && (
                      <div className="flex items-center gap-1.5 sm:justify-end">
                        <span className="text-[11px] text-ink-subtle line-through tabular-nums">
                          {formatBRL(product.price)}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onSaveProduct(
                              { ...product, promoPrice: null, updatedAt: new Date().toISOString() },
                              false
                            )
                          }
                          className="text-[10px] font-semibold text-brand hover:underline cursor-pointer"
                        >
                          Remover oferta
                        </button>
                      </div>
                    )}
                  </div>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-[#991B1B] font-medium">Excluir?</span>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteProduct(product.id);
                          setConfirmDeleteId(null);
                        }}
                        className="h-8 rounded-lg bg-[#991B1B] px-2.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        Sim
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink cursor-pointer"
                      >
                        Não
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleAvailable(product.id)}
                        className={`h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                          product.available
                            ? 'border-line bg-surface text-ink-muted hover:bg-surface-muted'
                            : 'border-herb/40 bg-herb-tint text-herb'
                        }`}
                      >
                        {product.available ? 'Pausar' : 'Ativar'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFeatured(product.id)}
                        title={product.featured ? 'Remover destaque' : 'Marcar como destaque'}
                        aria-label={product.featured ? 'Remover destaque' : 'Marcar como destaque'}
                        className={`flex h-8 w-8 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                          product.featured
                            ? 'border-[#B45309]/40 bg-[#FEF6E7] text-[#B45309]'
                            : 'border-line bg-surface text-ink-subtle hover:text-ink'
                        }`}
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateProduct(product)}
                        title="Duplicar item"
                        aria-label="Duplicar item"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditing(product);
                          setModalOpen(true);
                        }}
                        title="Editar item"
                        aria-label="Editar item"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-surface-muted cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(product.id)}
                        title="Excluir item"
                        aria-label="Excluir item"
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-surface text-ink-subtle hover:bg-[#FEF2F2] hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AdminProductModal
        open={modalOpen}
        product={editing}
        categories={categories}
        onClose={() => setModalOpen(false)}
        onSave={onSaveProduct}
      />
    </div>
  );
};
