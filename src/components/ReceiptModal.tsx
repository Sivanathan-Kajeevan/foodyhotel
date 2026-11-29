import React, { useRef } from 'react';
import {
  X,
  Printer,
  Download,
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  Receipt as ReceiptIcon,
  ShieldCheck,
  RotateCcw,
} from 'lucide-react';
import { Receipt } from '../types/foody';

interface ReceiptModalProps {
  receipt: Receipt | null;
  isOpen: boolean;
  onClose: () => void;
}

export const ReceiptModal: React.FC<ReceiptModalProps> = ({ receipt, isOpen, onClose }) => {
  const printAreaRef = useRef<HTMLDivElement>(null);

  if (!isOpen || !receipt) return null;

  const handlePrint = () => {
    window.print();
  };

  const isRefunded = receipt.paymentStatus === 'refunded';
  const isPartiallyRefunded = receipt.paymentStatus === 'partially_refunded';

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div
        className="relative bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar (Non-printed actions) */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-stone-150 bg-stone-50 print:hidden shrink-0">
          <div className="flex items-center gap-2">
            <ReceiptIcon className="w-5 h-5 text-amber-600" />
            <span className="font-display font-black text-stone-900 text-sm">
              Official Tax & Payment Receipt
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handlePrint}
              className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
              title="Print Receipt"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Receipt Canvas */}
        <div className="overflow-y-auto p-6 sm:p-8 bg-stone-50/50 print:p-0 print:bg-white flex-1">
          <div
            ref={printAreaRef}
            className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200/80 shadow-xs print:shadow-none print:border-none print:p-0 max-w-md mx-auto font-mono text-stone-800 text-xs"
          >
            {/* 1. Header & Brand */}
            <div className="text-center pb-4 border-b border-dashed border-stone-300">
              <div className="w-12 h-12 mx-auto mb-2 flex items-center justify-center">
                <img
                  src="/assets/restaurant/image_4d0e4080.png"
                  alt="FOODY"
                  className="w-10 h-10 object-contain"
                />
              </div>
              <h2 className="font-display font-black text-xl text-stone-900 tracking-tight leading-none uppercase">
                {receipt.restaurantName || 'FOODY RESTAURANT'}
              </h2>
              <p className="text-[11px] text-stone-500 mt-1 leading-snug">
                {receipt.restaurantAddress || 'Main Street, Colombo, Sri Lanka'}
              </p>
              <p className="text-[11px] text-stone-500">
                Tel: {receipt.restaurantPhone || '+94 72 804 4969'}
              </p>

              {/* Status Ribbon */}
              <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-sans font-black uppercase tracking-wider">
                {isRefunded ? (
                  <span className="bg-rose-100 text-rose-800 border border-rose-300 px-3 py-0.5 rounded-full flex items-center gap-1">
                    <RotateCcw className="w-3 h-3" /> FULLY REFUNDED
                  </span>
                ) : isPartiallyRefunded ? (
                  <span className="bg-amber-100 text-amber-800 border border-amber-300 px-3 py-0.5 rounded-full flex items-center gap-1">
                    <RotateCcw className="w-3 h-3" /> PARTIALLY REFUNDED
                  </span>
                ) : (
                  <span className="bg-emerald-100 text-emerald-800 border border-emerald-300 px-3 py-0.5 rounded-full flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" /> PAID IN FULL
                  </span>
                )}
              </div>
            </div>

            {/* 2. Metadata details */}
            <div className="py-3 border-b border-dashed border-stone-300 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-stone-500">Receipt No:</span>
                <span className="font-bold text-stone-900">{receipt.receiptNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Order ID:</span>
                <span className="font-bold text-stone-900">#{receipt.orderId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Date & Time:</span>
                <span>{new Date(receipt.paidAt || receipt.createdAt).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Table:</span>
                <span className="font-bold text-stone-900">{receipt.tableNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Customer:</span>
                <span>{receipt.customerName} ({receipt.customerPhone})</span>
              </div>
              {receipt.cashierName && (
                <div className="flex justify-between">
                  <span className="text-stone-500">Cashier / Staff:</span>
                  <span>{receipt.cashierName}</span>
                </div>
              )}
            </div>

            {/* 3. Itemized List */}
            <div className="py-3 border-b border-dashed border-stone-300">
              <div className="grid grid-cols-12 text-[10px] uppercase font-bold text-stone-400 pb-1.5">
                <div className="col-span-6">Item</div>
                <div className="col-span-2 text-center">Qty</div>
                <div className="col-span-4 text-right">Price ({receipt.currency})</div>
              </div>

              <div className="space-y-2 pt-1">
                {receipt.items.map((item, idx) => {
                  const qty = item.quantity || 1;
                  const unitPrice = item.unitPrice || item.price;
                  const total = item.lineTotal || item.subtotal || unitPrice * qty;

                  return (
                    <div key={idx} className="border-b border-stone-100 last:border-none pb-1.5">
                      <div className="grid grid-cols-12 items-baseline text-stone-900 text-[11px]">
                        <div className="col-span-6 font-bold leading-tight">{item.name}</div>
                        <div className="col-span-2 text-center font-bold">×{qty}</div>
                        <div className="col-span-4 text-right font-bold">
                          {total.toLocaleString()}
                        </div>
                      </div>

                      {/* Customization Details */}
                      {item.selectedCustomizations && item.selectedCustomizations.length > 0 && (
                        <div className="text-[10px] text-stone-500 pl-1 pt-0.5 space-y-0.5">
                          {item.selectedCustomizations.map((grp, gIdx) => (
                            <div key={gIdx}>
                              {grp.selectedOptions.map((opt, oIdx) => (
                                <div key={oIdx} className="flex justify-between">
                                  <span>+ {opt.name}</span>
                                  {opt.priceDelta > 0 && (
                                    <span>+{opt.priceDelta * qty}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 4. Financial Calculations */}
            <div className="py-3 border-b border-dashed border-stone-300 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-stone-500">Subtotal:</span>
                <span>{receipt.currency} {receipt.subtotal.toLocaleString()}</span>
              </div>
              {(receipt.taxes || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-stone-500">Taxes & Govt Levy:</span>
                  <span>{receipt.currency} {(receipt.taxes || 0).toLocaleString()}</span>
                </div>
              )}
              {(receipt.serviceCharge || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-stone-500">Service Charge:</span>
                  <span>{receipt.currency} {(receipt.serviceCharge || 0).toLocaleString()}</span>
                </div>
              )}
              {(receipt.discount || 0) > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Loyalty Discount:</span>
                  <span>- {receipt.currency} {(receipt.discount || 0).toLocaleString()}</span>
                </div>
              )}

              <div className="flex justify-between text-sm font-bold text-stone-950 pt-1.5 border-t border-stone-200">
                <span>TOTAL PAYABLE:</span>
                <span>{receipt.currency} {receipt.totalAmount.toLocaleString()}</span>
              </div>

              <div className="flex justify-between text-stone-800 pt-1">
                <span className="text-stone-500">Amount Paid ({receipt.paymentMethod.toUpperCase()}):</span>
                <span className="font-bold">{receipt.currency} {receipt.paidAmount.toLocaleString()}</span>
              </div>

              <div className="flex justify-between text-stone-500">
                <span>Balance / Change:</span>
                <span>{receipt.currency} 0</span>
              </div>
            </div>

            {/* 5. Footer & Barcode simulation */}
            <div className="text-center pt-4 space-y-2">
              <div className="font-mono text-[9px] tracking-widest text-stone-400 uppercase">
                |||||| | |||||||| |||| | |||||| ||||||| |||
              </div>
              <p className="text-[10px] text-stone-500 font-medium">
                Thank you for dining at {receipt.restaurantName || 'FOODY'}!
              </p>
              <p className="text-[9px] text-stone-400">
                Please retain this receipt for loyalty points and order verification.
              </p>
            </div>
          </div>
        </div>

        {/* Modal Bottom Close */}
        <div className="px-5 py-3 border-t border-stone-200 bg-white print:hidden flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold transition-colors cursor-pointer"
          >
            Close Receipt
          </button>
        </div>
      </div>
    </div>
  );
};
