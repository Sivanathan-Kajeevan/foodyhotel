import React, { useState } from 'react';
import {
  X,
  CreditCard,
  Banknote,
  Globe,
  Building,
  CheckCircle2,
  DollarSign,
  Loader2,
  Receipt as ReceiptIcon,
} from 'lucide-react';
import { Order, PaymentMethod, Receipt } from '../types/foody';
import { recordOrderPayment } from '../api/client';

interface PaymentModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
  onPaymentSuccess: (updatedOrder: Order, receipt: Receipt) => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  order,
  isOpen,
  onClose,
  onPaymentSuccess,
}) => {
  const totalAmount = order?.totalAmount || 0;
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [amountReceived, setAmountReceived] = useState<number>(totalAmount);
  const [cashierName, setCashierName] = useState<string>('Staff Cashier');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const changeDue = Math.max(0, amountReceived - totalAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!order) return;
    setErrorMessage(null);

    if (amountReceived < totalAmount && paymentMethod === 'cash') {
      setErrorMessage(`Amount received (Rs. ${amountReceived.toLocaleString()}) cannot be less than total payable (Rs. ${totalAmount.toLocaleString()}).`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await recordOrderPayment(
        order.id,
        paymentMethod,
        totalAmount,
        cashierName
      );
      if (res.success) {
        onPaymentSuccess(res.order, res.receipt);
        onClose();
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Failed to record payment');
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
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-150 bg-emerald-50/50 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-black text-stone-900 text-base leading-tight">
                Record Order Payment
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

        {/* Content */}
        <form onSubmit={handleSubmit} className="overflow-y-auto p-6 space-y-5 flex-1">
          {errorMessage && (
            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium">
              {errorMessage}
            </div>
          )}

          {/* Amount Due Big Banner */}
          <div className="bg-stone-900 text-white rounded-2xl p-5 text-center shadow-xs">
            <span className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Total Amount Payable
            </span>
            <div className="font-display font-black text-3xl text-amber-400 mt-1">
              Rs. {totalAmount.toLocaleString()}
            </div>
            <p className="text-xs text-stone-300 mt-1">
              {order.customerName} • {order.items.length} item{order.items.length !== 1 ? 's' : ''}
            </p>
          </div>

          {/* Payment Method Selector */}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-2">
              Select Payment Method
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod('cash')}
                className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  paymentMethod === 'cash'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 ring-2 ring-emerald-200'
                    : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <Banknote className="w-4 h-4 text-emerald-600" />
                <span>Cash</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('card')}
                className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  paymentMethod === 'card'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 ring-2 ring-emerald-200'
                    : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <CreditCard className="w-4 h-4 text-blue-600" />
                <span>Card</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('online')}
                className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  paymentMethod === 'online'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 ring-2 ring-emerald-200'
                    : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <Globe className="w-4 h-4 text-purple-600" />
                <span>Online Gateway</span>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('bank_transfer')}
                className={`p-3 rounded-2xl border text-xs font-bold flex flex-col items-center gap-1.5 transition-all cursor-pointer ${
                  paymentMethod === 'bank_transfer'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-900 ring-2 ring-emerald-200'
                    : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50'
                }`}
              >
                <Building className="w-4 h-4 text-amber-600" />
                <span>Bank Transfer</span>
              </button>
            </div>
          </div>

          {/* Cash Details if Cash */}
          {paymentMethod === 'cash' && (
            <div className="space-y-3 bg-stone-50 p-4 rounded-2xl border border-stone-200">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Cash Amount Received (LKR)
                </label>
                <input
                  type="number"
                  min={totalAmount}
                  value={amountReceived}
                  onChange={(e) => setAmountReceived(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-stone-200 text-stone-900 text-base font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
                  required
                />
              </div>

              {/* Quick Cash Presets */}
              <div className="flex flex-wrap gap-1.5">
                {[totalAmount, Math.ceil(totalAmount / 500) * 500, Math.ceil(totalAmount / 1000) * 1000, 5000].map(
                  (preset, pIdx) => (
                    <button
                      key={pIdx}
                      type="button"
                      onClick={() => setAmountReceived(preset)}
                      className="px-2.5 py-1 rounded-lg bg-white border border-stone-200 text-[11px] font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      Rs. {preset.toLocaleString()}
                    </button>
                  )
                )}
              </div>

              {/* Change Calculator */}
              <div className="flex items-center justify-between pt-2 border-t border-stone-200 text-xs font-bold">
                <span className="text-stone-600">Change Due to Customer:</span>
                <span className={`text-sm ${changeDue > 0 ? 'text-amber-700 font-extrabold' : 'text-stone-500'}`}>
                  Rs. {changeDue.toLocaleString()}
                </span>
              </div>
            </div>
          )}

          {/* Cashier / Staff Name */}
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Cashier / Staff Name
            </label>
            <input
              type="text"
              value={cashierName}
              onChange={(e) => setCashierName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-stone-200 text-stone-900 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
              required
            />
          </div>

          {/* Loyalty notice */}
          <p className="text-[11px] text-stone-500 leading-snug">
            ✨ Once marked as paid, customer will automatically receive{' '}
            <strong className="text-amber-700">+{Math.max(1, Math.floor(totalAmount / 100))} loyalty points</strong> and an itemized official receipt will be stored in database archives.
          </p>

          {/* Submit */}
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
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Mark as PAID & Issue Receipt</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
