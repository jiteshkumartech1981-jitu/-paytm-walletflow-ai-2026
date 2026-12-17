# Phase 3 — Final Product Design: Paytm WalletFlow

> **Disclaimer:** Prototype demonstration only. Uses synthetic demo data and simulated payment/wealth flows. Not affiliated with or connected to live Paytm, PPSL, PPBL, or Paytm Money production systems.

---

## 1. Product Name & Core Value Proposition
- **Product Name:** **Paytm WalletFlow** *(Everyday AI Spend Pocket + Smart Surplus Bridge)*
- **Tagline:** *Keep your bank statement clean, unlock contextual local merchant value, and turn everyday wallet savings into investable surplus.*
- **Core Value Proposition:**
  1. **Smart Spend Separation:** Ring-fences frequent small-ticket spends (chai, commute, groceries, QSR, utilities) from the primary salary/savings bank account.
  2. **Explainable Contextual Discovery:** Replaces generic coupon spam with 2–4 ranked, explainable local Soundbox & online merchant recommendations matched to consented user routines.
  3. **Adaptive Micro-Missions:** Builds repeat wallet habits (1st -> 3rd -> weekly streak) using calibrated, achievable missions and transparent simulated rewards.
  4. **Compliant Surplus-to-Wealth Bridge (Stocks/ETF Habit Hook):** Tracks verified savings from offer discounts, budget discipline, and optional spare-change round-ups inside a **Surplus Wealth Jar**, with an educational simulation & compliant user-confirmed handoff concept to SEBI-registered **Paytm Money** (via linked bank/UPI—never using PPI wallet balance directly for equities and never recommending individual stocks).

---

## 2. Complete End-to-End User Journey

| Stage | User Action | System & AI Behavior | Guardrails & Trust |
| :--- | :--- | :--- | :--- |
| **1. Onboard & Consent** | Signs in (demo user or new profile), picks KYC simulation tier (Small PPI vs Full-KYC), sets spend interests & optional Surplus Wealth Jar goal. | Presents granular, unbundled DPDP-style consent toggles (Insights, Personalised Discovery, Surplus Tracking, Experiment Telemetry). | No pre-checked marketing consent; one-click withdraw/reset anytime. |
| **2. Understand Activity** | Views Wallet Balance, monthly category spend chart, category recategorization, and AI Wallet Coach summary. | Context Builder aggregates synthetic/permitted spends into safe category features; AI Coach highlights top routines & budget pacing. | User can fix misclassified categories; explicit "Not financial/investment advice" banner. |
| **3. Discover & Decide** | Reviews top AI-ranked merchant offers, Soundbox local spots, and active Missions; clicks *"Why this?"*. | Deterministic engine filters by KYC/eligibility & ranks candidates; Multi-LLM layer writes grounded plain-language explanations. | Shows exact score factors, sponsored tags, and model/fallback provenance. |
| **4. Act (Simulated Pay)** | Completes a simulated Paytm Wallet payment at a merchant (with optional ₹10/₹50 spare-change round-up to Surplus Jar). | Updates simulated wallet balance, logs transaction, increments Mission progress, and adds verified savings + round-up to Surplus Jar. | Zero autonomous debits; explicit user confirmation modal; simulated rail only. |
| **5. Surplus-to-Wealth Bridge** | Inspects Surplus Jar progress (e.g., ₹640 saved this month) and runs educational Wealth Goal Projection or simulated Paytm Money Handoff. | Projects simple educational milestone timelines (broad index/ETF habit concepts only—no stock picks) and simulates Bank/UPI handoff. | Clearly states PPI balances cannot directly buy stocks; zero SEBI advisory claims. |
| **6. Feedback & Improve** | Gives thumbs-up/down, hides recommendations, edits interests, or pauses AI personalization. | Feedback engine adjusts future category weights immediately and logs anonymized experiment lift events. | Reset personalization or delete demo profile data in one click. |
| **7. PM / Experiment Console** | Product team inspects Control vs. AI-Assisted cohort metrics and configures demo merchants/offers/missions. | Computes activation rate, recommendation CTR, simulated conversion, repeat usage, and incremental lift without exposing PII. | Strict schema separation between PII tables and `analytics_events`. |

