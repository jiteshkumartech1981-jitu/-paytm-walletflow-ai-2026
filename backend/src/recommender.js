/**
 * Privacy-safe Context Builder & Deterministic Recommendation Engine.
 * Separates eligibility/ranking logic from LLM natural-language explanation.
 */

export function buildSafeContext(db, user, consent) {
  const interests = JSON.parse(user.interests_json || '[]');
  const includeInsights = Boolean(consent?.consent_insights);

  let categoryStats = {};
  let totalWalletSpend = 0;
  let totalUpiBankSpend = 0;
  let totalTxCount = 0;
  let totalSaved = 0;

  if (includeInsights) {
    const txs = db.prepare(`
      SELECT category, amount, payment_channel, offer_saved_amount, round_up_amount
      FROM transactions
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 60
    `).all(user.id);

    totalTxCount = txs.length;
    for (const tx of txs) {
      if (!categoryStats[tx.category]) {
        categoryStats[tx.category] = { count: 0, amount: 0 };
      }
      categoryStats[tx.category].count += 1;
      categoryStats[tx.category].amount += Number(tx.amount);
      totalSaved += Number(tx.offer_saved_amount || 0);
      if (tx.payment_channel === 'wallet') {
        totalWalletSpend += Number(tx.amount);
      } else {
        totalUpiBankSpend += Number(tx.amount);
      }
    }
  }

  const activeMissions = db.prepare(`
    SELECT m.id, m.title, m.target_category, m.target_count, m.reward_points, m.min_tx_amount,
           COALESCE(p.current_count, 0) AS current_count,
           COALESCE(p.completed, 0) AS completed
    FROM missions m
    LEFT JOIN user_mission_progress p ON p.mission_id = m.id AND p.user_id = ?
    WHERE m.active = 1
  `).all(user.id);

  const surplus = db.prepare('SELECT * FROM surplus_goals WHERE user_id = ?').get(user.id);

  // Notice: Zero PII (no email, phone, account number, or raw user ID) is placed in safeContext
  return {
    kycTier: user.kyc_tier,
    cohort: user.cohort,
    walletBalance: Number(user.wallet_balance),
    monthlyBudget: Number(user.monthly_budget),
    monthlyLoadUsed: Number(user.monthly_load_used),
    smallPpiRemainingLimit: user.kyc_tier === 'small_ppi' ? Math.max(0, 10000 - Number(user.monthly_load_used)) : null,
    interests,
    insightsEnabled: includeInsights,
    totalTxCount,
    totalWalletSpend,
    totalUpiBankSpend,
    totalSaved,
    categoryStats,
    activeMissions: activeMissions.map((m) => ({
      id: m.id,
      title: m.title,
      targetCategory: m.target_category,
      remainingCount: Math.max(0, m.target_count - m.current_count),
      completed: Boolean(m.completed),
      rewardPoints: m.reward_points,
    })),
    surplusEnabled: Boolean(consent?.consent_surplus_bridge),
    surplusAccumulated: surplus ? Number(surplus.accumulated_surplus) : 0,
    surplusMonthlyTarget: surplus ? Number(surplus.monthly_target) : 0,
  };
}

export function formatOfferDiscountLabel(offer) {
  if (offer.discount_type === 'flat') {
    return `Flat ₹${offer.discount_value} off (min ₹${offer.min_spend})`;
  }
  if (offer.discount_type === 'percent') {
    return `${offer.discount_value}% off up to ₹${offer.max_discount} (min ₹${offer.min_spend})`;
  }
  return `Earn ${offer.discount_value} bonus points (min ₹${offer.min_spend})`;
}

export function computeOfferSavings(offer, spendAmount) {
  if (!offer || spendAmount < Number(offer.min_spend)) return 0;
  if (offer.discount_type === 'flat') {
    return Math.min(Number(offer.discount_value), spendAmount);
  }
  if (offer.discount_type === 'percent') {
    const raw = Math.round((spendAmount * Number(offer.discount_value)) / 100);
    return Math.min(raw, Number(offer.max_discount), spendAmount);
  }
  return 0;
}

