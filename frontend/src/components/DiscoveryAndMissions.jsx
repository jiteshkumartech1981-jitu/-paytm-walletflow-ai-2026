import React, { useState } from 'react';
import { Award, Lock, MapPin, Store, Volume2 } from 'lucide-react';
import { CATEGORIES, apiRequest } from '../api.js';

export default function DiscoveryAndMissions({ merchants, missions, token, onStartCheckout, onRefreshAll }) {
  const [catFilter, setCatFilter] = useState('All');
  const [channelFilter, setChannelFilter] = useState('all');
  const [claimMsg, setClaimMsg] = useState('');

  const filteredMerchants = merchants.filter((m) => {
    if (catFilter !== 'All' && m.category !== catFilter) return false;
    if (channelFilter !== 'all' && m.channel !== channelFilter) return false;
    return true;
  });

  const handleClaim = async (missionId) => {
    const res = await apiRequest(`/missions/${missionId}/claim`, { method: 'POST', token });
    setClaimMsg(res.message);
    await onRefreshAll();
  };

  return (
    <div className="space-y-8">
      {/* Smart Missions Section */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-paytm-navy flex items-center gap-2">
              <Award className="w-5 h-5 text-paytm-cyan" />
              Smart Habit Missions (Simulated Points)
            </h2>
            <p className="text-xs text-slate-500">
              Transparent goals designed to turn first-time activations into steady everyday wallet habits.
            </p>
          </div>
          {claimMsg && (
            <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-3 py-1 rounded-full">
              {claimMsg}
            </span>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {missions.map((m) => {
            const pct = Math.min(100, Math.round((m.currentCount / m.targetCount) * 100));
            return (
              <div key={m.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-paytm-sky text-paytm-navy">
                      {m.targetCategory}
                    </span>
                    <span className="text-xs font-bold text-emerald-700">+{m.rewardPoints} Sim Pts</span>
                  </div>
                  <h3 className="font-bold text-slate-900 mt-2">{m.title}</h3>
                  <p className="text-xs text-slate-600 mt-1">{m.description}</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Min spend ₹{m.minTxAmount}/tx • Valid {m.expiryDays} days • Simulated rewards only
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-slate-600">Progress</span>
                    <span className="text-paytm-navy">{m.currentCount} / {m.targetCount}</span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-paytm-cyan transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  {m.completed && !m.claimed && (
                    <button
                      onClick={() => handleClaim(m.id)}
                      className="w-full mt-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-2"
                    >
                      Claim {m.rewardPoints} Simulated Points
                    </button>
                  )}
                  {m.claimed && (
                    <div className="text-center text-xs font-semibold text-emerald-700 py-1">
                      Reward Claimed
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Merchant Discovery Directory */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-paytm-navy flex items-center gap-2">
              <Store className="w-5 h-5 text-paytm-cyan" />
              Participating Demo Merchant Directory
            </h2>
            <p className="text-xs text-slate-500">
              Combines Paytm’s offline Soundbox footprint with online express categories. Sponsored placements are explicitly labeled.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
            >
              <option value="all">All Channels</option>
              <option value="offline_soundbox">Offline Soundbox</option>
              <option value="online">Online / App</option>
            </select>
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-medium"
            >
              <option value="All">All Categories</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        </div>

        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredMerchants.map((m) => (
            <div key={m.id} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                    {m.category}
                  </span>
                  {m.soundboxVerified && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700">
                      <Volume2 className="w-3 h-3" /> Soundbox
                    </span>
                  )}
                  {m.isSponsored && (
                    <span className="text-[11px] px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                      Sponsored
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="font-bold text-slate-900">{m.name}</h3>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 mt-0.5">
                    <MapPin className="w-3 h-3" /> {m.cityZone}
                  </div>
                  <p className="text-xs text-slate-600 mt-2">{m.description}</p>
                </div>

                {m.offer && (
                  <div className="rounded-xl bg-sky-50 border border-sky-100 p-2.5 text-xs">
                    <div className="font-semibold text-paytm-navy">{m.offer.title}</div>
                    <div className="text-slate-600 mt-0.5">{m.offer.discountLabel}</div>
                  </div>
                )}
              </div>

              {m.eligibleForUser ? (
                <button
                  onClick={() => onStartCheckout({ merchant: m, offer: m.offer })}
                  className="w-full rounded-lg bg-paytm-navy hover:bg-paytm-dark text-white text-xs font-semibold py-2 transition-colors"
                >
                  Simulate Wallet Payment
                </button>
              ) : (
                <div className="flex items-center justify-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold py-2 px-3">
                  <Lock className="w-3.5 h-3.5" /> Requires Full-KYC PPI (RBI Rule)
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
