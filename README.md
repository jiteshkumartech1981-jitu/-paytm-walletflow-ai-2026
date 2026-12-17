# Paytm WalletFlow — AI-First Everyday Spend Pocket & Surplus Bridge

> **Hackathon Prototype Notice:** Built for the **Paytm Build for India AI Hackathon – Gurugram (Problem Statement 2: Wallet — Use the Paytm Wallet to Gain Market Share)**. All balances, merchant transactions, reward points, and Paytm Money handoffs use **synthetic demo data** and **simulated flows**. Not affiliated with or connected to live Paytm, PPSL, PPBL, or Paytm Money systems.

**Live Demo:** https://paytm-walletflow-ai.onrender.com/ *(Hosted on Render Free tier — allow ~30–50s on cold wake-up.)*

---

## 1. Product Overview
**Paytm WalletFlow** transforms Paytm Wallet from a passive stored-value container into an intelligent **Everyday Spend Pocket** that:
1. **Separates daily micro-spends** (commute, chai/snacks, groceries, quick commerce, utilities) from a user's primary bank passbook.
2. **Delivers explainable, consent-gated discovery** of Soundbox-verified offline merchants and online partners—ranked deterministically by routine affinity, active missions, RBI KYC eligibility, and user feedback, then explained in plain language by a grounded Multi-Provider AI layer.
3. **Drives repeat habits with Smart Missions** calibrated to everyday routines.
4. **Bridges everyday wallet discipline to wealth via the Compliant Surplus Jar:** Tracks verified offer savings + optional spare-change round-ups in an educational Surplus Jar with a simulated **Bank/UPI handoff** to Paytm Money (explicitly respecting RBI PPI & SEBI rules—no direct wallet-to-stock buying, no individual stock recommendations).

---

## 2. Architecture & Tech Stack
- **Frontend:** React 18, Vite 6, Tailwind CSS, Recharts, Lucide Icons
- **Backend:** Node.js (v24) + Express + built-in `node:sqlite` + Helmet + CORS
- **AI Layer (Multi-Provider + Zero-Key Fallback):**
  - Supports **Google Gemini**, **Adaption Labs**, and **OpenAI** via environment variables, plus an automatic **Grounded Deterministic Fallback** so the prototype runs reliably offline or without keys.
  - Enforces a **Strict Guardrail Validator** blocking stock-buying tips, guaranteed-return claims, deceptive urgency, and unverified currency amounts.

---

## 3. Repository Structure
```text
paytm-walletflow/
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── src/
│   │   ├── server.js          # Express API & routes
│   │   ├── db.js              # SQLite schema & realistic synthetic seed data
│   │   ├── auth.js            # HMAC demo tokens & PBKDF2 password hashing
│   │   ├── recommender.js     # Privacy-safe context builder & deterministic ranker
│   │   ├── aiEngine.js        # Gemini / Adaption / OpenAI gateway + guardrails
│   │   └── analytics.js       # SHA-256 anonymized experiment funnel telemetry
│   └── test/
│       └── api.test.js        # Automated tests (guardrails, KYC, consent, checkout, edge cases)
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── api.js
│       └── components/
│           ├── AuthOnboarding.jsx
│           ├── WalletOverview.jsx
│           ├── DiscoveryAndMissions.jsx
│           ├── SurplusWealthBridge.jsx
│           ├── PrivacyAndAdmin.jsx
│           └── SimulatedCheckoutModal.jsx
├── docs/
│   ├── PHASE3_PRODUCT_DESIGN.md
│   ├── ONE_PAGE_PROPOSAL.md
│   ├── CASE_STUDY_AND_PILOT.md
│   ├── API_DOCUMENTATION.md
│   ├── DEMO_SCRIPT.md
│   └── PITCH_DECK_OUTLINE.md
└── README.md
```

---

## 4. Local Setup & Running

### Prerequisites
- **Node.js 22+** (tested on Node v24.21.0) and npm

### 1) Configure Backend
```powershell
cd backend
copy .env.example .env
# Optional: Add GEMINI_API_KEY, ADAPTION_API_KEY, and/or OPENAI_API_KEY inside .env
# Leave blank to run in Deterministic Grounded Demo Mode!
npm.cmd install
npm.cmd test
npm.cmd start
```
Backend runs on `http://localhost:4000`.

### 2) Configure Frontend
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
Open `http://localhost:5173` in your browser. Vite proxies `/api/*` directly to `http://localhost:4000`.

---

## 5. Key Compliance & Safety Limitations
- **Simulated Money Only:** No real PPI issuance, UPI settlement, or Paytm Money brokerage execution occurs.
- **RBI PPI Rules Modeled:** Small PPI demo users (`Priya Nair`) are transparently capped at ₹10,000 balance/monthly load and restricted from `Full-KYC Only` offers; `Aarav Mehta` demonstrates Full-KYC capacity.
- **SEBI & Financial Advice Guardrail:** Surplus-to-Wealth Jar provides educational habit math only and explicitly routes simulated investments via Bank/UPI—not PPI wallet funds.
- **DPDP Act Readiness:** Unbundled consent toggles allow instant pausing of insights, recommendations, surplus tracking, or anonymized telemetry.