---

## 3. MVP Scope vs. Future Roadmap

### MVP (Built in This Hackathon Prototype)
- Demo authentication + persona switcher + new-user onboarding
- Granular DPDP-style consent & privacy center (toggle, withdraw, reset, delete)
- AI Wallet Coach (routine insights + grounded explanations + "Why this?" drawer)
- Personalised Merchant Discovery (Soundbox local & online merchants, sponsored badges, KYC eligibility awareness)
- Smart Missions & Simulated Rewards Engine
- Wallet Activity Insights (Recharts visualizations + inline transaction recategorization)
- **Smart Surplus & Paytm Money Bridge** (round-ups + offer savings tracker + educational goal simulator + compliant Bank/UPI handoff modal)
- User Feedback Loop (thumbs up/down, hide, real-time re-ranking)
- Multi-Provider AI Gateway (`Gemini`, `Adaption Labs`, `OpenAI`, plus automatic `Deterministic Fallback`) with hallucination guardrails
- Admin / Experiment Analytics Dashboard (Control vs AI-Assisted funnel lift + catalog/mission builder)

### Future Production Roadmap (Post-Hackathon)
- Integration with PPSL final RBI-authorized PPI ledger & NPCI Full-KYC UPI interoperability APIs
- Real-time Paytm Soundbox merchant availability & location-aware (opt-in) geofencing
- DPDP Consent Manager API integration (Sahamati / MeitY Consent Manager framework)
- Official Paytm Money OAuth/deep-link handoff using NPCI UPI/ASBA rails for user-initiated SIPs

---

## 4. Application Architecture

```text
+-------------------------------------------------------------------+
|                React + Vite + Tailwind + Recharts                 |
|  Onboarding & Consent | Wallet & Coach | Discovery | Surplus/Wealth|
|  Missions & Simulated Checkout | Privacy Center | PM Analytics     |
+----------------------------------+--------------------------------+
                                   | REST JSON (Bearer / Demo Session)
+----------------------------------v--------------------------------+
|                       Node.js + Express Backend API                 |
|  Auth & Consent Middleware | Activity & Recategorization Service  |
|  Deterministic Recommendation & Mission Engine | Surplus Calculator |
|  Experiment Telemetry Service (PII-Stripped)                      |
+-------------------+-----------------------------+-----------------+
                    |                             |
+-------------------v-------------------+  +------v-----------------+
|      SQLite (`node:sqlite`) DB        |  |  Multi-Provider AI     |
|  users, consent_settings,             |  |  Gateway & Guardrails  |
|  transactions, merchants, offers,     |  |  - Gemini REST API     |
|  missions, user_mission_progress,     |  |  - Adaption Labs API   |
|  surplus_goals, feedback_events,      |  |  - OpenAI REST API     |
|  analytics_events (anonymized)        |  |  - Deterministic Engine|
+---------------------------------------+  +------------------------+
```

---

## 5. Database Schema (SQLite / PostgreSQL Compatible)

