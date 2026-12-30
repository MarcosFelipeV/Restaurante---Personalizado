import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, Plus, Trash2, Upload, X } from 'lucide-react';
import { PRESET_GALLERY } from '../../db/seed';
import type { Category, Product, ProductExtra, ProductKind } from '../../types';
import { compressImageFile, generateId, parseBRLInput } from '../../utils/format';
import { FoodImage } from '../FoodImage';

interface AdminProductModalProps {
  open: boolean;
  product: Product | null;
  categories: Category[];
  onClose: () => void;
  onSave: (product: Product, isNew: boolean) => void;
}

const MOTIF_OPTIONS: Array<{ value: NonNullable<Product['fallbackMotif']>; label: string }> = [
  { value: 'pf', label: 'Prato feito' },
  { value: 'marmitex', label: 'Marmitex' },
  { value: 'feijoada', label: 'Da panela / caldo' },
  { value: 'porcao', label: 'Porção / petisco' },
  { value: 'bebida', label: 'Bebida' },
  { value: 'sobremesa', label: 'Sobremesa' },
  { value: 'servico', label: 'Serviço' },
  { value: 'geral', label: 'Geral' },
];

export const AdminProductModal: React.FC<AdminProductModalProps> = ({
  open,
  product,
  categories,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [kind, setKind] = useState<ProductKind>('product');
  const [priceStr, setPriceStr] = useState('');
  const [promoStr, setPromoStr] = useState('');
  const [prepTimeStr, setPrepTimeStr] = useState('15');
  const [serves, setServes] = useState('1 pessoa');
  const [imageUrl, setImageUrl] = useState('');
  const [fallbackMotif, setFallbackMotif] = useState<NonNullable<Product['fallbackMotif']>>('pf');
  const [available, setAvailable] = useState(true);
  const [featured, setFeatured] = useState(false);
  const [extras, setExtras] = useState<ProductExtra[]>([]);
  const [newExtraName, setNewExtraName] = useState('');
  const [newExtraPrice, setNewExtraPrice] = useState('');
  const [showGallery, setShowGallery] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lastInitKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!open) {
      lastInitKeyRef.current = null;
      return;
    }
    const initKey = product ? `edit:${product.id}` : 'new';
    if (lastInitKeyRef.current === initKey) return;
    lastInitKeyRef.current = initKey;

    setError('');
    setShowGallery(false);
    setNewExtraName('');
    setNewExtraPrice('');
    if (product) {
      setName(product.name);
      setDescription(product.description);
      setCategoryId(product.categoryId || categories[0]?.id || '');
      setKind(product.kind || 'product');
      setPriceStr(product.price.toFixed(2).replace('.', ','));
      setPromoStr(
        typeof product.promoPrice === 'number' && product.promoPrice > 0
          ? product.promoPrice.toFixed(2).replace('.', ',')
          : ''
      );
      setPrepTimeStr(String(product.prepTimeMinutes ?? 15));
      setServes(product.serves || '1 pessoa');
      setImageUrl(product.imageUrl || '');
      setFallbackMotif(product.fallbackMotif || 'geral');
      setAvailable(product.available);
      setFeatured(product.featured);
      setExtras(product.extras ? product.extras.map((e) => ({ ...e })) : []);
    } else {
      setName('');
      setDescription('');
      setCategoryId(categories[0]?.id || '');
      setKind('product');
      setPriceStr('');
      setPromoStr('');
      setPrepTimeStr('15');
      setServes('1 unidade');
      setImageUrl('');
      setFallbackMotif('geral');
      setAvailable(true);
      setFeatured(false);
      setExtras([]);
    }
  }, [open, product, categories]);

  if (!open) return null;

  const parseMoney = (raw: string): number => parseBRLInput(raw);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 960, 0.78);
      setImageUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar a imagem.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddExtra = () => {
    const cleanName = newExtraName.trim();
    const parsedPrice = parseMoney(newExtraPrice || '0');
    if (!cleanName) return;
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setError('Informe um preço válido para o adicional.');
      return;
    }
    setExtras((prev) => [
      ...prev,
      { id: generateId('ext'), name: cleanName, price: Math.round(parsedPrice * 100) / 100 },
    ]);
    setNewExtraName('');
    setNewExtraPrice('');
    setError('');
  };

  const handleRemoveExtra = (id: string) => {
    setExtras((prev) => prev.filter((e) => e.id !== id));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanName = name.trim();
    const cleanDesc = description.trim();
    const price = parseMoney(priceStr);
    const promo = promoStr.trim() ? parseMoney(promoStr) : null;
    const prepTime = Math.max(0, Math.round(prepTimeStr.trim() === '' ? 0 : Number(prepTimeStr) || 0));

    if (!cleanName) {
      setError('Informe o nome do produto ou serviço.');
      return;
    }
    if (!categoryId) {
      setError('Crie ou selecione uma categoria antes de salvar.');
      return;
    }
    if (Number.isNaN(price) || price <= 0) {
      setError('Informe um preço maior que zero.');
      return;
    }
    if (promo !== null && (Number.isNaN(promo) || promo <= 0 || promo >= price)) {
      setError('O preço promocional deve ser maior que zero e menor que o preço normal.');
      return;
    }

    const now = new Date().toISOString();
    const saved: Product = {
      id: product ? product.id : generateId(kind === 'service' ? 'serv' : 'prod'),
      categoryId,
      kind,
      name: cleanName,
      description: cleanDesc || 'Disponível para pedido pelo aplicativo.',
      price: Math.round(price * 100) / 100,
      promoPrice: promo !== null ? Math.round(promo * 100) / 100 : null,
      imageUrl: imageUrl.trim(),
      fallbackMotif,
      prepTimeMinutes: prepTime,
      serves: serves.trim() || '1 unidade',
      available,
      featured,
      extras,
      createdAt: product ? product.createdAt : now,
      updatedAt: now,
    };

    onSave(saved, !product);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4 animate-fade-in"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-product-title"
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="flex w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl sm:rounded-2xl bg-surface shadow-xl animate-slide-up max-h-[92vh]"
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-4">
          <h2 id="admin-product-title" className="font-display text-lg font-bold text-ink">
            {product ? 'Editar item do catálogo' : 'Novo produto ou serviço'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-muted cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Image manager */}
          <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-4 items-start">
            <FoodImage
              src={imageUrl}
              alt={name || 'Prévia do item'}
              motif={fallbackMotif}
              className="aspect-[4/3] w-full rounded-xl border border-line"
            />
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-ink">Foto do item</p>
              <div className="flex flex-wrap gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink hover:bg-surface-muted active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Processando...' : 'Enviar foto'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGallery((s) => !s)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-surface-muted transition-colors cursor-pointer"
                >
                  <ImagePlus className="h-3.5 w-3.5" />
                  Galeria pronta
                </button>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageUrl('')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-[#991B1B] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remover foto
                  </button>
                )}
              </div>
              <input
                type="text"
                value={imageUrl.startsWith('data:') ? '' : imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder={
                  imageUrl.startsWith('data:')
                    ? 'Imagem carregada do dispositivo (clique em Remover para trocar por link)'
                    : 'Ou cole o link (URL) de uma imagem...'
                }
                className="h-9 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink placeholder:text-ink-subtle focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>
          </div>

          {showGallery && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 rounded-xl border border-line bg-canvas p-2.5">
              {PRESET_GALLERY.map((item) => (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => {
                    setImageUrl(item.url);
                    setShowGallery(false);
                  }}
                  title={item.label}
                  className={`overflow-hidden rounded-lg border-2 transition-all cursor-pointer ${
                    imageUrl === item.url ? 'border-brand' : 'border-transparent hover:border-ink-subtle'
                  }`}
                >
                  <img src={item.url} alt={item.label} className="aspect-[4/3] w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {/* Core fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="prod-name" className="block text-xs font-medium text-ink-muted mb-1.5">
                Nome *
              </label>
              <input
                id="prod-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Combo Executivo, Corte Premium ou Consulta"
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-cat" className="block text-xs font-medium text-ink-muted mb-1.5">
                Categoria *
              </label>
              <select
                id="prod-cat"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {!c.active ? '(Oculta)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-kind" className="block text-xs font-medium text-ink-muted mb-1.5">
                Tipo
              </label>
              <select
                id="prod-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as ProductKind)}
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              >
                <option value="product">Produto</option>
                <option value="service">Serviço / Pacote</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="prod-desc" className="block text-xs font-medium text-ink-muted mb-1.5">
                Descrição
              </label>
              <textarea
                id="prod-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Descreva diferenciais, itens inclusos ou detalhes do produto/serviço..."
                className="w-full rounded-xl border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none resize-none"
              />
            </div>

            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-ink-muted mb-1.5">
                Preço normal (R$) *
              </label>
              <input
                id="prod-price"
                type="text"
                inputMode="decimal"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                placeholder="29,90"
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-promo" className="block text-xs font-medium text-ink-muted mb-1.5">
                Preço promocional (R$, opcional)
              </label>
              <input
                id="prod-promo"
                type="text"
                inputMode="decimal"
                value={promoStr}
                onChange={(e) => setPromoStr(e.target.value)}
                placeholder="Deixe vazio se não houver"
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="prod-serves" className="block text-xs font-medium text-ink-muted mb-1.5">
                Unidade / Tamanho / Duração
              </label>
              <input
                id="prod-serves"
                type="text"
                value={serves}
                onChange={(e) => setServes(e.target.value)}
                placeholder="Ex: 1 unidade, 500ml, 45 min"
                className="h-11 w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="prod-prep" className="block text-xs font-medium text-ink-muted mb-1.5">
                  Tempo estimado (min)
                </label>
                <input
                  id="prod-prep"
                  type="number"
                  min={0}
                  max={240}
                  value={prepTimeStr}
                  onChange={(e) => setPrepTimeStr(e.target.value)}
                  className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="prod-motif" className="block text-xs font-medium text-ink-muted mb-1.5">
                  Ícone sem foto
                </label>
                <select
                  id="prod-motif"
                  value={fallbackMotif}
                  onChange={(e) => setFallbackMotif(e.target.value as NonNullable<Product['fallbackMotif']>)}
                  className="h-11 w-full rounded-xl border border-line bg-canvas px-2.5 text-xs text-ink focus:border-brand focus:bg-surface focus:outline-none"
                >
                  {MOTIF_OPTIONS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Extras */}
          <div className="border-t border-line pt-4 space-y-3">
            <p className="text-xs font-semibold text-ink">Adicionais / opcionais</p>
            {extras.length > 0 && (
              <div className="divide-y divide-surface-muted rounded-xl border border-line px-3">
                {extras.map((ex) => (
                  <div key={ex.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                    <span className="text-ink truncate">{ex.name}</span>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-xs font-medium text-ink-muted tabular-nums">
                        + R$ {ex.price.toFixed(2).replace('.', ',')}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveExtra(ex.id)}
                        aria-label={`Remover ${ex.name}`}
                        className="text-ink-subtle hover:text-[#991B1B] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={newExtraName}
                onChange={(e) => setNewExtraName(e.target.value)}
                placeholder="Nome do adicional (ex: Embalagem presente)"
                className="h-10 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
              <input
                type="text"
                inputMode="decimal"
                value={newExtraPrice}
                onChange={(e) => setNewExtraPrice(e.target.value)}
                placeholder="Preço (ex: 5,00)"
                className="h-10 sm:w-32 rounded-xl border border-line bg-canvas px-3 text-sm tabular-nums text-ink focus:border-brand focus:bg-surface focus:outline-none"
              />
              <button
                type="button"
                onClick={handleAddExtra}
                className="inline-flex h-10 items-center justify-center gap-1 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Incluir
              </button>
            </div>
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t border-line pt-4">
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-ink">Disponível no catálogo</p>
                <p className="text-xs text-ink-muted">Clientes podem pedir este item</p>
              </div>
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
                className="h-5 w-5 accent-brand cursor-pointer"
              />
            </label>
            <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas px-4 py-3 cursor-pointer">
              <div>
                <p className="text-sm font-medium text-ink">Destacar (Mais pedido)</p>
                <p className="text-xs text-ink-muted">Aparece no topo e no filtro</p>
              </div>
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-5 w-5 accent-brand cursor-pointer"
              />
            </label>
          </div>

          {error && (
            <p className="rounded-xl bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#991B1B]" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-line bg-surface px-6 py-4 pb-safe">
          <button
            type="button"
            onClick={onClose}
            className="h-11 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-ink hover:bg-surface-muted cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="submit"
            className="h-11 rounded-xl bg-brand px-6 text-sm font-semibold text-brand-fg hover:bg-brand-hover active:scale-[0.98] transition-all cursor-pointer"
          >
            {product ? 'Salvar alterações' : 'Adicionar ao catálogo'}
          </button>
        </div>
      </form>
    </div>
  );
};
