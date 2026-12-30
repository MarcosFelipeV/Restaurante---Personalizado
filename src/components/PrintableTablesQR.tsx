import React from 'react';
import type { TableItem } from '../types';
import { QRCodeImage } from './QRCodeImage';

interface PrintableTablesQRProps {
  tables: TableItem[];
  storeName: string;
  unitLabel?: string;
  catalogLabel?: string;
}

export const PrintableTablesQR: React.FC<PrintableTablesQRProps> = ({
  tables,
  storeName,
  unitLabel = 'Mesa',
  catalogLabel = 'catálogo',
}) => {
  if (tables.length === 0) return null;

  const baseUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '';

  return (
    <div id="printable-qr-sheet" className="hidden print:block text-black bg-white">
      <div className="mb-6 text-center">
        <h1 className="text-xl font-bold">{storeName}</h1>
        <p className="text-xs text-neutral-600">
          QR Codes · {unitLabel}s · Aponte a câmera do celular para acessar o aplicativo
        </p>
      </div>
      <div className="grid grid-cols-3 gap-5">
        {tables.map((table) => (
          <div
            key={table.id}
            className="flex flex-col items-center justify-center rounded-xl border border-neutral-400 p-4 text-center break-inside-avoid"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-neutral-600">{storeName}</p>
            <p className="mt-0.5 text-lg font-bold">
              {unitLabel} {table.number}
            </p>
            <p className="text-[11px] text-neutral-600 mb-2">
              {table.label} · {table.capacity} lugares
            </p>
            <QRCodeImage
              value={`${baseUrl}?mesa=${table.number}`}
              size={132}
              alt={`QR Code ${unitLabel} ${table.number}`}
            />
            <p className="mt-2 text-[10px] font-medium text-neutral-700">
              Abra a câmera para acessar {catalogLabel.toLowerCase()}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
