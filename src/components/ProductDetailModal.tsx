import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import type { Product, ProductExtra } from '../types';
import { formatBRL, getEffectivePrice } from '../utils/format';
import { FoodImage } from './FoodImage';

interface ProductDetailModalProps {
  product: Product | null;
  categoryName: string;
  storeOpen: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number, extras: ProductExtra[], notes: string) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  categoryName,
  storeOpen,
  onClose,
  onAddToCart,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [selectedExtraIds, setSelectedExtraIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (product) {
      setQuantity(1);
      setSelectedExtraIds([]);
      setNotes('');
    }
  }, [product]);

  if (!product) return null;

  const effectivePrice = getEffectivePrice(product);
  const hasPromo = effectivePrice < product.price;
  const selectedExtras = product.extras.filter((e) => selectedExtraIds.includes(e.id));
  const extrasSum = selectedExtras.reduce((sum, e) => sum + e.price, 0);
  const lineTotal = (effectivePrice + extrasSum) * quantity;
  const canOrder = product.available && storeOpen;

  const toggleExtra = (id: string) => {
    setSelectedExtraIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirm = () => {
    if (!canOrder) return;
    onAddToCart(product, quantity, selectedExtras, notes.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
    >
      <div
        className="flex w-full max-w-xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-surface shadow-xl animate-slide-up max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Media */}
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-surface-muted">
          <FoodImage
            src={product.imageUrl}
            alt={product.name}
            motif={product.fallbackMotif}
            className="h-full w-full"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes do item"
            className="absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-xl bg-surface/95 text-ink shadow-sm hover:bg-surface active:scale-95 transition-all cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable details */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <p className="text-xs font-medium text-ink-muted">
              {categoryName}
              {product.serves.trim() && (
                <>
                  <span aria-hidden="true"> · </span>
                  {product.serves}
                </>
              )}
              {product.prepTimeMinutes > 0 && (
                <>
                  <span aria-hidden="true"> · </span>
                  {product.prepTimeMinutes} min
                </>
              )}
              {product.kind === 'service' ? ' · Serviço' : ''}
            </p>
            <h2 id="product-modal-title" className="mt-1.5 font-display text-2xl font-bold text-ink text-balance">
              {product.name}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{product.description}</p>

            <div className="mt-3 flex items-baseline gap-2.5">
              <span className="text-xl font-bold text-ink tabular-nums">
                {formatBRL(effectivePrice)}
              </span>
              {hasPromo && (
                <span className="text-sm text-ink-muted/70 line-through tabular-nums">
                  {formatBRL(product.price)}
                </span>
              )}
              {hasPromo && (
                <span className="text-xs font-semibold text-brand">Oferta</span>
              )}
            </div>
          </div>

          {/* Extras */}
          {product.extras.length > 0 && (
            <div className="border-t border-line pt-4">
              <div className="flex items-baseline justify-between mb-3">
                <h3 className="text-sm font-semibold text-ink">Adicionais opcionais</h3>
                <span className="text-xs text-ink-muted">Escolha quantos quiser</span>
              </div>
              <div className="divide-y divide-surface-muted">
                {product.extras.map((extra) => {
                  const checked = selectedExtraIds.includes(extra.id);
                  return (
                    <button
                      key={extra.id}
                      type="button"
                      onClick={() => toggleExtra(extra.id)}
                      className="flex w-full items-center justify-between gap-3 py-3 text-left hover:bg-canvas px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                            checked
                              ? 'border-brand bg-brand text-brand-fg'
                              : 'border-line bg-surface'
                          }`}
                        >
                          {checked && <Check className="h-3.5 w-3.5" />}
                        </span>
                        <span className="text-sm font-medium text-ink truncate">
                          {extra.name}
                        </span>
                      </span>
                      <span className="text-sm font-medium text-ink-muted tabular-nums shrink-0">
                        + {formatBRL(extra.price)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Notes */}
          <div className="border-t border-line pt-4">
            <label htmlFor="item-notes" className="block text-sm font-semibold text-ink mb-1.5">
              Alguma observação?
            </label>
            <textarea
              id="item-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Escreva preferências, detalhes ou observações..."
              maxLength={220}
              className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/60 focus:border-brand focus:bg-surface focus:outline-none resize-none transition-colors"
            />
          </div>
        </div>

        {/* Sticky action bar */}
        <div className="border-t border-line bg-surface px-6 py-4 pb-safe">
          {!product.available ? (
            <p className="py-2 text-center text-sm font-medium text-ink-muted">
              Este item está temporariamente indisponível.
            </p>
          ) : !storeOpen ? (
            <p className="py-2 text-center text-sm font-medium text-ink-muted">
              Atendimento fechado para novos pedidos no momento.
            </p>
          ) : (
            <div className="flex items-center gap-3">
              <div className="flex h-12 items-center rounded-xl border border-line bg-canvas">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  aria-label="Diminuir quantidade"
                  className="flex h-12 w-11 items-center justify-center text-ink disabled:opacity-35 hover:bg-surface-muted rounded-l-xl transition-colors cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-semibold tabular-nums text-ink">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Aumentar quantidade"
                  className="flex h-12 w-11 items-center justify-center text-ink hover:bg-surface-muted rounded-r-xl transition-colors cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
              <button
                type="button"
                onClick={handleConfirm}
                className="flex flex-1 h-12 items-center justify-between gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] active:bg-brand-active transition-all cursor-pointer"
              >
                <span>Adicionar</span>
                <span className="tabular-nums">{formatBRL(lineTotal)}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
