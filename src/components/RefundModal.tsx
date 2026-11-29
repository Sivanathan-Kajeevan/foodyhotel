import React, { useState } from 'react';
import {
  X,
  RotateCcw,
  AlertCircle,
  CheckCircle2,
  DollarSign,
  ShieldAlert,
  Loader2,
} from 'lucide-react';
import { Order, PaymentMethod } from '../types/foody';
import { refundOrderPayment } from '../api/client';

interface RefundModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onRefundSuccess: (updatedOrder: Order) => void;
}

export const RefundModal: React.FC<RefundModalProps> = ({
  order,
  isOpen,
  onClose,
  onRefundSuccess,
}) => {
  const originalPaid = order ? (order.paidAmount || order.totalAmount) : 0;
  const alreadyRefunded = order?.refundedAmount || 0;
  const maxRefundable = Math.max(0, originalPaid - alreadyRefunded);

  const [refundType, setRefundType] = useState<'full' | 'partial'>('full');
  const [customAmount, setCustomAmount] = useState<number>(maxRefundable);
  const [refundReason, setRefundReason] = useState<string>('Customer Cancellation');
  const [refundMethod, setRefundMethod] = useState<PaymentMethod | 'original'>('original');
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const effectiveAmount = refundType === 'full' ? maxRefundable : customAmount;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setErrorMessage(null);

    if (effectiveAmount <= 0) {
      setErrorMessage('Refund amount must be greater than zero.');
      return;
    }
    if (effectiveAmount > maxRefundable) {
      setErrorMessage(`Amount exceeds maximum refundable balance of Rs. ${maxRefundable.toLocaleString()}.`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await refundOrderPayment(
        order.id,
        effectiveAmount,
        refundReason,
        refundMethod,
        notes
      );
      if (res.success && res.order) {
        onRefundSuccess(res.order);
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to process refund. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen || !order) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200">
      <div
        className="relative bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-150 bg-rose-50/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
              <RotateCcw className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-black text-stone-900 text-base leading-tight">
                Process Order Refund
              </h3>
              <p className="text-xs text-stone-500">
                Order #{order.id} • {order.tableNumber}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl hover:bg-stone-200 text-stone-500 hover:text-stone-800 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content & Form */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Financial Summary Card */}
          <div className="bg-stone-50 rounded-2xl p-4 border border-stone-200 space-y-2 text-xs">
            <div className="flex justify-between text-stone-600">
              <span>Customer:</span>
              <span className="font-bold text-stone-900">{order.customerName} ({order.customerPhone})</span>
            </div>
            <div className="flex justify-between text-stone-600">
              <span>Total Paid Amount:</span>
              <span className="font-bold text-stone-900">Rs. {originalPaid.toLocaleString()}</span>
            </div>
            {alreadyRefunded > 0 && (
              <div className="flex justify-between text-amber-700">
                <span>Already Refunded:</span>
                <span className="font-bold">- Rs. {alreadyRefunded.toLocaleString()}</span>
              </div>
            )}
            <div className="flex justify-between pt-2 border-t border-stone-200 font-bold text-sm">
              <span className="text-stone-700">Max Refundable Balance:</span>
              <span className="text-emerald-700">Rs. {maxRefundable.toLocaleString()}</span>
            </div>
          </div>

          {/* Refund Type Selection */}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-2">
              Refund Option
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setRefundType('full');
                  setCustomAmount(maxRefundable);
                }}
                className={`p-3 rounded-2xl border text-xs font-bold text-center transition-all cursor-pointer ${
                  refundType === 'full'
                    ? 'bg-rose-50 border-rose-400 text-rose-900 ring-2 ring-rose-200'
                    : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <div>Full Refund</div>
                <div className="text-[11px] font-normal text-rose-700 mt-0.5">
                  Rs. {maxRefundable.toLocaleString()}
                </div>
              </button>

              <button
                type="button"
                onClick={() => setRefundType('partial')}
                className={`p-3 rounded-2xl border text-xs font-bold text-center transition-all cursor-pointer ${
                  refundType === 'partial'
                    ? 'bg-rose-50 border-rose-400 text-rose-900 ring-2 ring-rose-200'
                    : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <div>Partial Refund</div>
                <div className="text-[11px] font-normal text-stone-500 mt-0.5">
                  Custom amount
                </div>
              </button>
            </div>
          </div>

          {/* Custom Amount Input if Partial */}
          {refundType === 'partial' && (
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Refund Amount (LKR)
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400 font-bold text-xs">
                  Rs.
                </span>
                <input
                  type="number"
                  min="1"
                  max={maxRefundable}
                  value={customAmount}
                  onChange={(e) => setCustomAmount(Number(e.target.value))}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-stone-200 text-stone-900 text-sm font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                  required
                />
              </div>
              <p className="text-[11px] text-stone-400 mt-1">
                Maximum allowed: Rs. {maxRefundable.toLocaleString()}
              </p>
            </div>
          )}

          {/* Refund Reason */}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Refund Reason
            </label>
            <select
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-stone-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
            >
              <option value="Customer Cancellation">Customer Cancellation</option>
              <option value="Food Quality / Taste Complaint">Food Quality / Taste Complaint</option>
              <option value="Item Unavailable / Out of Stock">Item Unavailable / Out of Stock</option>
              <option value="Overcharged / Billing Error">Overcharged / Billing Error</option>
              <option value="Excessive Kitchen Delay">Excessive Kitchen Delay</option>
              <option value="Wrong Item Served">Wrong Item Served</option>
              <option value="Management Goodwill Adjustment">Management Goodwill Adjustment</option>
              <option value="Other Adjustment">Other Adjustment</option>
            </select>
          </div>

          {/* Refund Payout Method */}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Refund Payment Method
            </label>
            <select
              value={refundMethod}
              onChange={(e) => setRefundMethod(e.target.value as any)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-stone-900 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-rose-500 bg-white"
            >
              <option value="original">Original Payment Method ({order.paymentMethod ? order.paymentMethod.toUpperCase() : 'CASH'})</option>
              <option value="cash">Cash Payout</option>
              <option value="card">Card Reversal</option>
              <option value="bank_transfer">Bank Transfer</option>
            </select>
          </div>

          {/* Audit Notes */}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Internal Audit Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Explain justification for audit records..."
              rows={2}
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-stone-900 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500 resize-none"
            />
          </div>

          {/* Audit Notice */}
          <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-[11px] flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Permanent Financial Audit</p>
              <p className="text-amber-800 leading-snug">
                Processed refunds are permanently logged in accounting reports and automatically adjust customer loyalty points.
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-stone-150">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 rounded-xl border border-stone-200 text-stone-600 hover:bg-stone-50 text-xs font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || effectiveAmount <= 0}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-sm flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Confirm Refund of Rs. {effectiveAmount.toLocaleString()}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
