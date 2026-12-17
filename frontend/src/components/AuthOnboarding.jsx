import React, { useState } from 'react';
import { ShieldCheck, Sparkles, UserCheck, ArrowRight, Lock } from 'lucide-react';
import { CATEGORIES, apiRequest } from '../api.js';

export default function AuthOnboarding({ personas, onAuthenticated }) {
  const [mode, setMode] = useState('personas'); // personas | login | register
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Login form
  const [loginEmail, setLoginEmail] = useState('aarav@demo.in');
  const [loginPassword, setLoginPassword] = useState('demo1234');

  // Register onboarding form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [kycTier, setKycTier] = useState('full_kyc');
  const [monthlyBudget, setMonthlyBudget] = useState(5000);
  const [initialLoad, setInitialLoad] = useState(2000);
  const [interests, setInterests] = useState(['Commute', 'Food & Chai', 'Groceries']);
  const [roundUpRule, setRoundUpRule] = useState('nearest_10');
  const [consentInsights, setConsentInsights] = useState(true);
  const [consentRecommendations, setConsentRecommendations] = useState(true);
  const [consentSurplusBridge, setConsentSurplusBridge] = useState(true);
  const [consentAnalytics, setConsentAnalytics] = useState(true);

  const toggleInterest = (cat) => {
    setInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat].slice(0, 6)
    );
  };

  const handleDemoLogin = async (userId) => {
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/demo-login', { method: 'POST', body: { userId } });
      onAuthenticated(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEmailLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/login', {
        method: 'POST',
        body: { email: loginEmail, password: loginPassword },
      });
      onAuthenticated(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await apiRequest('/auth/register', {
        method: 'POST',
        body: {
          name,
          email,
          password,
          kycTier,
          monthlyBudget: Number(monthlyBudget),
          initialLoad: Number(initialLoad),
          interests,
          roundUpRule,
          consentInsights,
          consentRecommendations,
          consentSurplusBridge,
          consentAnalytics,
        },
      });
      onAuthenticated(data);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-paytm-dark via-paytm-navy to-slate-900 text-white flex flex-col justify-center py-10 px-4">
      <div className="max-w-5xl mx-auto w-full space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-paytm-cyan/20 border border-paytm-cyan/40 text-sky-200 text-xs font-medium mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Paytm Build for India AI Hackathon • Simulated Demo Prototype
            </div>
            <h1 className="text-3xl md:text-4xl font-bold tracking-tight">
              Paytm <span className="text-paytm-cyan">WalletFlow</span>
            </h1>
            <p className="text-slate-300 mt-2 max-w-2xl text-sm md:text-base">
              An AI-first Everyday Spend Pocket that keeps your bank passbook clean, discovers Soundbox-verified local value, and channels offer savings into a compliant Wealth Surplus Jar.
            </p>
          </div>
          <div className="bg-white/10 backdrop-blur border border-white/15 rounded-xl p-3.5 text-xs text-slate-200 max-w-xs">
            <div className="flex items-center gap-2 font-semibold text-white mb-1">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              Safety & Compliance Mode
            </div>
            Uses synthetic demo data only. Zero real money movement, zero credit underwriting, and DPDP-style granular consent.
          </div>
        </div>

        <div className="bg-white text-slate-900 rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
          <div className="flex border-b border-slate-200 bg-slate-50 px-4 pt-3 gap-2">
            {[
              { id: 'personas', label: '1-Click Demo Personas' },
              { id: 'register', label: 'New User Onboarding + Consent' },
              { id: 'login', label: 'Email Sign In' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => { setMode(tab.id); setError(''); }}
                className={`px-4 py-2.5 text-sm font-semibold rounded-t-lg border-b-2 transition-colors ${
                  mode === tab.id
                    ? 'border-paytm-cyan text-paytm-navy bg-white'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="p-6">
            {error && (
              <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
                {error}
              </div>
            )}

            {mode === 'personas' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-paytm-navy">Choose a Synthetic Demo Persona</h2>
                    <p className="text-sm text-slate-500">
                      Test Full-KYC vs Small PPI regulatory filtering, AI Coach insights, and Baseline vs AI-Assisted cohorts instantly.
                    </p>
                  </div>
                </div>
                <div className="grid md:grid-cols-3 gap-4">
                  {personas.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-xl border border-slate-200 p-4 hover:border-paytm-cyan hover:shadow-md transition-all flex flex-col justify-between bg-slate-50/50"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full ${
                            p.kycTier === 'full_kyc'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}>
                            {p.kycTier === 'full_kyc' ? 'Full-KYC PPI' : 'Small PPI (₹10k cap)'}
                          </span>
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                            {p.cohort === 'ai_assisted' ? 'AI Cohort' : 'Control Cohort'}
                          </span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-base">{p.name}</h3>
                        <p className="text-xs text-paytm-navy font-medium mt-0.5">{p.personaTag}</p>
                        <div className="mt-3 text-xs text-slate-600 space-y-1">
                          <div>Sim Balance: <span className="font-semibold text-slate-900">₹{p.walletBalance.toLocaleString('en-IN')}</span></div>
                          <div>Monthly Budget: <span className="font-semibold text-slate-900">₹{p.monthlyBudget.toLocaleString('en-IN')}</span></div>
                        </div>
                      </div>
                      <button
                        disabled={loading}
                        onClick={() => handleDemoLogin(p.id)}
                        className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-paytm-navy hover:bg-paytm-dark text-white text-sm font-semibold py-2.5 px-4 transition-colors disabled:opacity-60"
                      >
                        <UserCheck className="w-4 h-4" />
                        Launch Demo as {p.name.split(' ')[0]}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {mode === 'login' && (
              <form onSubmit={handleEmailLogin} className="max-w-md space-y-4">
                <h2 className="text-lg font-bold text-paytm-navy">Sign In with Demo Credentials</h2>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-paytm-cyan"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password (demo: demo1234)</label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-paytm-cyan"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-lg bg-paytm-navy hover:bg-paytm-dark text-white text-sm font-semibold py-2.5 px-5"
                >
                  Sign In <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            )}

            {mode === 'register' && (
              <form onSubmit={handleRegister} className="grid md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <h2 className="text-lg font-bold text-paytm-navy">Create Synthetic Profile</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                      <input
                        required
                        placeholder="e.g., Kabir Sharma"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                      <input
                        type="email"
                        required
                        placeholder="kabir@demo.in"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        placeholder="min 6 chars"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Simulated KYC</label>
                      <select
                        value={kycTier}
                        onChange={(e) => setKycTier(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                      >
                        <option value="full_kyc">Full-KYC (₹2L)</option>
                        <option value="small_ppi">Small PPI (₹10k)</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Sim Top-Up (₹)</label>
                      <input
                        type="number"
                        min={100}
                        max={kycTier === 'small_ppi' ? 10000 : 50000}
                        value={initialLoad}
                        onChange={(e) => setInitialLoad(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Monthly Wallet Budget (₹)</label>
                      <input
                        type="number"
                        min={500}
                        value={monthlyBudget}
                        onChange={(e) => setMonthlyBudget(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Surplus Round-Up</label>
                      <select
                        value={roundUpRule}
                        onChange={(e) => setRoundUpRule(e.target.value)}
                        className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm bg-white"
                      >
                        <option value="nearest_10">Nearest ₹10</option>
                        <option value="nearest_50">Nearest ₹50</option>
                        <option value="off">Off</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">Everyday Wallet Priorities</label>
                    <div className="flex flex-wrap gap-1.5">
                      {CATEGORIES.map((cat) => (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => toggleInterest(cat)}
                          className={`text-xs px-2.5 py-1 rounded-full border font-medium transition-colors ${
                            interests.includes(cat)
                              ? 'bg-paytm-navy text-white border-paytm-navy'
                              : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="bg-slate-50 rounded-xl p-4 border border-slate-200 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center gap-2 text-paytm-navy font-bold text-sm mb-2">
                      <Lock className="w-4 h-4 text-paytm-cyan" />
                      DPDP-Aligned Granular Consent Notice
                    </div>
                    <p className="text-xs text-slate-600 mb-3">
                      Choose exactly which features may process your synthetic wallet activity. Unbundled & reversible anytime.
                    </p>
                    <div className="space-y-2.5 text-xs">
                      {[
                        {
                          checked: consentInsights,
                          set: setConsentInsights,
                          title: 'Spending Activity Insights',
                          desc: 'Summarize category totals & budget pacing (no raw PII sent to LLMs).',
                        },
                        {
                          checked: consentRecommendations,
                          set: setConsentRecommendations,
                          title: 'AI Merchant & Offer Discovery',
                          desc: 'Rank eligible local Soundbox & online offers with explanations.',
                        },
                        {
                          checked: consentSurplusBridge,
                          set: setConsentSurplusBridge,
                          title: 'Surplus-to-Wealth Educational Bridge',
                          desc: 'Track offer savings & round-ups in your simulated Wealth Jar.',
                        },
                        {
                          checked: consentAnalytics,
                          set: setConsentAnalytics,
                          title: 'Anonymized Experiment Telemetry',
                          desc: 'Log SHA-256 anonymized lift events (never linked to name/email).',
                        },
                      ].map((item) => (
                        <label key={item.title} className="flex items-start gap-2.5 p-2 rounded-lg bg-white border border-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={item.checked}
                            onChange={(e) => item.set(e.target.checked)}
                            className="mt-0.5 rounded text-paytm-navy focus:ring-paytm-cyan"
                          />
                          <div>
                            <div className="font-semibold text-slate-800">{item.title}</div>
                            <div className="text-slate-500">{item.desc}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-lg bg-paytm-cyan hover:bg-sky-500 text-paytm-dark font-bold text-sm py-2.5 px-4 transition-colors"
                  >
                    {loading ? 'Creating Demo Profile...' : 'Complete Onboarding & Launch WalletFlow'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
