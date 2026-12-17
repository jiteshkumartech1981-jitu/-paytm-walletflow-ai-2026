# Paytm WalletFlow — REST API Documentation

Base URL (local): `http://localhost:4000/api`  
Authentication: `Authorization: Bearer <token>` (for all routes except `/health`, `/system/ai-status`, `/auth/*`).

---

## System & Auth

### `GET /api/health`
Returns service status (`mode: "simulated_demo"`).

### `GET /api/system/ai-status`
Returns boolean availability of `gemini`, `adaption`, `openai`, and `deterministic` providers (never exposes API keys).

### `GET /api/auth/personas`
Lists pre-seeded synthetic personas (`Aarav Mehta`, `Priya Nair`, `Rohan Kapoor`).

### `POST /api/auth/demo-login`
Body: `{ "userId": 1 }` -> Returns `{ token, user, consent }`.

### `POST /api/auth/login`
Body: `{ "email": "...", "password": "..." }` -> Returns `{ token, user, consent }`.

### `POST /api/auth/register`
Creates a new synthetic user with granular DPDP consent flags, KYC tier (`small_ppi` | `full_kyc`), monthly budget, initial simulated load, interests, and surplus round-up rule.

---

## Profile, Simulated Wallet & Consent

### `GET /api/me`
Returns authenticated user profile and consent settings.

### `PATCH /api/me/preferences`
Body: `{ "interests": [...], "monthlyBudget": 5000, "kycTier": "full_kyc" }`

### `POST /api/wallet/load-simulate`
Body: `{ "amount": 500 }`  
Enforces RBI Small PPI ₹10,000 balance/monthly load cap when `kycTier === "small_ppi"`.

### `GET /api/consent` & `POST /api/consent`
Read or update `consent_insights`, `consent_recommendations`, `consent_surplus_bridge`, `consent_analytics`, and `ai_provider_preference` (`auto | deterministic | gemini | adaption | openai`).

### `POST /api/consent/reset`
Clears user's feedback history (`feedback_events`) to reset personalization.

---

## Insights, AI Recommendations & Merchants

### `GET /api/activity/summary`
Returns `totals`, `byCategory`, `dailyTrend`, and `transactions` (returns empty/paused state if `consent_insights` is disabled).

### `PATCH /api/activity/transactions/:id`
Body: `{ "category": "Groceries" }` — Allows user to correct misclassified spending categories.

### `POST /api/recommendations`
Body (optional): `{ "provider": "auto" }`  
Runs Privacy-Safe Context Builder -> Deterministic Eligibility/Ranking -> Multi-Provider LLM Explainer -> Guardrail Validator. Returns `coachHeadline`, `coachTip`, `recommendations[]` (with `scoreBreakdown`, `deterministicReasons`, `aiExplanation`), `lockedKycCount`, and `aiMeta`.

### `GET /api/merchants`
Query params: `?category=...&channel=offline_soundbox|online`. Returns participating merchants, offers, `soundboxVerified`, `isSponsored`, and `eligibleForUser`.

---

## Simulated Checkout, Missions, Surplus Bridge & Feedback

### `POST /api/payments/simulate`
Body: `{ "merchantId": 2, "offerId": 2, "amount": 100, "applyRoundUp": true }`  
Deducts simulated net payable + round-up, records simulated transaction, increments matching Missions, updates Surplus Wealth Jar, and logs anonymized analytics.

### `GET /api/missions` & `POST /api/missions/:id/claim`
Lists active missions & progress; claims simulated reward points once `completed === true`.

### `GET /api/surplus`
Returns Surplus Wealth Jar totals, educational 1M–12M curve, and RBI/SEBI compliance notice.

### `POST /api/surplus/goal`
Body: `{ "goalName": "...", "monthlyTarget": 1200, "roundUpRule": "nearest_10" }`

### `POST /api/surplus/simulate-handoff`
Body: `{ "amount": 200 }` — Logs simulated Bank/UPI transfer to Paytm Money educational goal.

### `POST /api/feedback`
Body: `{ "targetType": "offer", "targetId": 1, "action": "thumbs_up | thumbs_down | hide | clicked" }`

---

## Anonymized Analytics & Admin Sandbox

### `GET /api/analytics`
Returns SHA-256 anonymized cohort metrics comparing `baseline_control` vs `ai_assisted` (`activationRate`, `recommendationCtr`, `conversionRate`, `repeatUsageRate`, `optOutRate`, incremental lift).

### `POST /api/admin/merchants` & `POST /api/admin/missions`
Adds new demo merchants/offers or missions live for hackathon testing.