export function rankRecommendations(db, user, consent, safeContext) {
  if (!consent?.consent_recommendations) {
    return {
      consentDisabled: true,
      recommendations: [],
      lockedKycCount: 0,
    };
  }

  const rows = db.prepare(`
    SELECT o.*, m.name AS merchant_name, m.category AS merchant_category, m.channel,
           m.city_zone, m.soundbox_verified, m.requires_full_kyc, m.is_sponsored, m.description AS merchant_description
    FROM offers o
    JOIN merchants m ON m.id = o.merchant_id
    WHERE o.active = 1 AND m.active = 1
  `).all();

  const feedbackRows = db.prepare(`
    SELECT target_type, target_id, action
    FROM feedback_events
    WHERE user_id = ?
  `).all(user.id);

  const hiddenOfferIds = new Set();
  const offerFeedbackScore = new Map();
  const categoryFeedbackScore = new Map();

  for (const fb of feedbackRows) {
    if (fb.target_type === 'offer' && fb.action === 'hide') {
      hiddenOfferIds.add(fb.target_id);
    }
    if (fb.target_type === 'offer') {
      const prev = offerFeedbackScore.get(fb.target_id) || 0;
      if (fb.action === 'thumbs_up') offerFeedbackScore.set(fb.target_id, prev + 18);
      if (fb.action === 'thumbs_down') offerFeedbackScore.set(fb.target_id, prev - 28);
    }
  }

  let lockedKycCount = 0;
  const scored = [];

  for (const row of rows) {
    if (hiddenOfferIds.has(row.id)) continue;

    // Deterministic RBI PPI eligibility filter
    const requiresFullKyc = row.eligibility_kyc === 'full_kyc' || Boolean(row.requires_full_kyc);
    if (user.kyc_tier === 'small_ppi' && requiresFullKyc) {
      lockedKycCount += 1;
      continue;
    }

    const interestMatch = safeContext.interests.includes(row.merchant_category) ? 35 : 8;
    const catStat = safeContext.categoryStats[row.merchant_category];
    const routineAffinity = catStat ? Math.min(25, catStat.count * 8) : 0;
    const soundboxBonus = row.soundbox_verified ? 10 : 0;
    const matchingMission = safeContext.activeMissions.find(
      (m) => !m.completed && m.targetCategory === row.merchant_category
    );
    const missionSynergy = matchingMission ? 22 : 0;
    const budgetFit = safeContext.walletBalance >= Number(row.min_spend) ? 10 : 0;
    const feedbackWeight = (offerFeedbackScore.get(row.id) || 0) + (categoryFeedbackScore.get(row.merchant_category) || 0);
    // Sponsored placements never override negative user feedback and are always transparently labeled
    const totalScore = interestMatch + routineAffinity + soundboxBonus + missionSynergy + budgetFit + feedbackWeight;

    const reasons = [];
    if (interestMatch >= 35) reasons.push(`Matches your selected "${row.merchant_category}" priority`);
    if (routineAffinity > 0) reasons.push(`You have ${catStat.count} recent ${row.merchant_category} spends`);
    if (matchingMission) reasons.push(`Advances active mission "${matchingMission.title}"`);
    if (row.soundbox_verified) reasons.push(`Paytm Soundbox verified in ${row.city_zone}`);
    if (feedbackWeight > 0) reasons.push('Boosted by your positive feedback');

    scored.push({
      offerId: row.id,
      merchantId: row.merchant_id,
      merchantName: row.merchant_name,
      category: row.merchant_category,
      channel: row.channel,
      cityZone: row.city_zone,
      soundboxVerified: Boolean(row.soundbox_verified),
      isSponsored: Boolean(row.is_sponsored),
      offerTitle: row.title,
      discountType: row.discount_type,
      discountValue: Number(row.discount_value),
      minSpend: Number(row.min_spend),
      maxDiscount: Number(row.max_discount),
      discountLabel: formatOfferDiscountLabel(row),
      validUntil: row.valid_until,
      eligibilityKyc: row.eligibility_kyc,
      missionTitle: matchingMission ? matchingMission.title : null,
      score: totalScore,
      scoreBreakdown: {
        interestMatch,
        routineAffinity,
        soundboxBonus,
        missionSynergy,
        budgetFit,
        feedbackWeight,
      },
      deterministicReasons: reasons.length > 0 ? reasons : ['Available for your current wallet balance and KYC tier'],
    });
  }

  scored.sort((a, b) => b.score - a.score);

  return {
    consentDisabled: false,
    recommendations: scored.slice(0, 4),
    lockedKycCount,
  };
}
