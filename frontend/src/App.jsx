import React, { useCallback, useEffect, useState } from 'react';
import {
  Wallet, Compass, PiggyBank, ShieldCheck, LogOut, Sparkles, AlertTriangle,
} from 'lucide-react';
import { apiRequest } from './api.js';
import AuthOnboarding from './components/AuthOnboarding.jsx';
import WalletOverview from './components/WalletOverview.jsx';
import DiscoveryAndMissions from './components/DiscoveryAndMissions.jsx';
import SurplusWealthBridge from './components/SurplusWealthBridge.jsx';
import PrivacyAndAdmin from './components/PrivacyAndAdmin.jsx';
import SimulatedCheckoutModal from './components/SimulatedCheckoutModal.jsx';

const TABS = [
  { id: 'overview', label: 'Wallet & AI Coach', icon: Wallet },
  { id: 'discover', label: 'Merchants & Missions', icon: Compass },
  { id: 'surplus', label: 'Surplus → Wealth Jar', icon: PiggyBank },
  { id: 'privacy', label: 'Privacy & PM Analytics', icon: ShieldCheck },
];

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('wf_token') || '');
  const [user, setUser] = useState(null);
  const [consent, setConsent] = useState(null);
  const [personas, setPersonas] = useState([]);
  const [aiStatus, setAiStatus] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  const [activity, setActivity] = useState(null);
  const [recData, setRecData] = useState(null);
  const [merchants, setMerchants] = useState([]);
  const [missions, setMissions] = useState([]);
  const [surplus, setSurplus] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checkoutTarget, setCheckoutTarget] = useState(null);

  useEffect(() => {
    Promise.all([
      apiRequest('/auth/personas'),
      apiRequest('/system/ai-status'),
    ])
      .then(([pRes, aRes]) => {
        setPersonas(pRes.personas || []);
        setAiStatus(aRes);
      })
      .catch((e) => setError(e.message))
      .finally(() => {
        if (!token) setLoading(false);
      });
  }, [token]);

  const loadDashboardData = useCallback(async (authToken = token, opts = {}) => {
    if (!authToken) return;
    setError('');
    try {
      const [meRes, actRes, recRes, merRes, misRes, surRes, anaRes] = await Promise.all([
        apiRequest('/me', { token: authToken }),
        apiRequest('/activity/summary', { token: authToken }),
        apiRequest('/recommendations', {
          method: 'POST',
          token: authToken,
          body: opts.provider ? { provider: opts.provider } : {},
        }),
        apiRequest('/merchants', { token: authToken }),
        apiRequest('/missions', { token: authToken }),
        apiRequest('/surplus', { token: authToken }),
        apiRequest('/analytics', { token: authToken }),
      ]);
      setUser(meRes.user);
      setConsent(meRes.consent);
      setActivity(actRes);
      setRecData(recRes);
      setMerchants(merRes.merchants || []);
      setMissions(misRes.missions || []);
      setSurplus(surRes);
      setAnalytics(anaRes);
    } catch (e) {
      if (e.message.includes('Authentication') || e.message.includes('session')) {
        localStorage.removeItem('wf_token');
        setToken('');
        setUser(null);
      } else {
        setError(e.message);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      loadDashboardData(token);
    }
  }, [token, loadDashboardData]);

  const handleAuthenticated = ({ token: newToken, user: newUser, consent: newConsent }) => {
    localStorage.setItem('wf_token', newToken);
    setToken(newToken);
    setUser(newUser);
    setConsent(newConsent);
    setActiveTab('overview');
    setLoading(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('wf_token');
    setToken('');
    setUser(null);
    setConsent(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-paytm-navy font-semibold">
        Loading Paytm WalletFlow prototype...
      </div>
    );
  }

  if (!token || !user) {
    return <AuthOnboarding personas={personas} onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Prototype Disclaimer Bar */}
      <div className="bg-paytm-dark text-sky-100 text-[11px] py-1.5 px-4 text-center border-b border-white/10">
        Hackathon Prototype • Synthetic Demo Data & Simulated Payments Only • Not connected to live Paytm or Paytm Money systems
      </div>

      {/* Main Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-paytm-navy text-white flex items-center justify-center font-bold shadow-sm">
              <Sparkles className="w-5 h-5 text-paytm-cyan" />
            </div>
            <div>
              <div className="font-bold text-paytm-navy leading-tight text-base">
                Paytm <span className="text-paytm-cyan">WalletFlow</span>
              </div>
              <div className="text-[11px] text-slate-500">
                {user.name} • {user.personaTag}
              </div>
            </div>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-paytm-navy text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                </button>
              );
            })}
          </nav>

          <button
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-red-700 px-3 py-2 rounded-xl border border-slate-200 hover:border-red-200"
          >
            <LogOut className="w-3.5 h-3.5" />
            Switch User
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-5">
        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {activeTab === 'overview' && (
          <WalletOverview
            user={user}
            token={token}
            aiStatus={aiStatus}
            recData={recData}
            activity={activity}
            onRefreshAll={(opts) => loadDashboardData(token, opts)}
            onStartCheckout={(target) => setCheckoutTarget(target)}
            onOpenSurplus={() => setActiveTab('surplus')}
          />
        )}

        {activeTab === 'discover' && (
          <DiscoveryAndMissions
            merchants={merchants}
            missions={missions}
            token={token}
            onStartCheckout={(target) => setCheckoutTarget(target)}
            onRefreshAll={() => loadDashboardData(token)}
          />
        )}

        {activeTab === 'surplus' && (
          <SurplusWealthBridge
            surplus={surplus}
            token={token}
            onRefreshAll={() => loadDashboardData(token)}
          />
        )}

        {activeTab === 'privacy' && (
          <PrivacyAndAdmin
            consent={consent}
            aiStatus={aiStatus}
            analytics={analytics}
            token={token}
            onRefreshAll={() => loadDashboardData(token)}
          />
        )}
      </main>

      {checkoutTarget && (
        <SimulatedCheckoutModal
          merchant={checkoutTarget.merchant}
          offer={checkoutTarget.offer}
          token={token}
          user={user}
          onClose={() => setCheckoutTarget(null)}
          onCompleted={() => loadDashboardData(token)}
        />
      )}
    </div>
  );
}