1. **`users`**: `id`, `name`, `email`, `persona_tag`, `kyc_tier` (`small_ppi` | `full_kyc`), `wallet_balance`, `monthly_budget`, `interests_json`, `cohort` (`ai_assisted` | `baseline_control`), `created_at`
2. **`consent_settings`**: `user_id` (PK/FK), `consent_insights`, `consent_recommendations`, `consent_surplus_bridge`, `consent_analytics`, `ai_provider_preference`, `updated_at`
3. **`transactions`**: `id`, `user_id` (FK), `merchant_id` (FK nullable), `merchant_name`, `category`, `amount`, `payment_channel` (`wallet` | `upi_bank`), `round_up_amount`, `offer_saved_amount`, `is_simulated`, `created_at`
4. **`merchants`**: `id`, `name`, `category`, `channel` (`offline_soundbox` | `online`), `city_zone`, `soundbox_verified`, `requires_full_kyc`, `is_sponsored`, `description`
5. **`offers`**: `id`, `merchant_id` (FK), `title`, `discount_type` (`flat` | `percent` | `cashback_points`), `discount_value`, `min_spend`, `max_discount`, `eligibility_kyc` (`all` | `full_kyc`), `tags_json`, `active`
6. **`missions`**: `id`, `title`, `description`, `target_category`, `target_count`, `reward_points`, `min_tx_amount`, `expiry_days`, `active`
7. **`user_mission_progress`**: `id`, `user_id` (FK), `mission_id` (FK), `current_count`, `completed`, `claimed`, `updated_at`
8. **`surplus_goals`**: `id`, `user_id` (FK), `goal_name`, `monthly_target`, `round_up_rule` (`nearest_10` | `nearest_50` | `off`), `accumulated_surplus`, `offer_savings_total`, `round_up_total`, `simulated_handoff_total`, `updated_at`
9. **`feedback_events`**: `id`, `user_id` (FK), `target_type` (`offer` | `merchant` | `insight`), `target_id`, `action` (`thumbs_up` | `thumbs_down` | `hide` | `clicked`), `reason`, `created_at`
10. **`analytics_events`** *(Strict PII separation — uses `anon_cohort_id` hash, never email/name)*: `id`, `anon_cohort_id`, `cohort`, `event_type` (`onboarded`, `activated`, `rec_impression`, `rec_click`, `sim_checkout`, `repeat_use`, `surplus_handoff`, `opt_out`), `metadata_json`, `created_at`

---

## 6. Core API Endpoints

- `POST /api/auth/login` & `POST /api/auth/register` & `GET /api/auth/personas`
- `GET /api/consent` & `POST /api/consent` & `POST /api/consent/reset`
- `GET /api/activity/summary` & `PATCH /api/activity/transactions/{tx_id}` (recategorize)
- `POST /api/recommendations` (runs Context Builder + Deterministic Ranker + Multi-Provider AI Explainer + Guardrails)
- `GET /api/merchants` & `POST /api/payments/simulate` (simulated wallet checkout + mission increment + surplus round-up)
- `GET /api/missions` & `POST /api/missions/{mission_id}/claim`
- `GET /api/surplus` & `POST /api/surplus/goal` & `POST /api/surplus/simulate-handoff`
- `POST /api/feedback`
- `GET /api/analytics` (anonymized baseline vs AI-assisted funnel)
- `POST /api/admin/merchants`, `POST /api/admin/offers`, `POST /api/admin/missions`, `GET /api/system/ai-status`

---

## 7. AI Workflow & Guardrails
1. **Context Builder:** Summarizes user transactions into broad category counts/totals (e.g., `Commute: 8 tx, ₹680`), KYC tier, interests, and feedback adjustments. **Never passes PII** (email, user ID, account numbers) to external LLMs.
2. **Deterministic Filter & Scorer:** Eliminates ineligible offers (`requires_full_kyc` when user is `small_ppi`), hidden items, and low-consent blocks. Ranks candidates using:
   `score = interest_match + frequency_affinity + feedback_weight + mission_synergy + freshness`
3. **Multi-Provider LLM Explainer:** Accepts ONLY the top deterministic candidates + safe context summary as structured JSON, and outputs concise, friendly explanations + 1-sentence Wallet Coach insight. Supports `gemini`, `adaption`, `openai`, `auto` (cascade), or `deterministic` (zero-key offline).
4. **Output Guardrail Validator:** Checks generated text for fabricated numbers, stock-buying tickers/advice, guaranteed return claims, or deceptive urgency ("last chance!"). If any rule triggers, it automatically swaps in a verified deterministic template.

---

## 8. Security, Privacy & Consent Controls
- **DPDP-First Architecture:** Unbundled consent toggles (`insights`, `recommendations`, `surplus_bridge`, `analytics`) with plain-language purpose notices and instant withdrawal.
- **Data Minimization:** LLM payloads contain only aggregated category metrics and catalog IDs.
- **Secrets Management:** `.env` only; keys never committed or returned to the frontend (frontend only sees boolean provider availability status).
- **Simulated Money Safety:** All balances, points, merchant checkouts, and Paytm Money surplus handoffs carry explicit `[SIMULATED DEMO]` markers.
