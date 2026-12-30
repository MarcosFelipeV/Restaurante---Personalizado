import React, { useEffect, useState } from 'react';
import { CakeSlice, CupSoda, Flame, Package, Soup, Utensils, UtensilsCrossed } from 'lucide-react';
import type { Product } from '../types';

interface FoodImageProps {
  src?: string;
  alt: string;
  motif?: Product['fallbackMotif'];
  className?: string;
  imgClassName?: string;
  compact?: boolean;
}

const MOTIF_CONFIG: Record<
  NonNullable<Product['fallbackMotif']>,
  { bg: string; iconColor: string; label: string; Icon: React.FC<{ className?: string }> }
> = {
  pf: { bg: 'bg-[#F2EFE9]', iconColor: 'text-brand/75', label: 'Destaque', Icon: Utensils },
  marmitex: { bg: 'bg-[#EFEFE9]', iconColor: 'text-[#A85D1E]/75', label: 'Produto', Icon: Package },
  feijoada: { bg: 'bg-[#EDEBE6]', iconColor: 'text-[#5C3A21]/75', label: 'Especial', Icon: Soup },
  porcao: { bg: 'bg-[#F4EFE8]', iconColor: 'text-[#B45309]/75', label: 'Combo', Icon: Flame },
  bebida: { bg: 'bg-[#EDF2EF]', iconColor: 'text-herb/75', label: 'Bebida', Icon: CupSoda },
  sobremesa: { bg: 'bg-[#F5EFEA]', iconColor: 'text-[#B45309]/75', label: 'Doce', Icon: CakeSlice },
  servico: { bg: 'bg-[#ECEEEB]', iconColor: 'text-ink-muted', label: 'Serviço', Icon: UtensilsCrossed },
  geral: { bg: 'bg-surface-muted', iconColor: 'text-ink-muted', label: 'Catálogo', Icon: Package },
};

export const FoodImage: React.FC<FoodImageProps> = ({
  src,
  alt,
  motif = 'geral',
  className = '',
  imgClassName = '',
  compact = false,
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);
  const hasImage = Boolean(src && src.trim() && !failed);
  const cfg = MOTIF_CONFIG[motif] || MOTIF_CONFIG.geral;
  const Icon = cfg.Icon;

  if (hasImage) {
    return (
      <div className={`media-sheen bg-[#F1F1EC] ${className}`}>
        <img
          src={src}
          alt={alt}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`h-full w-full object-cover transition-transform duration-300 ease-out ${imgClassName}`}
        />
      </div>
    );
  }

  return (
    <div
      className={`media-sheen flex flex-col items-center justify-center ${cfg.bg} ${className}`}
      role="img"
      aria-label={alt}
    >
      <Icon
        className={`${cfg.iconColor} transition-transform duration-300 ease-out group-hover:scale-110 ${
          compact ? 'h-5 w-5' : 'h-9 w-9'
        }`}
      />
      {!compact && (
        <span className="mt-2 text-xs font-medium text-[#52524E]">{cfg.label}</span>
      )}
    </div>
  );
};
