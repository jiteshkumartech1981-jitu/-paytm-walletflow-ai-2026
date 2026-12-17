import React, { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend,
} from 'recharts';
import { Lock, RotateCcw, BarChart3, PlusSquare, CheckCircle2, Cpu } from 'lucide-react';
import { CATEGORIES, apiRequest } from '../api.js';

export default function PrivacyAndAdmin({ consent, aiStatus, analytics, token, onRefreshAll }) {
  const [savingConsent, setSavingConsent] = useState(false);
  const [msg, setMsg] = useState('');

  // Admin sandbox form: new merchant + offer
  const [mName, setMName] = useState('');
  const [mCat, setMCat] = useState('Food & Chai');
  const [mChannel, setMChannel] = useState('offline_soundbox');
  const [mZone, setMZone] = useState('DLF CyberHub, Gurugram');
  const [mDesc, setMDesc] = useState('');
  const [oTitle, setOTitle] = useState('');
  const [oVal, setOVal] = useState(25);
  const [oMin, setOMin] = useState(120);
  const [mSponsored, setMSponsored] = useState(false);

  // Admin sandbox form: new mission
  const [misTitle, setMisTitle] = useState('');
  const [misCat, setMisCat] = useState('Commute');
  const [misCount, setMisCount] = useState(3);
  const [misPts, setMisPts] = useState(120);

  const updateConsentField = async (patch) => {
    setSavingConsent(true);
    setMsg('');
    try {
      await apiRequest('/consent', { method: 'POST', token, body: patch });
      await onRefreshAll();
      setMsg('Privacy & AI routing preferences updated immediately.');
    } finally {
      setSavingConsent(false);
    }
  };

  const handleResetPersonalization = async () => {
    const res = await apiRequest('/consent/reset', { method: 'POST', token });
    setMsg(res.message);
    await onRefreshAll();
  };

  const handleCreateMerchant = async (e) => {
    e.preventDefault();
    await apiRequest('/admin/merchants', {
      method: 'POST',
      token,
      body: {
        name: mName,
        category: mCat,
        channel: mChannel,
        cityZone: mZone,
        soundboxVerified: mChannel === 'offline_soundbox',
        isSponsored: mSponsored,
        description: mDesc,
        offerTitle: oTitle,
        discountType: 'flat',
        discountValue: Number(oVal),
        minSpend: Number(oMin),
      },
    });
    setMName('');
    setMDesc('');
    setOTitle('');
    setMsg('New demo merchant & offer added! Check Wallet Home or Discovery.');
    await onRefreshAll();
  };

  const handleCreateMission = async (e) => {
    e.preventDefault();
    await apiRequest('/admin/missions', {
      method: 'POST',
      token,
      body: {
        title: misTitle,
        description: `Complete ${misCount} simulated ${misCat} wallet transactions.`,
        targetCategory: misCat,
        targetCount: Number(misCount),
        rewardPoints: Number(misPts),
        minTxAmount: 50,
      },
    });
    setMisTitle('');
    setMsg('New demo mission added!');
    await onRefreshAll();
  };

  const baseline = analytics?.cohorts?.baseline_control || {};
  const aiCohort = analytics?.cohorts?.ai_assisted || {};
  const lift = analytics?.incrementalLift || {};

  const funnelChartData = [
    { metric: 'Activation %', Baseline: baseline.activationRate || 0, AI_Assisted: aiCohort.activationRate || 0 },
    { metric: 'Offer CTR %', Baseline: baseline.recommendationCtr || 0, AI_Assisted: aiCohort.recommendationCtr || 0 },
    { metric: 'Conversion %', Baseline: baseline.conversionRate || 0, AI_Assisted: aiCohort.conversionRate || 0 },
    { metric: 'Repeat Use %', Baseline: baseline.repeatUsageRate || 0, AI_Assisted: aiCohort.repeatUsageRate || 0 },
  ];

  return (
    <div className="space-y-8">
      {msg && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" /> {msg}
        </div>
      )}

      {/* Privacy & Consent Center */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-paytm-navy flex items-center gap-2">
              <Lock className="w-5 h-5 text-paytm-cyan" />
              DPDP Consent, Privacy & AI Provider Controls
            </h2>
            <p className="text-xs text-slate-500">
              Granular purpose toggles. Withdrawing consent immediately stops processing on that module.
            </p>
          </div>
          <button
            onClick={handleResetPersonalization}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Personalization Feedback
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {[
            {
              key: 'consent_insights',
              title: 'Spending Activity Insights',
              desc: 'Summarize synthetic categories & monthly budget pacing. Turn off to freeze transaction insight processing.',
            },
            {
              key: 'consent_recommendations',
              title: 'AI Personalised Discovery',
              desc: 'Rank Soundbox/online offers and explain why they appeared.',
            },
            {
              key: 'consent_surplus_bridge',
              title: 'Surplus-to-Wealth Educational Bridge',
              desc: 'Track offer savings & spare-change round-ups toward your Paytm Money educational goal.',
            },
            {
              key: 'consent_analytics',
              title: 'Anonymized Pilot Telemetry',
              desc: 'Contribute SHA-256 anonymized cohort events (never linked to your name or email).',
            },
          ].map((item) => {
            const active = Boolean(consent?.[item.key]);
            return (
              <div key={item.key} className="flex items-start justify-between gap-4 p-4 rounded-xl border border-slate-200 bg-slate-50/50">
                <div>
                  <div className="text-sm font-bold text-slate-900">{item.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">{item.desc}</div>
                </div>
                <button
                  disabled={savingConsent}
                  onClick={() => updateConsentField({ [item.key]: !active })}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${
                    active ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {active ? 'Enabled' : 'Paused'}
                </button>
              </div>
            );
          })}
        </div>

        {/* Multi-Provider AI Gateway Status */}
        <div className="rounded-xl border border-sky-200 bg-sky-50/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-paytm-navy">
              <Cpu className="w-4 h-4 text-paytm-cyan" />
              Multi-Provider AI Gateway Status (Keys Stored Server-Side Only)
            </div>
            <select
              value={consent?.ai_provider_preference || 'auto'}
              onChange={(e) => updateConsentField({ ai_provider_preference: e.target.value })}
              className="text-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
            >
              <option value="auto">Auto Cascade (Gemini → Adaption → OpenAI → Fallback)</option>
              <option value="deterministic">Deterministic Zero-Key Mode</option>
              <option value="gemini">Prefer Gemini</option>
              <option value="adaption">Prefer Adaption Labs</option>
              <option value="openai">Prefer OpenAI</option>
            </select>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            {[
              { name: 'Gemini API', ready: aiStatus?.providers?.gemini },
              { name: 'Adaption Labs API', ready: aiStatus?.providers?.adaption },
              { name: 'OpenAI API', ready: aiStatus?.providers?.openai },
              { name: 'Deterministic Guardrail', ready: true },
            ].map((p) => (
              <div key={p.name} className="bg-white rounded-lg border border-slate-200 px-3 py-2 flex items-center justify-between">
                <span className="font-medium text-slate-700">{p.name}</span>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  p.ready ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                }`}>
                  {p.ready ? 'READY' : 'UNSET'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PM Experiment & Analytics Dashboard */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div>
          <h2 className="text-lg font-bold text-paytm-navy flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-paytm-cyan" />
            PM Experiment Dashboard (Anonymized Baseline vs. AI-Assisted Lift)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{analytics?.privacyNote}</p>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <div className="rounded-xl bg-sky-50 border border-sky-100 p-4">
            <div className="text-xs text-slate-600">Activation Lift (AI vs Control)</div>
            <div className="text-2xl font-bold text-paytm-navy mt-1">+{lift.activationLiftPctPoints || 0} pp</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              AI {aiCohort.activationRate || 0}% vs Control {baseline.activationRate || 0}%
            </div>
          </div>
          <div className="rounded-xl bg-emerald-50 border border-emerald-100 p-4">
            <div className="text-xs text-slate-600">Repeat Usage Lift</div>
            <div className="text-2xl font-bold text-emerald-700 mt-1">+{lift.repeatUsageLiftPctPoints || 0} pp</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              AI {aiCohort.repeatUsageRate || 0}% vs Control {baseline.repeatUsageRate || 0}%
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
            <div className="text-xs text-slate-600">Recommendation CTR Lift</div>
            <div className="text-2xl font-bold text-slate-900 mt-1">+{lift.ctrLiftPctPoints || 0} pp</div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Feedback logged: {analytics?.feedbackSummary?.thumbs_up || 0} 👍 / {analytics?.feedbackSummary?.thumbs_down || 0} 👎
            </div>
          </div>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={funnelChartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
              <YAxis unit="%" tick={{ fontSize: 12 }} />
              <Tooltip formatter={(val) => [`${val}%`, '']} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="Baseline" name="Baseline Control (No AI)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="AI_Assisted" name="AI-Assisted WalletFlow" fill="#00BAF2" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Admin Sandbox Catalog Configurator */}
      <section className="grid lg:grid-cols-2 gap-6">
        <form onSubmit={handleCreateMerchant} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-base font-bold text-paytm-navy flex items-center gap-2">
            <PlusSquare className="w-4 h-4 text-paytm-cyan" />
            Admin Sandbox: Add Demo Merchant & Offer
          </h3>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              placeholder="Merchant Name (e.g., Third Wave Coffee)"
              value={mName}
              onChange={(e) => setMName(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <select value={mCat} onChange={(e) => setMCat(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <select value={mChannel} onChange={(e) => setMChannel(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
              <option value="offline_soundbox">Offline Soundbox</option>
              <option value="online">Online</option>
            </select>
            <input
              placeholder="Zone (e.g., CyberHub)"
              value={mZone}
              onChange={(e) => setMZone(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <input
            required
            placeholder="Merchant description"
            value={mDesc}
            onChange={(e) => setMDesc(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
          />
          <div className="grid grid-cols-3 gap-2">
            <input
              required
              placeholder="Offer title (e.g., Flat ₹30 off)"
              value={oTitle}
              onChange={(e) => setOTitle(e.target.value)}
              className="col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <input
              type="number"
              min={5}
              value={oVal}
              onChange={(e) => setOVal(e.target.value)}
              placeholder="₹ Off"
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
          </div>
          <div className="flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700">
              <input type="checkbox" checked={mSponsored} onChange={(e) => setMSponsored(e.target.checked)} />
              Label as Sponsored placement
            </label>
            <button type="submit" className="rounded-lg bg-paytm-navy hover:bg-paytm-dark text-white text-xs font-semibold px-4 py-2">
              Add Merchant + Offer
            </button>
          </div>
        </form>

        <form onSubmit={handleCreateMission} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-base font-bold text-paytm-navy flex items-center gap-2">
              <PlusSquare className="w-4 h-4 text-paytm-cyan" />
              Admin Sandbox: Launch Demo Mission
            </h3>
            <input
              required
              placeholder="Mission Title (e.g., Weekend Pharmacy & Grocery Check)"
              value={misTitle}
              onChange={(e) => setMisTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="grid grid-cols-3 gap-3">
              <select value={misCat} onChange={(e) => setMisCat(e.target.value)} className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs bg-white">
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input
                type="number"
                min={1}
                max={10}
                value={misCount}
                onChange={(e) => setMisCount(e.target.value)}
                placeholder="Target Count"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="number"
                min={10}
                max={500}
                value={misPts}
                onChange={(e) => setMisPts(e.target.value)}
                placeholder="Points"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="rounded-lg bg-paytm-navy hover:bg-paytm-dark text-white text-xs font-semibold px-4 py-2">
              Create Mission
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
