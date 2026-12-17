import React, { useState } from 'react';
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import { PiggyBank, ShieldAlert, TrendingUp, ArrowRightLeft, CheckCircle2 } from 'lucide-react';
import { apiRequest } from '../api.js';

export default function SurplusWealthBridge({ surplus, token, onRefreshAll }) {
  const goal = surplus?.goal;
  const [goalName, setGoalName] = useState(goal?.goalName || 'Broad Index ETF Habit Jar (Educational)');
  const [monthlyTarget, setMonthlyTarget] = useState(goal?.monthlyTarget || 1000);
  const [roundUpRule, setRoundUpRule] = useState(goal?.roundUpRule || 'nearest_10');
  const [handoffAmt, setHandoffAmt] = useState(goal?.accumulatedSurplus || 200);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await apiRequest('/surplus/goal', {
        method: 'POST',
        token,
        body: { goalName, monthlyTarget: Number(monthlyTarget), roundUpRule },
      });
      setStatusMsg(res.message);
      await onRefreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleSimulatedHandoff = async () => {
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await apiRequest('/surplus/simulate-handoff', {
        method: 'POST',
        token,
        body: { amount: Number(handoffAmt) },
      });
      setStatusMsg(`${res.message} (${res.railNote})`);
      await onRefreshAll();
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  if (surplus?.consentDisabled) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
        <PiggyBank className="w-10 h-10 text-slate-400 mx-auto" />
        <h3 className="font-bold text-slate-800">Surplus-to-Wealth Bridge Paused</h3>
        <p className="text-sm text-slate-500 max-w-md mx-auto">{surplus.complianceNotice}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Compliance & Regulatory Guardrail Banner */}
      <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-xs text-amber-900">
        <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div>
          <div className="font-bold text-sm text-amber-950">RBI PPI & SEBI Guardrail — Educational Surplus Tracker Only</div>
          <p className="mt-1 leading-relaxed">
            {surplus?.complianceNotice} WalletFlow does <strong>not</strong> recommend individual stocks, forecast equity returns, or move real money. Every everyday rupee you save via offers & spare-change round-ups simply builds visible investable discipline for your optional Paytm Money goal.
          </p>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">Accumulated Surplus Jar</div>
          <div className="text-2xl font-bold text-paytm-navy mt-1">
            ₹{(goal?.accumulatedSurplus || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-emerald-700 mt-1">Ready for simulated Bank/UPI handoff</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">Saved from Wallet Offers</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            ₹{(goal?.offerSavingsTotal || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Verified catalog discounts</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">Spare-Change Round-Ups</div>
          <div className="text-2xl font-bold text-paytm-cyan mt-1">
            ₹{(goal?.roundUpTotal || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Rule: {goal?.roundUpRule?.replace('_', ' ')}</div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs text-slate-500">Simulated Handoffs Logged</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            ₹{(goal?.simulatedHandoffTotal || 0).toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Via simulated Bank/UPI rail</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Goal Config + Simulated Handoff */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-5">
          <form onSubmit={handleSaveGoal} className="space-y-3.5">
            <h3 className="text-base font-bold text-paytm-navy flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-paytm-cyan" />
              Wealth Surplus Habit Settings
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Educational Goal Label</label>
              <select
                value={goalName}
                onChange={(e) => setGoalName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs bg-white"
              >
                <option value="Broad Index ETF Habit Jar (Educational)">Broad Index ETF Habit Jar (Educational)</option>
                <option value="Nifty 50 SIP Starter Goal (Educational)">Nifty 50 SIP Starter Goal (Educational)</option>
                <option value="Emergency Liquid Mutual Fund Jar (Educational)">Emergency Liquid Mutual Fund Jar (Educational)</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Target (₹)</label>
                <input
                  type="number"
                  min={200}
                  max={50000}
                  value={monthlyTarget}
                  onChange={(e) => setMonthlyTarget(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Round-Up Rule</label>
                <select
                  value={roundUpRule}
                  onChange={(e) => setRoundUpRule(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white"
                >
                  <option value="nearest_10">Nearest ₹10</option>
                  <option value="nearest_50">Nearest ₹50</option>
                  <option value="off">Off</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold py-2"
            >
              Save Surplus Habit Rule
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 space-y-3">
            <h4 className="text-sm font-bold text-paytm-navy flex items-center gap-1.5">
              <ArrowRightLeft className="w-4 h-4 text-emerald-600" />
              Simulated Paytm Money Handoff
            </h4>
            <p className="text-[11px] text-slate-500">
              Simulates routing your accumulated monthly savings to Paytm Money via a user-confirmed Bank/UPI mandate (never directly from PPI balance).
            </p>
            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                max={goal?.accumulatedSurplus || 0}
                value={handoffAmt}
                onChange={(e) => setHandoffAmt(e.target.value)}
                className="w-28 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold"
              />
              <button
                type="button"
                disabled={!goal?.accumulatedSurplus || goal.accumulatedSurplus <= 0}
                onClick={handleSimulatedHandoff}
                className="flex-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2 px-3 disabled:opacity-50"
              >
                Simulate Bank/UPI Handoff
              </button>
            </div>
          </div>

          {statusMsg && (
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{statusMsg}</span>
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">{errorMsg}</div>
          )}
        </div>

        {/* Educational Compounding Illustration Chart */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <h3 className="text-base font-bold text-paytm-navy">Illustrative Habit Consistency Curve (Educational)</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Compares saving ₹{Number(monthlyTarget).toLocaleString('en-IN')}/month in idle cash vs. an illustrative 8% p.a. broad index habit (hypothetical math only — equity returns are market-linked and not guaranteed).
            </p>
          </div>
          <div className="h-72 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={surplus?.projection || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="horizon" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} />
                <Tooltip formatter={(val) => [`₹${val.toLocaleString('en-IN')}`, '']} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="illustrativeIndexHabit8Pct"
                  name="Illustrative 8% p.a. Broad Index Habit (Hypothetical)"
                  stroke="#00BAF2"
                  fill="#E6F8FE"
                  strokeWidth={2.5}
                />
                <Area
                  type="monotone"
                  dataKey="disciplinedSavingsOnly"
                  name="Idle Cash Savings Only"
                  stroke="#002970"
                  fill="#E2E8F0"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
