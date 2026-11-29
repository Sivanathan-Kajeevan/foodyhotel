import React from 'react';
import {
  X,
  UtensilsCrossed,
  ShoppingBag,
  CheckCircle2,
  Lock,
  QrCode,
  Info,
} from 'lucide-react';
import { useCart } from '../context/CartContext';

interface TableSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  tables?: any[];
  onOpenQrScanner?: () => void;
}

export const TableSelectorModal: React.FC<TableSelectorModalProps> = ({
  isOpen,
  onClose,
  onOpenQrScanner,
}) => {
  const { tableNumber, isTableLocked } = useCart();

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col p-5 sm:p-6 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold ${
              isTableLocked ? 'bg-amber-500/15 text-amber-600' : 'bg-emerald-500/15 text-emerald-600'
            }`}>
              {isTableLocked ? <UtensilsCrossed className="w-5 h-5" /> : <ShoppingBag className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="font-display font-black text-lg text-stone-900">
                {isTableLocked ? `Table ${tableNumber} (Dine In)` : 'Takeaway Order Mode'}
              </h3>
              <p className="text-xs text-stone-500">
                {isTableLocked ? 'QR Code Verified Dining Table' : 'Online Website Orders are Takeaway'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isTableLocked ? (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
                <Lock className="w-4 h-4 text-amber-600" />
                <span>QR Code Verified Table {tableNumber}</span>
              </div>
              <p className="text-stone-700 leading-relaxed">
                You scanned the dedicated QR code for <strong>Table {tableNumber}</strong>. Your food will be freshly prepared by our kitchen and served directly to your table.
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl transition-all cursor-pointer shadow-sm text-sm"
            >
              Continue with Table {tableNumber}
            </button>
          </div>
        ) : (
          <div className="space-y-4 text-xs">
            {/* Takeaway Mode Banner */}
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Takeaway / Counter Pickup Active</span>
              </div>
              <p className="text-emerald-900/80 leading-relaxed">
                As an online website visitor, your food is prepared fresh for <strong>Takeaway / Parcel Pickup</strong>. Collect your hot order at the FOODY counter upon readiness.
              </p>
            </div>

            {/* QR Table Notice */}
            <div className="p-4 rounded-2xl bg-stone-50 border border-stone-200 text-stone-700 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-stone-900">
                <QrCode className="w-4 h-4 text-amber-600" />
                <span>Want to dine in at a table?</span>
              </div>
              <p className="text-stone-600 leading-relaxed">
                Table ordering is exclusively enabled by scanning the <strong>FOODY QR Code</strong> sticker on your dining table inside the restaurant. Only customers who scan a table QR code can order food to a table.
              </p>
              {onOpenQrScanner && (
                <button
                  type="button"
                  onClick={onOpenQrScanner}
                  className="w-full py-2.5 px-3 bg-stone-950 hover:bg-stone-900 text-amber-400 font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 text-xs"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Open QR Code Scanner</span>
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold rounded-xl transition-all cursor-pointer shadow-sm text-sm flex items-center justify-center gap-2"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Continue with Takeaway</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
