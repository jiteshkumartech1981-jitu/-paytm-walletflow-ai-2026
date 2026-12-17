import React, { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Cell,
} from 'recharts';
import {
  Sparkles, ThumbsUp, ThumbsDown, EyeOff, HelpCircle, Volume2, PlusCircle, ShieldCheck, ArrowUpRight, RefreshCw,
} from 'lucide-react';
import { CATEGORIES, apiRequest } from '../api.js';

const CHART_COLORS = ['#002970', '#00BAF2', '#059669', '#F59E0B', '#6366F1', '#EC4899'];

export default function WalletOverview({
  user,
  token,
  aiStatus,
  recData,
  activity,
  onRefreshAll,
  onStartCheckout,
  onOpenSurplus,
}) {
  const [expandedWhyId, setExpandedWhyId] = useState(null);
  const [selectedProvider, setSelectedProvider] = useState('auto');
  const [recLoading, setRecLoading] = useState(false);
  const [topUpAmt, setTopUpAmt] = useState(500);
  const [topUpMsg, setTopUpMsg] = useState('');
  const [topUpErr, setTopUpErr] = useState('');

  const handleRefreshRecommendations = async (providerOverride) => {
    setRecLoading(true);
    try {
      await onRefreshAll({ provider: providerOverride ?? selectedProvider });
    } finally {
      setRecLoading(false);
    }
  };

  const handleFeedback = async (offerId, action) => {
    await apiRequest('/feedback', {
      method: 'POST',
      token,
      body: { targetType: 'offer', targetId: offerId, action },
    });
    await handleRefreshRecommendations();
  };

  const handleTopUp = async () => {
    setTopUpErr('');
    setTopUpMsg('');
    try {
      const res = await apiRequest('/wallet/load-simulate', {
        method: 'POST',
        token,
        body: { amount: Number(topUpAmt) },
      });
      setTopUpMsg(res.message);
      await onRefreshAll();
    } catch (e) {
      setTopUpErr(e.message);
    }
  };

  const handleToggleKyc = async () => {
    const nextTier = user.kycTier === 'small_ppi' ? 'full_kyc' : 'small_ppi';
    await apiRequest('/me/preferences', {
      method: 'PATCH',
      token,
      body: { kycTier: nextTier },
    });
    await onRefreshAll();
  };

  const handleRecategorize = async (txId, nextCat) => {
    await apiRequest(`/activity/transactions/${txId}`, {
      method: 'PATCH',
      token,
      body: { category: nextCat },
    });
    await onRefreshAll();
  };

  const totals = activity?.totals || { walletSpend: 0, upiBankSpend: 0, totalSpend: 0, totalSaved: 0, budgetUtilizationPct: 0 };

  return (
    <div className="space-y-6">
      {/* Top Wallet Hero + Budget + Quick Sim Top-up */}
      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-2xl bg-gradient-to-br from-paytm-navy via-paytm-dark to-slate-900 text-white p-6 shadow-lg flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs text-sky-200 font-medium">
                <span>Paytm WalletFlow Pocket</span>
                <span className="px-2 py-0.5 rounded-full bg-white/15 text-white font-semibold">SIMULATED</span>
              </div>
              <div className="text-3xl md:text-4xl font-bold mt-2">
                ₹{user.walletBalance.toLocaleString('en-IN')}
              </div>
              <div className="text-xs text-slate-300 mt-1">
                Simulated Reward Points: <span className="font-semibold text-paytm-cyan">{user.rewardPoints} pts</span> • Monthly Budget: ₹{user.monthlyBudget.toLocaleString('en-IN')} ({totals.budgetUtilizationPct}% used)
              </div>
            </div>

            <div className="flex flex-col items-end gap-2">
              <span className={`text-xs font-semibold px-3 py-1 rounded-full ${
                user.kycTier === 'full_kyc' ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40' : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'
              }`}>
                {user.kycTier === 'full_kyc' ? 'Full-KYC PPI (₹2L Limit)' : 'Small PPI (₹10k Monthly Cap)'}
              </span>
              <button
                onClick={handleToggleKyc}
                className="text-[11px] underline text-sky-300 hover:text-white"
              >
                Switch simulated tier to {user.kycTier === 'small_ppi' ? 'Full-KYC' : 'Small PPI'}
              </button>
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={100}
                max={50000}
                value={topUpAmt}
                onChange={(e) => setTopUpAmt(e.target.value)}
                className="w-24 rounded-lg bg-white/10 border border-white/25 px-2.5 py-1.5 text-sm text-white placeholder-slate-300"
              />
              <button
                onClick={handleTopUp}
                className="inline-flex items-center gap-1.5 rounded-lg bg-paytm-cyan hover:bg-sky-400 text-paytm-dark font-bold text-xs px-3.5 py-2 transition-colors"
              >
                <PlusCircle className="w-4 h-4" />
                Sim Top-Up
              </button>
            </div>
            <button
              onClick={onOpenSurplus}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold px-3.5 py-2"
            >
              View Surplus → Wealth Jar <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {topUpMsg && <p className="text-xs text-emerald-300 mt-2">{topUpMsg}</p>}
          {topUpErr && <p className="text-xs text-amber-300 mt-2">{topUpErr}</p>}
        </div>

        {/* KPI Mini Summary Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-3">
          <div>
            <h3 className="text-sm font-bold text-paytm-navy">Why Keep Spends in WalletFlow?</h3>
            <p className="text-xs text-slate-500 mt-0.5">Clean primary bank passbook + verified offer savings.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-sky-50 border border-sky-100">
              <div className="text-[11px] text-slate-600">Wallet Spends</div>
              <div className="text-lg font-bold text-paytm-navy">₹{totals.walletSpend.toLocaleString('en-IN')}</div>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
              <div className="text-[11px] text-slate-600">Verified Saved</div>
              <div className="text-lg font-bold text-emerald-700">₹{totals.totalSaved.toLocaleString('en-IN')}</div>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 flex items-center gap-1.5 pt-1 border-t border-slate-100">
            <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>RBI PPI & DPDP consent guardrails active.</span>
          </div>
        </div>
      </div>

      {/* AI Wallet Coach Banner */}
      <div className="bg-white rounded-2xl border border-sky-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-paytm-sky flex items-center justify-center text-paytm-navy">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-paytm-navy">AI Wallet Coach & Grounded Insights</h2>
              <p className="text-[11px] text-slate-500">
                Engine: <span className="font-semibold text-slate-700">{recData?.aiMeta?.providerUsed || 'deterministic'}</span>
                {recData?.aiMeta?.guardrailFallback && ' (Safety guardrail fallback applied)'}
                {recData?.aiMeta?.fallbackReason && ` • ${recData.aiMeta.fallbackReason}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={selectedProvider}
              onChange={(e) => {
                setSelectedProvider(e.target.value);
                handleRefreshRecommendations(e.target.value);
              }}
              className="text-xs rounded-lg border border-slate-300 px-2.5 py-1.5 bg-slate-50 font-medium"
            >
              <option value="auto">AI Route: Auto Cascade</option>
              <option value="deterministic">Deterministic (Zero-Key)</option>
              <option value="gemini" disabled={!aiStatus?.providers?.gemini}>
                Gemini {aiStatus?.providers?.gemini ? '(Ready)' : '(No Key)'}
              </option>
              <option value="adaption" disabled={!aiStatus?.providers?.adaption}>
                Adaption Labs {aiStatus?.providers?.adaption ? '(Ready)' : '(No Key)'}
              </option>
              <option value="openai" disabled={!aiStatus?.providers?.openai}>
                OpenAI {aiStatus?.providers?.openai ? '(Ready)' : '(No Key)'}
              </option>
            </select>
            <button
              onClick={() => handleRefreshRecommendations()}
              disabled={recLoading}
              className="inline-flex items-center gap-1 text-xs font-semibold text-paytm-navy hover:text-paytm-cyan px-2.5 py-1.5 rounded-lg border border-slate-200"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${recLoading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
          <p className="text-sm font-semibold text-slate-900">{recData?.coachHeadline}</p>
          <p className="text-xs text-slate-600">{recData?.coachTip}</p>
        </div>
      </div>

      {/* Personalized Recommendations */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-paytm-navy">Personalised Wallet-Use Suggestions</h2>
            <p className="text-xs text-slate-500">
              Ranked deterministically on consented routine signals, active missions & your feedback — explained in plain language.
            </p>
          </div>
          {recData?.lockedKycCount > 0 && (
            <span className="text-xs bg-amber-50 text-amber-800 border border-amber-200 px-3 py-1 rounded-full">
              {recData.lockedKycCount} Full-KYC offer(s) filtered per RBI Small PPI rules
            </span>
          )}
        </div>

        {recData?.consentDisabled ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-600">
            Personalised discovery is turned off in your Privacy & Consent settings.
          </div>
        ) : recData?.recommendations?.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 text-center text-sm text-slate-600">
            No visible recommendations left (you may have hidden them). Reset feedback in Privacy & Consent to restore.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {recData?.recommendations?.map((rec) => (
              <div key={rec.offerId} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between hover:border-paytm-cyan transition-colors">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-paytm-sky text-paytm-navy">
                        {rec.category}
                      </span>
                      {rec.soundboxVerified && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <Volume2 className="w-3 h-3" /> Soundbox
                        </span>
                      )}
                      {rec.isSponsored && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          Sponsored
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-slate-400">Score {rec.score}</span>
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-900 text-base">{rec.merchantName}</h3>
                    <p className="text-sm font-semibold text-emerald-700 mt-0.5">{rec.offerTitle}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{rec.discountLabel} • {rec.cityZone}</p>
                  </div>

                  <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-3 border border-slate-100 leading-relaxed">
                    {rec.aiExplanation}
                  </p>

                  {expandedWhyId === rec.offerId && (
                    <div className="text-[11px] bg-sky-50/70 border border-sky-200 rounded-lg p-3 space-y-1 text-slate-700">
                      <div className="font-bold text-paytm-navy">Deterministic Ranking Signals (No PII sent to LLM)</div>
                      <ul className="list-disc pl-4 space-y-0.5">
                        {rec.deterministicReasons.map((r, idx) => <li key={idx}>{r}</li>)}
                      </ul>
                      <div className="pt-1 text-slate-500">
                        Breakdown: Interest +{rec.scoreBreakdown.interestMatch}, Routine +{rec.scoreBreakdown.routineAffinity}, Mission +{rec.scoreBreakdown.missionSynergy}, Soundbox +{rec.scoreBreakdown.soundboxBonus}, Feedback {rec.scoreBreakdown.feedbackWeight}
                      </div>
                    </div>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <button
                      title="Relevant"
                      onClick={() => handleFeedback(rec.offerId, 'thumbs_up')}
                      className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-500 hover:text-emerald-700"
                    >
                      <ThumbsUp className="w-4 h-4" />
                    </button>
                    <button
                      title="Not relevant"
                      onClick={() => handleFeedback(rec.offerId, 'thumbs_down')}
                      className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-500 hover:text-amber-700"
                    >
                      <ThumbsDown className="w-4 h-4" />
                    </button>
                    <button
                      title="Hide recommendation"
                      onClick={() => handleFeedback(rec.offerId, 'hide')}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-700"
                    >
                      <EyeOff className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setExpandedWhyId(expandedWhyId === rec.offerId ? null : rec.offerId)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-paytm-navy hover:underline ml-1"
                    >
                      <HelpCircle className="w-3.5 h-3.5" /> Why this?
                    </button>
                  </div>

                  <button
                    onClick={async () => {
                      await apiRequest('/feedback', {
                        method: 'POST',
                        token,
                        body: { targetType: 'offer', targetId: rec.offerId, action: 'clicked' },
                      });
                      onStartCheckout({
                        merchant: {
                          id: rec.merchantId,
                          name: rec.merchantName,
                          category: rec.category,
                          cityZone: rec.cityZone,
                          soundboxVerified: rec.soundboxVerified,
                        },
                        offer: rec,
                      });
                    }}
                    className="rounded-lg bg-paytm-navy hover:bg-paytm-dark text-white text-xs font-semibold px-3.5 py-2 transition-colors"
                  >
                    Use Wallet (Sim)
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Wallet Activity Charts & Interactive Ledger */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-paytm-navy">Wallet Activity Insights</h2>
            <p className="text-xs text-slate-500">{activity?.disclaimer || 'Synthetic demo spending overview.'}</p>
          </div>
        </div>

        {activity?.consentDisabled ? (
          <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-600 text-center">
            {activity.notice}
          </div>
        ) : (
          <>
            <div className="grid lg:grid-cols-2 gap-6">
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Spend by Category (₹)</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activity?.byCategory || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip formatter={(val) => [`₹${val}`, 'Amount']} />
                      <Bar dataKey="amount" radius={[6, 6, 0, 0]}>
                        {(activity?.byCategory || []).map((_entry, idx) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">Wallet vs. Bank UPI Daily Trend (₹)</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={activity?.dailyTrend || []}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                      <YAxis tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="wallet" name="Paytm Wallet" stackId="a" fill="#00BAF2" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="bankUpi" name="Bank UPI" stackId="a" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                Recent Synthetic Transactions (Fix Misclassified Categories)
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3">Merchant</th>
                      <th className="py-2 pr-3">Category (Editable)</th>
                      <th className="py-2 pr-3">Rail</th>
                      <th className="py-2 pr-3">Amount</th>
                      <th className="py-2">Saved / Round-Up</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(activity?.transactions || []).slice(0, 8).map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50">
                        <td className="py-2.5 pr-3 font-medium text-slate-900">{tx.merchant_name}</td>
                        <td className="py-2.5 pr-3">
                          <select
                            value={tx.category}
                            onChange={(e) => handleRecategorize(tx.id, e.target.value)}
                            className="rounded border border-slate-200 bg-white px-2 py-1 text-xs"
                          >
                            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                            tx.payment_channel === 'wallet' ? 'bg-sky-100 text-paytm-navy' : 'bg-slate-100 text-slate-600'
                          }`}>
                            {tx.payment_channel === 'wallet' ? 'Paytm Wallet' : 'Bank UPI'}
                          </span>
                        </td>
                        <td className="py-2.5 pr-3 font-semibold text-slate-900">₹{tx.amount}</td>
                        <td className="py-2.5 text-emerald-700">
                          {tx.offer_saved_amount > 0 ? `Saved ₹${tx.offer_saved_amount}` : '—'}
                          {tx.round_up_amount > 0 ? ` (+₹${tx.round_up_amount} jar)` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
