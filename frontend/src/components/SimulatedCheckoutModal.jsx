import React, { useState } from 'react';
import { CheckCircle2, ShieldAlert, Volume2, X } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function SimulatedCheckoutModal({ merchant, offer, token, user, onClose, onCompleted }) {
  const defaultAmt = offer?.minSpend ? Math.max(100, offer.minSpend) : 150;
  const [amount, setAmount] = useState(defaultAmt);
  const [applyRoundUp, setApplyRoundUp] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState(null);

  if (!merchant) return null;

  const numAmount = Math.max(0, Number(amount) || 0);
  let estimatedSaved = 0;
  if (offer && numAmount >= offer.minSpend) {
    if (offer.discountType === 'flat') estimatedSaved = Math.min(offer.discountValue, numAmount);
    else if (offer.discountType === 'percent') {
      estimatedSaved = Math.min(Math.round((numAmount * offer.discountValue) / 100), offer.maxDiscount, numAmount);
    }
  }
  const estimatedNet = Math.max(1, numAmount - estimatedSaved);

  const handleConfirm = async () => {
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/payments/simulate', {
        method: 'POST',
        token,
        body: {
          merchantId: merchant.id,
          offerId: offer?.id || null,
          amount: numAmount,
          applyRoundUp,
        },
      });
      setReceipt(res);
      onCompleted(res);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-paytm-navy text-white px-5 py-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] uppercase tracking-wider text-paytm-cyan font-semibold">Simulated Paytm Wallet Checkout</div>
            <h3 className="text-base font-bold mt-0.5">{merchant.name}</h3>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg hover:bg-white/15">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!receipt ? (
            <>
              <div className="flex items-center justify-between text-xs bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                <span className="text-slate-600">Available Sim Balance</span>
                <span className="font-bold text-slate-900">₹{user.walletBalance.toLocaleString('en-IN')}</span>
              </div>

              {merchant.soundboxVerified && (
                <div className="flex items-center gap-2 text-xs text-sky-800 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2">
                  <Volume2 className="w-4 h-4 text-paytm-cyan shrink-0" />
                  Soundbox-verified demo merchant ({merchant.cityZone})
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Bill Amount (₹)</label>
                <input
                  type="number"
                  min={1}
                  max={50000}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-lg font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-paytm-cyan"
                />
                {offer && (
                  <p className="text-xs text-emerald-700 font-medium mt-1.5">
                    Offer linked: {offer.title || offer.offerTitle} ({offer.discountLabel})
                  </p>
                )}
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={applyRoundUp}
                  onChange={(e) => setApplyRoundUp(e.target.checked)}
                  className="mt-0.5 rounded text-emerald-600"
                />
                <div>
                  <div className="font-semibold text-emerald-900">Auto-track Spare-Change Round-Up to Surplus Jar</div>
                  <div className="text-emerald-700">Logs verified offer savings + round-up inside your educational Surplus Tracker.</div>
                </div>
              </label>

              <div className="bg-slate-50 rounded-xl p-3.5 text-xs space-y-1.5 border border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-600">Bill Total</span>
                  <span className="font-semibold">₹{numAmount}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Simulated Offer Saving</span>
                  <span className="font-semibold">- ₹{estimatedSaved}</span>
                </div>
                <div className="flex justify-between text-sm font-bold text-paytm-navy pt-1.5 border-t border-slate-200">
                  <span>Net Wallet Deduction (Sim)</span>
                  <span>₹{estimatedNet}</span>
                </div>
              </div>

              <div className="flex items-start gap-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                User confirmation required: This is a simulated prototype checkout. No real money moves.
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{error}</div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  onClick={onClose}
                  className="flex-1 rounded-xl border border-slate-300 text-slate-700 font-semibold text-sm py-2.5 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  disabled={loading || numAmount <= 0}
                  onClick={handleConfirm}
                  className="flex-1 rounded-xl bg-paytm-navy hover:bg-paytm-dark text-white font-semibold text-sm py-2.5 disabled:opacity-60"
                >
                  {loading ? 'Processing...' : 'Confirm Simulated Pay'}
                </button>
              </div>
            </>
          ) : (
            <div className="text-center space-y-4 py-2">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-emerald-700">Simulated Payment Complete</div>
                <h4 className="text-2xl font-bold text-slate-900 mt-1">₹{receipt.simulatedReceipt.netPaid}</h4>
                <p className="text-xs text-slate-500 mt-1">Paid at {receipt.simulatedReceipt.merchantName} (Simulated)</p>
              </div>

              <div className="bg-slate-50 rounded-xl p-3.5 text-xs text-left space-y-1.5 border border-slate-200">
                <div className="flex justify-between">
                  <span className="text-slate-600">Offer Saved (to Surplus Jar)</span>
                  <span className="font-semibold text-emerald-700">₹{receipt.simulatedReceipt.offerSaved}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Spare-Change Round-Up</span>
                  <span className="font-semibold text-emerald-700">₹{receipt.simulatedReceipt.roundUpToSurplus}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Simulated Points Earned</span>
                  <span className="font-semibold text-paytm-navy">+{receipt.simulatedReceipt.bonusPointsEarned} pts</span>
                </div>
              </div>

              {receipt.updatedMissions?.length > 0 && (
                <div className="bg-sky-50 border border-sky-200 rounded-xl p-3 text-left text-xs space-y-1">
                  <div className="font-bold text-paytm-navy">Mission Progress Updated!</div>
                  {receipt.updatedMissions.map((m) => (
                    <div key={m.id} className="text-slate-700">
                      {m.title}: <span className="font-semibold">{m.currentCount}/{m.targetCount}</span>
                      {m.completed && <span className="ml-1.5 text-emerald-700 font-bold">Ready to Claim!</span>}
                    </div>
                  ))}
                </div>
              )}

              <button
                onClick={onClose}
                className="w-full rounded-xl bg-paytm-navy hover:bg-paytm-dark text-white font-semibold text-sm py-2.5"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
