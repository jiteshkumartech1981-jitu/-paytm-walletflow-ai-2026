import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createDatabase, hashPassword, verifyPassword } from './db.js';
import { authMiddleware, sanitizeUser, signToken } from './auth.js';
import { buildSafeContext, computeOfferSavings, formatOfferDiscountLabel, rankRecommendations } from './recommender.js';
import { generateGroundedInsights, getAiProviderStatus } from './aiEngine.js';
import { getExperimentSummary, logAnalyticsEvent } from './analytics.js';

export function createApp(dbPath) {
  const db = createDatabase(dbPath);
  const app = express();

  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  const requireAuth = authMiddleware(db);

  const getConsent = (userId) => db.prepare('SELECT * FROM consent_settings WHERE user_id = ?').get(userId);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'paytm-walletflow-api', mode: 'simulated_demo' });
  });

  app.get('/api/system/ai-status', (_req, res) => {
    res.json(getAiProviderStatus());
  });

  app.get('/api/auth/personas', (_req, res) => {
    const rows = db.prepare(`
      SELECT id, name, email, persona_tag, kyc_tier, wallet_balance, monthly_budget, cohort
      FROM users WHERE is_demo_persona = 1 ORDER BY id ASC
    `).all();
    res.json({
      personas: rows.map((r) => ({
        id: r.id,
        name: r.name,
        email: r.email,
        personaTag: r.persona_tag,
        kycTier: r.kyc_tier,
        walletBalance: Number(r.wallet_balance),
        monthlyBudget: Number(r.monthly_budget),
        cohort: r.cohort,
      })),
    });
  });

  app.post('/api/auth/demo-login', (req, res) => {
    const { userId } = req.body || {};
    const user = db.prepare('SELECT * FROM users WHERE id = ? AND is_demo_persona = 1').get(Number(userId));
    if (!user) {
      return res.status(404).json({ error: 'Demo persona not found.' });
    }
    const token = signToken({ userId: user.id });
    res.json({ token, user: sanitizeUser(user), consent: getConsent(user.id) });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
    if (!user || !verifyPassword(String(password), user.password_hash)) {
      return res.status(401).json({ error: 'Invalid credentials.' });
    }
    const token = signToken({ userId: user.id });
    res.json({ token, user: sanitizeUser(user), consent: getConsent(user.id) });
  });

  app.post('/api/auth/register', (req, res) => {
    const {
      name,
      email,
      password,
      kycTier = 'small_ppi',
      monthlyBudget = 5000,
      initialLoad = 1500,
      interests = ['Commute', 'Food & Chai'],
      consentInsights = true,
      consentRecommendations = true,
      consentSurplusBridge = true,
      consentAnalytics = true,
      goalName = 'Broad Index ETF Habit Jar (Educational)',
      roundUpRule = 'nearest_10',
    } = req.body || {};

    if (!name || !email || !password || String(password).length < 6) {
      return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
    }
    if (!['small_ppi', 'full_kyc'].includes(kycTier)) {
      return res.status(400).json({ error: 'Invalid KYC tier.' });
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const maxAllowedLoad = kycTier === 'small_ppi' ? 10000 : 200000;
    const boundedLoad = Math.max(0, Math.min(Number(initialLoad) || 0, maxAllowedLoad));

    const result = db.prepare(`
      INSERT INTO users (name, email, password_hash, persona_tag, kyc_tier, wallet_balance, monthly_load_used, monthly_budget, reward_points, interests_json, cohort, is_demo_persona)
      VALUES (?, ?, ?, 'Onboarded User', ?, ?, ?, ?, 50, ?, 'ai_assisted', 0)
    `).run(
      String(name).trim().slice(0, 80),
      cleanEmail,
      hashPassword(String(password)),
      kycTier,
      boundedLoad,
      boundedLoad,
      Math.max(500, Number(monthlyBudget) || 5000),
      JSON.stringify(Array.isArray(interests) ? interests.slice(0, 8) : ['Commute'])
    );

    const userId = result.lastInsertRowid;
    db.prepare(`
      INSERT INTO consent_settings (user_id, consent_insights, consent_recommendations, consent_surplus_bridge, consent_analytics, ai_provider_preference)
      VALUES (?, ?, ?, ?, ?, 'auto')
    `).run(
      userId,
      consentInsights ? 1 : 0,
      consentRecommendations ? 1 : 0,
      consentSurplusBridge ? 1 : 0,
      consentAnalytics ? 1 : 0
    );

    db.prepare(`
      INSERT INTO surplus_goals (user_id, goal_name, monthly_target, round_up_rule)
      VALUES (?, ?, 1000, ?)
    `).run(userId, String(goalName).slice(0, 120), ['off', 'nearest_10', 'nearest_50'].includes(roundUpRule) ? roundUpRule : 'nearest_10');

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    const consent = getConsent(userId);
    logAnalyticsEvent(db, user, consent, 'onboarded', { kycTier });

    const token = signToken({ userId });
    res.status(201).json({ token, user: sanitizeUser(user), consent });
  });

  app.get('/api/me', requireAuth, (req, res) => {
    res.json({ user: sanitizeUser(req.user), consent: getConsent(req.user.id) });
  });

  app.patch('/api/me/preferences', requireAuth, (req, res) => {
    const { interests, monthlyBudget, kycTier } = req.body || {};
    const nextInterests = Array.isArray(interests)
      ? JSON.stringify(interests.slice(0, 8))
      : req.user.interests_json;
    const nextBudget = monthlyBudget !== undefined ? Math.max(500, Number(monthlyBudget) || req.user.monthly_budget) : req.user.monthly_budget;
    const nextKyc = ['small_ppi', 'full_kyc'].includes(kycTier) ? kycTier : req.user.kyc_tier;

    db.prepare(`
      UPDATE users SET interests_json = ?, monthly_budget = ?, kyc_tier = ? WHERE id = ?
    `).run(nextInterests, nextBudget, nextKyc, req.user.id);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ user: sanitizeUser(updated) });
  });

  app.post('/api/wallet/load-simulate', requireAuth, (req, res) => {
    const amount = Number(req.body?.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0 || amount > 50000) {
      return res.status(400).json({ error: 'Simulated load amount must be between ₹1 and ₹50,000.' });
    }
    if (req.user.kyc_tier === 'small_ppi') {
      const nextBalance = Number(req.user.wallet_balance) + amount;
      const nextMonthlyLoad = Number(req.user.monthly_load_used) + amount;
      if (nextBalance > 10000 || nextMonthlyLoad > 10000) {
        return res.status(400).json({
          error: 'RBI Small PPI limit: outstanding balance and monthly loading cannot exceed ₹10,000. Upgrade to Full-KYC (simulated) to unlock ₹2,00,000 capacity.',
        });
      }
    }

    db.prepare(`
      UPDATE users
      SET wallet_balance = wallet_balance + ?, monthly_load_used = monthly_load_used + ?
      WHERE id = ?
    `).run(amount, amount, req.user.id);

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({
      message: `Simulated ₹${amount} added to Paytm Wallet.`,
      user: sanitizeUser(updated),
    });
  });

  app.get('/api/consent', requireAuth, (req, res) => {
    res.json({ consent: getConsent(req.user.id) });
  });

  app.post('/api/consent', requireAuth, (req, res) => {
    const current = getConsent(req.user.id);
    const {
      consent_insights = current.consent_insights,
      consent_recommendations = current.consent_recommendations,
      consent_surplus_bridge = current.consent_surplus_bridge,
      consent_analytics = current.consent_analytics,
      ai_provider_preference = current.ai_provider_preference,
    } = req.body || {};

    const validProvider = ['auto', 'gemini', 'adaption', 'openai', 'deterministic'].includes(ai_provider_preference)
      ? ai_provider_preference
      : 'auto';

    db.prepare(`
      UPDATE consent_settings
      SET consent_insights = ?, consent_recommendations = ?, consent_surplus_bridge = ?, consent_analytics = ?, ai_provider_preference = ?, updated_at = datetime('now')
      WHERE user_id = ?
    `).run(
      consent_insights ? 1 : 0,
      consent_recommendations ? 1 : 0,
      consent_surplus_bridge ? 1 : 0,
      consent_analytics ? 1 : 0,
      validProvider,
      req.user.id
    );

    if (current.consent_recommendations && !consent_recommendations) {
      db.prepare(`
        INSERT INTO analytics_events (anon_cohort_id, cohort, event_type, metadata_json)
        VALUES (?, ?, 'opt_out', '{"surface":"recommendations"}')
      `).run(`opt-${req.user.id}`, req.user.cohort);
    }

    res.json({ consent: getConsent(req.user.id) });
  });

  app.post('/api/consent/reset', requireAuth, (req, res) => {
    db.prepare('DELETE FROM feedback_events WHERE user_id = ?').run(req.user.id);
    res.json({ message: 'Personalization feedback history cleared.' });
  });

  app.get('/api/activity/summary', requireAuth, (req, res) => {
    const consent = getConsent(req.user.id);
    if (!consent?.consent_insights) {
      return res.json({
        consentDisabled: true,
        notice: 'Wallet activity insights are paused because "Spending Insights" consent is off. You can re-enable it anytime in Privacy & Consent.',
        totals: { walletSpend: 0, upiBankSpend: 0, totalSaved: 0, txCount: 0, budgetUtilizationPct: 0 },
        byCategory: [],
        dailyTrend: [],
        transactions: [],
      });
    }

    const txs = db.prepare(`
      SELECT id, merchant_id, merchant_name, category, amount, payment_channel, round_up_amount, offer_saved_amount, is_simulated, created_at
      FROM transactions
      WHERE user_id = ?
      ORDER BY created_at DESC, id DESC
    `).all(req.user.id);

    let walletSpend = 0;
    let upiBankSpend = 0;
    let totalSaved = 0;
    const catMap = new Map();
    const dayMap = new Map();

    for (const tx of txs) {
      const amt = Number(tx.amount);
      totalSaved += Number(tx.offer_saved_amount || 0);
      if (tx.payment_channel === 'wallet') walletSpend += amt;
      else upiBankSpend += amt;

      const prevCat = catMap.get(tx.category) || { category: tx.category, amount: 0, count: 0 };
      prevCat.amount += amt;
      prevCat.count += 1;
      catMap.set(tx.category, prevCat);

      const dayKey = String(tx.created_at).slice(0, 10);
      const prevDay = dayMap.get(dayKey) || { date: dayKey, wallet: 0, bankUpi: 0 };
      if (tx.payment_channel === 'wallet') prevDay.wallet += amt;
      else prevDay.bankUpi += amt;
      dayMap.set(dayKey, prevDay);
    }

    const totalSpend = walletSpend + upiBankSpend;
    const budgetUtilizationPct = req.user.monthly_budget > 0
      ? Number(((totalSpend / Number(req.user.monthly_budget)) * 100).toFixed(1))
      : 0;

    res.json({
      consentDisabled: false,
      disclaimer: 'Synthetic activity summary for personal spend clarity only — not financial, tax, credit, or investment advice.',
      totals: {
        walletSpend,
        upiBankSpend,
        totalSpend,
        totalSaved,
        txCount: txs.length,
        budgetUtilizationPct,
      },
      byCategory: Array.from(catMap.values()).sort((a, b) => b.amount - a.amount),
      dailyTrend: Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
      transactions: txs,
    });
  });

  app.patch('/api/activity/transactions/:id', requireAuth, (req, res) => {
    const txId = Number(req.params.id);
    const { category } = req.body || {};
    const allowedCategories = ['Commute', 'Food & Chai', 'Groceries', 'Quick Commerce', 'Health & Pharmacy', 'Bills', 'Entertainment', 'Shopping'];
    if (!allowedCategories.includes(category)) {
      return res.status(400).json({ error: 'Invalid category selection.' });
    }
    const tx = db.prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?').get(txId, req.user.id);
    if (!tx) {
      return res.status(404).json({ error: 'Transaction not found.' });
    }
    db.prepare('UPDATE transactions SET category = ? WHERE id = ?').run(category, txId);
    res.json({ message: 'Transaction recategorized.', id: txId, category });
  });

  app.post('/api/recommendations', requireAuth, async (req, res) => {
    const consent = getConsent(req.user.id);
    const requestedProvider = req.body?.provider || consent?.ai_provider_preference || 'auto';
    const safeContext = buildSafeContext(db, req.user, consent);
    const ranked = rankRecommendations(db, req.user, consent, safeContext);

    if (ranked.consentDisabled) {
      return res.json({
        consentDisabled: true,
        coachHeadline: 'Personalised recommendations are paused per your consent settings.',
        coachTip: 'Enable "Personalised Discovery" in Privacy & Consent to view tailored wallet offers.',
        recommendations: [],
        lockedKycCount: 0,
        aiMeta: { providerUsed: 'none', guardrailFallback: false },
      });
    }

    const aiOutput = await generateGroundedInsights(safeContext, ranked.recommendations, requestedProvider);
    const enriched = ranked.recommendations.map((rec) => ({
      ...rec,
      aiExplanation: aiOutput.explanations[rec.offerId] || rec.deterministicReasons[0],
    }));

    if (enriched.length > 0) {
      logAnalyticsEvent(db, req.user, consent, 'rec_impression', {
        count: enriched.length,
        provider: aiOutput.providerUsed,
      });
    }

    res.json({
      consentDisabled: false,
      coachHeadline: aiOutput.coachHeadline,
      coachTip: aiOutput.coachTip,
      recommendations: enriched,
      lockedKycCount: ranked.lockedKycCount,
      safeContextPreview: {
        kycTier: safeContext.kycTier,
        interests: safeContext.interests,
        insightsEnabled: safeContext.insightsEnabled,
        piiStripped: true,
      },
      aiMeta: {
        providerUsed: aiOutput.providerUsed,
        guardrailFallback: aiOutput.guardrailFallback,
        fallbackReason: aiOutput.fallbackReason,
      },
    });
  });

  app.get('/api/merchants', requireAuth, (req, res) => {
    const categoryFilter = req.query.category ? String(req.query.category) : null;
    const channelFilter = req.query.channel ? String(req.query.channel) : null;

    const rows = db.prepare(`
      SELECT m.*, o.id AS offer_id, o.title AS offer_title, o.discount_type, o.discount_value,
             o.min_spend, o.max_discount, o.eligibility_kyc, o.valid_until
      FROM merchants m
      LEFT JOIN offers o ON o.merchant_id = m.id AND o.active = 1
      WHERE m.active = 1
      ORDER BY m.soundbox_verified DESC, m.id ASC
    `).all();

    const filtered = rows.filter((r) => {
      if (categoryFilter && categoryFilter !== 'All' && r.category !== categoryFilter) return false;
      if (channelFilter && channelFilter !== 'all' && r.channel !== channelFilter) return false;
      return true;
    });

    res.json({
      merchants: filtered.map((r) => ({
        id: r.id,
        name: r.name,
        category: r.category,
        channel: r.channel,
        cityZone: r.city_zone,
        soundboxVerified: Boolean(r.soundbox_verified),
        requiresFullKyc: Boolean(r.requires_full_kyc) || r.eligibility_kyc === 'full_kyc',
        eligibleForUser: req.user.kyc_tier === 'full_kyc' || (!r.requires_full_kyc && r.eligibility_kyc !== 'full_kyc'),
        isSponsored: Boolean(r.is_sponsored),
        description: r.description,
        offer: r.offer_id
          ? {
              id: r.offer_id,
              title: r.offer_title,
              discountLabel: formatOfferDiscountLabel(r),
              minSpend: Number(r.min_spend),
              discountType: r.discount_type,
              discountValue: Number(r.discount_value),
              maxDiscount: Number(r.max_discount),
              validUntil: r.valid_until,
            }
          : null,
      })),
    });
  });

  app.post('/api/payments/simulate', requireAuth, (req, res) => {
    const { merchantId, offerId, amount, applyRoundUp = true } = req.body || {};
    const spendAmount = Number(amount);

    if (!Number.isFinite(spendAmount) || spendAmount <= 0 || spendAmount > 50000) {
      return res.status(400).json({ error: 'Payment amount must be between ₹1 and ₹50,000.' });
    }

    const merchant = db.prepare('SELECT * FROM merchants WHERE id = ? AND active = 1').get(Number(merchantId));
    if (!merchant) {
      return res.status(404).json({ error: 'Selected demo merchant not found.' });
    }

    let offer = null;
    if (offerId) {
      offer = db.prepare('SELECT * FROM offers WHERE id = ? AND merchant_id = ? AND active = 1').get(Number(offerId), merchant.id);
    }

    if ((merchant.requires_full_kyc || offer?.eligibility_kyc === 'full_kyc') && req.user.kyc_tier !== 'full_kyc') {
      return res.status(403).json({
        error: 'This merchant/offer requires Full-KYC PPI interoperability under RBI rules. Switch or upgrade your simulated KYC tier to continue.',
      });
    }

    const savedAmount = computeOfferSavings(offer, spendAmount);
    const netPayable = Math.max(1, spendAmount - savedAmount);

    const surplus = db.prepare('SELECT * FROM surplus_goals WHERE user_id = ?').get(req.user.id);
    let roundUp = 0;
    if (applyRoundUp && surplus && surplus.round_up_rule !== 'off') {
      const step = surplus.round_up_rule === 'nearest_50' ? 50 : 10;
      const mod = netPayable % step;
      roundUp = mod === 0 ? 0 : step - mod;
    }

    const totalDeduction = netPayable + roundUp;
    if (Number(req.user.wallet_balance) < totalDeduction) {
      return res.status(400).json({
        error: `Insufficient simulated wallet balance (need ₹${totalDeduction}, available ₹${req.user.wallet_balance}). Use Simulated Top-Up first.`,
      });
    }

    const priorWalletTxCount = db.prepare(`
      SELECT COUNT(*) AS count FROM transactions WHERE user_id = ? AND payment_channel = 'wallet'
    `).get(req.user.id).count;

    const bonusPoints = offer?.discount_type === 'cashback_points' && spendAmount >= Number(offer.min_spend)
      ? Number(offer.discount_value)
      : 10;

    db.prepare(`
      UPDATE users SET wallet_balance = wallet_balance - ?, reward_points = reward_points + ? WHERE id = ?
    `).run(totalDeduction, bonusPoints, req.user.id);

    const txInsert = db.prepare(`
      INSERT INTO transactions (user_id, merchant_id, merchant_name, category, amount, payment_channel, round_up_amount, offer_saved_amount, is_simulated)
      VALUES (?, ?, ?, ?, ?, 'wallet', ?, ?, 1)
    `).run(req.user.id, merchant.id, merchant.name, merchant.category, netPayable, roundUp, savedAmount);

    // Update Surplus Jar (Offer savings + Round-up)
    const surplusAdded = savedAmount + roundUp;
    if (surplus && surplusAdded > 0) {
      db.prepare(`
        UPDATE surplus_goals
        SET accumulated_surplus = accumulated_surplus + ?,
            offer_savings_total = offer_savings_total + ?,
            round_up_total = round_up_total + ?,
            updated_at = datetime('now')
        WHERE user_id = ?
      `).run(surplusAdded, savedAmount, roundUp, req.user.id);
    }

    // Update matching active missions
    const matchingMissions = db.prepare(`
      SELECT * FROM missions WHERE active = 1 AND target_category = ? AND min_tx_amount <= ?
    `).all(merchant.category, netPayable);

    const updatedMissions = [];
    for (const mission of matchingMissions) {
      const existingProg = db.prepare(`
        SELECT * FROM user_mission_progress WHERE user_id = ? AND mission_id = ?
      `).get(req.user.id, mission.id);

      const nextCount = Math.min(mission.target_count, (existingProg?.current_count || 0) + 1);
      const completed = nextCount >= mission.target_count ? 1 : 0;

      if (existingProg) {
        db.prepare(`
          UPDATE user_mission_progress SET current_count = ?, completed = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(nextCount, completed, existingProg.id);
      } else {
        db.prepare(`
          INSERT INTO user_mission_progress (user_id, mission_id, current_count, completed, claimed)
          VALUES (?, ?, ?, ?, 0)
        `).run(req.user.id, mission.id, nextCount, completed);
      }
      updatedMissions.push({ id: mission.id, title: mission.title, currentCount: nextCount, targetCount: mission.target_count, completed: Boolean(completed) });
    }

    const consent = getConsent(req.user.id);
    logAnalyticsEvent(db, req.user, consent, 'sim_checkout', { category: merchant.category, amount: netPayable });
    if (priorWalletTxCount === 0) {
      logAnalyticsEvent(db, req.user, consent, 'activated', { firstMerchant: merchant.name });
    } else {
      logAnalyticsEvent(db, req.user, consent, 'repeat_use', { category: merchant.category });
    }

    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({
      simulatedReceipt: {
        txId: txInsert.lastInsertRowid,
        merchantName: merchant.name,
        category: merchant.category,
        originalAmount: spendAmount,
        offerSaved: savedAmount,
        netPaid: netPayable,
        roundUpToSurplus: roundUp,
        bonusPointsEarned: bonusPoints,
        isSimulated: true,
      },
      updatedMissions,
      user: sanitizeUser(updatedUser),
    });
  });

  app.get('/api/missions', requireAuth, (req, res) => {
    const rows = db.prepare(`
      SELECT m.*, COALESCE(p.current_count, 0) AS current_count,
             COALESCE(p.completed, 0) AS completed, COALESCE(p.claimed, 0) AS claimed
      FROM missions m
      LEFT JOIN user_mission_progress p ON p.mission_id = m.id AND p.user_id = ?
      WHERE m.active = 1
      ORDER BY completed DESC, m.id ASC
    `).all(req.user.id);

    res.json({
      missions: rows.map((m) => ({
        id: m.id,
        title: m.title,
        description: m.description,
        targetCategory: m.target_category,
        targetCount: m.target_count,
        currentCount: m.current_count,
        rewardPoints: m.reward_points,
        minTxAmount: Number(m.min_tx_amount),
        expiryDays: m.expiry_days,
        completed: Boolean(m.completed),
        claimed: Boolean(m.claimed),
      })),
    });
  });

  app.post('/api/missions/:id/claim', requireAuth, (req, res) => {
    const missionId = Number(req.params.id);
    const row = db.prepare(`
      SELECT p.*, m.reward_points, m.title
      FROM user_mission_progress p
      JOIN missions m ON m.id = p.mission_id
      WHERE p.user_id = ? AND p.mission_id = ?
    `).get(req.user.id, missionId);

    if (!row || !row.completed) {
      return res.status(400).json({ error: 'Complete the mission milestones before claiming simulated rewards.' });
    }
    if (row.claimed) {
      return res.status(400).json({ error: 'Mission reward already claimed.' });
    }

    db.prepare('UPDATE user_mission_progress SET claimed = 1, updated_at = datetime(\'now\') WHERE id = ?').run(row.id);
    db.prepare('UPDATE users SET reward_points = reward_points + ? WHERE id = ?').run(row.reward_points, req.user.id);
    const updatedUser = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({
      message: `Claimed ${row.reward_points} simulated WalletFlow points for "${row.title}".`,
      user: sanitizeUser(updatedUser),
    });
  });

  app.get('/api/surplus', requireAuth, (req, res) => {
    const consent = getConsent(req.user.id);
    const goal = db.prepare('SELECT * FROM surplus_goals WHERE user_id = ?').get(req.user.id);
    if (!consent?.consent_surplus_bridge) {
      return res.json({
        consentDisabled: true,
        goal: null,
        projection: [],
        complianceNotice: 'Surplus-to-Wealth Bridge is paused per your privacy settings.',
      });
    }

    const monthlyContribution = Math.max(100, Number(goal?.monthly_target || 1000));
    // Purely educational compound-habit illustration (explicitly not a market forecast or SEBI advisory)
    const projection = [1, 3, 6, 12].map((months) => ({
      horizon: `${months}M`,
      disciplinedSavingsOnly: Math.round(monthlyContribution * months),
      illustrativeIndexHabit8Pct: Math.round(monthlyContribution * ((Math.pow(1 + 0.08 / 12, months) - 1) / (0.08 / 12))),
    }));

    res.json({
      consentDisabled: false,
      goal: goal
        ? {
            goalName: goal.goal_name,
            monthlyTarget: Number(goal.monthly_target),
            roundUpRule: goal.round_up_rule,
            accumulatedSurplus: Number(goal.accumulated_surplus),
            offerSavingsTotal: Number(goal.offer_savings_total),
            roundUpTotal: Number(goal.round_up_total),
            simulatedHandoffTotal: Number(goal.simulated_handoff_total),
          }
        : null,
      projection,
      complianceNotice:
        'Educational tracker only — NOT investment or stock advice. Under RBI PPI rules, wallet balances cannot directly purchase equities; any real Paytm Money SIP/ETF investment must be initiated by you via your linked bank account/UPI mandate.',
    });
  });

  app.post('/api/surplus/goal', requireAuth, (req, res) => {
    const { goalName, monthlyTarget, roundUpRule } = req.body || {};
    const validRule = ['off', 'nearest_10', 'nearest_50'].includes(roundUpRule) ? roundUpRule : 'nearest_10';
    const target = Math.max(200, Math.min(50000, Number(monthlyTarget) || 1000));
    const safeName = String(goalName || 'Broad Index ETF Habit Jar (Educational)').slice(0, 120);

    db.prepare(`
      UPDATE surplus_goals
      SET goal_name = ?, monthly_target = ?, round_up_rule = ?, updated_at = datetime('now')
      WHERE user_id = ?
    `).run(safeName, target, validRule, req.user.id);

    res.json({ message: 'Surplus Wealth Jar updated.', goalName: safeName, monthlyTarget: target, roundUpRule: validRule });
  });

  app.post('/api/surplus/simulate-handoff', requireAuth, (req, res) => {
    const consent = getConsent(req.user.id);
    if (!consent?.consent_surplus_bridge) {
      return res.status(403).json({ error: 'Enable "Surplus-to-Wealth Bridge" consent first.' });
    }
    const goal = db.prepare('SELECT * FROM surplus_goals WHERE user_id = ?').get(req.user.id);
    const amount = Number(req.body?.amount || goal?.accumulated_surplus || 0);
    if (!Number.isFinite(amount) || amount <= 0 || amount > Number(goal?.accumulated_surplus || 0)) {
      return res.status(400).json({ error: 'Transfer amount exceeds accumulated simulated surplus.' });
    }

    db.prepare(`
      UPDATE surplus_goals
      SET accumulated_surplus = accumulated_surplus - ?,
          simulated_handoff_total = simulated_handoff_total + ?,
          updated_at = datetime('now')
      WHERE user_id = ?
    `).run(amount, amount, req.user.id);

    logAnalyticsEvent(db, req.user, consent, 'surplus_handoff', { amount });

    res.json({
      message: `Simulated Bank/UPI handoff of ₹${amount} logged for "${goal.goal_name}". No real money or securities order was placed.`,
      transferredAmount: amount,
      railNote: 'Routed via simulated Bank/UPI mandate (PPI balances never fund equities directly).',
    });
  });

  app.post('/api/feedback', requireAuth, (req, res) => {
    const { targetType = 'offer', targetId, action, reason = '' } = req.body || {};
    if (!['offer', 'merchant', 'insight', 'mission'].includes(targetType)) {
      return res.status(400).json({ error: 'Invalid feedback targetType.' });
    }
    if (!['thumbs_up', 'thumbs_down', 'hide', 'clicked'].includes(action)) {
      return res.status(400).json({ error: 'Invalid feedback action.' });
    }
    const numericId = Number(targetId);
    if (!Number.isFinite(numericId) || numericId <= 0) {
      return res.status(400).json({ error: 'Valid targetId is required.' });
    }

    db.prepare(`
      INSERT INTO feedback_events (user_id, target_type, target_id, action, reason)
      VALUES (?, ?, ?, ?, ?)
    `).run(req.user.id, targetType, numericId, action, String(reason).slice(0, 200));

    if (action === 'clicked') {
      logAnalyticsEvent(db, req.user, getConsent(req.user.id), 'rec_click', { targetType, targetId: numericId });
    }

    res.json({ message: 'Feedback recorded and applied to ranking.', action });
  });

  app.get('/api/analytics', requireAuth, (_req, res) => {
    res.json(getExperimentSummary(db));
  });

  app.post('/api/admin/merchants', requireAuth, (req, res) => {
    const {
      name,
      category,
      channel = 'offline_soundbox',
      cityZone = 'Gurugram Demo Zone',
      soundboxVerified = true,
      requiresFullKyc = false,
      isSponsored = false,
      description,
      offerTitle,
      discountType = 'flat',
      discountValue = 25,
      minSpend = 150,
    } = req.body || {};

    if (!name || !category || !description || !offerTitle) {
      return res.status(400).json({ error: 'Merchant name, category, description, and initial offer title are required.' });
    }

    const mRes = db.prepare(`
      INSERT INTO merchants (name, category, channel, city_zone, soundbox_verified, requires_full_kyc, is_sponsored, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      String(name).slice(0, 80),
      String(category).slice(0, 40),
      channel === 'online' ? 'online' : 'offline_soundbox',
      String(cityZone).slice(0, 60),
      soundboxVerified ? 1 : 0,
      requiresFullKyc ? 1 : 0,
      isSponsored ? 1 : 0,
      String(description).slice(0, 220)
    );

    const oRes = db.prepare(`
      INSERT INTO offers (merchant_id, title, discount_type, discount_value, min_spend, max_discount, eligibility_kyc, tags_json, valid_until)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, '2026-12-31')
    `).run(
      mRes.lastInsertRowid,
      String(offerTitle).slice(0, 120),
      ['flat', 'percent', 'cashback_points'].includes(discountType) ? discountType : 'flat',
      Math.max(1, Number(discountValue) || 25),
      Math.max(0, Number(minSpend) || 100),
      Math.max(10, Number(discountValue) || 50),
      requiresFullKyc ? 'full_kyc' : 'all',
      JSON.stringify([category])
    );

    res.status(201).json({ merchantId: mRes.lastInsertRowid, offerId: oRes.lastInsertRowid });
  });

  app.post('/api/admin/missions', requireAuth, (req, res) => {
    const { title, description, targetCategory, targetCount = 3, rewardPoints = 100, minTxAmount = 50 } = req.body || {};
    if (!title || !description || !targetCategory) {
      return res.status(400).json({ error: 'Mission title, description, and targetCategory are required.' });
    }
    const result = db.prepare(`
      INSERT INTO missions (title, description, target_category, target_count, reward_points, min_tx_amount, expiry_days)
      VALUES (?, ?, ?, ?, ?, ?, 14)
    `).run(
      String(title).slice(0, 100),
      String(description).slice(0, 220),
      String(targetCategory).slice(0, 40),
      Math.max(1, Math.min(20, Number(targetCount) || 3)),
      Math.max(10, Math.min(1000, Number(rewardPoints) || 100)),
      Math.max(10, Number(minTxAmount) || 50)
    );
    res.status(201).json({ missionId: result.lastInsertRowid });
  });

  // Serve built React frontend in single-service production deployments (e.g. Render / Railway)
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const frontendDistPath = path.resolve(__dirname, '..', '..', 'frontend', 'dist');
  if (fs.existsSync(frontendDistPath)) {
    app.use(express.static(frontendDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.sendFile(path.join(frontendDistPath, 'index.html'));
    });
  }

  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'Unexpected internal error.' });
  });

  return { app, db };
}

const isMain = process.argv[1] && process.argv[1].endsWith('server.js');
if (isMain) {
  const port = Number(process.env.PORT || 4000);
  const { app } = createApp();
  app.listen(port, () => {
    console.log(`Paytm WalletFlow API running on http://localhost:${port}`);
  });
}
