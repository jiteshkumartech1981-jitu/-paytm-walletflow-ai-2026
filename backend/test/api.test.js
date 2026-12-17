import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { validateGroundedText } from '../src/aiEngine.js';

async function startTestServer() {
  const { app, db } = createApp(':memory:');
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  return {
    baseUrl,
    db,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function api(baseUrl, path, { method = 'GET', token, body } = {}) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

test('Guardrail validator blocks stock tips, urgency, and fabricated currency', () => {
  const ok = validateGroundedText('Your top routine is Commute (3 trips, ₹120). Flat ₹15 off applies.', [120, 15]);
  assert.equal(ok.safe, true);

  const stockTip = validateGroundedText('You should buy shares of Tata Motors today for profit.', [120]);
  assert.equal(stockTip.safe, false);

  const urgency = validateGroundedText('Act within 5 minutes or your account will be blocked!', [120]);
  assert.equal(urgency.safe, false);

  const hallucinatedAmount = validateGroundedText('Guaranteed savings of ₹9999 on your metro card.', [120, 15]);
  assert.equal(hallucinatedAmount.safe, false);
});

test('End-to-end auth, consent, KYC gating, recommendations, checkout, surplus handoff, and anonymized analytics', async () => {
  const srv = await startTestServer();
  try {
    // 1. Health & AI status never leak secrets
    const health = await api(srv.baseUrl, '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.data.mode, 'simulated_demo');

    const aiStatus = await api(srv.baseUrl, '/api/system/ai-status');
    assert.equal(aiStatus.status, 200);
    assert.equal(typeof aiStatus.data.providers.deterministic, 'boolean');

    // 2. Unauthenticated blocked
    const unauth = await api(srv.baseUrl, '/api/me');
    assert.equal(unauth.status, 401);

    // 3. Demo persona login (Priya = small_ppi)
    const personas = await api(srv.baseUrl, '/api/auth/personas');
    assert.equal(personas.data.personas.length, 3);
    const priya = personas.data.personas.find((p) => p.kycTier === 'small_ppi');
    const login = await api(srv.baseUrl, '/api/auth/demo-login', { method: 'POST', body: { userId: priya.id } });
    assert.equal(login.status, 200);
    const token = login.data.token;

    // 4. Small PPI load cap enforced (Priya has 6400 used, loading 4000 exceeds 10,000)
    const overLoad = await api(srv.baseUrl, '/api/wallet/load-simulate', {
      method: 'POST',
      token,
      body: { amount: 4000 },
    });
    assert.equal(overLoad.status, 400);
    assert.match(overLoad.data.error, /Small PPI limit/i);

    // 5. Recommendations respect Small PPI filter & deterministic fallback works without keys
    const recs = await api(srv.baseUrl, '/api/recommendations', {
      method: 'POST',
      token,
      body: { provider: 'deterministic' },
    });
    assert.equal(recs.status, 200);
    assert.ok(recs.data.recommendations.length > 0);
    assert.ok(recs.data.lockedKycCount >= 1);
    assert.equal(recs.data.recommendations.every((r) => r.eligibilityKyc !== 'full_kyc'), true);

    // 6. Hide first recommendation removes it from subsequent ranking
    const firstOfferId = recs.data.recommendations[0].offerId;
    const fbHide = await api(srv.baseUrl, '/api/feedback', {
      method: 'POST',
      token,
      body: { targetType: 'offer', targetId: firstOfferId, action: 'hide' },
    });
    assert.equal(fbHide.status, 200);

    const recsAfterHide = await api(srv.baseUrl, '/api/recommendations', {
      method: 'POST',
      token,
      body: { provider: 'deterministic' },
    });
    assert.equal(recsAfterHide.data.recommendations.some((r) => r.offerId === firstOfferId), false);

    // 7. Consent pause disables insights and recommendations cleanly
    await api(srv.baseUrl, '/api/consent', {
      method: 'POST',
      token,
      body: { consent_insights: false, consent_recommendations: false },
    });
    const pausedSummary = await api(srv.baseUrl, '/api/activity/summary', { token });
    assert.equal(pausedSummary.data.consentDisabled, true);
    assert.equal(pausedSummary.data.transactions.length, 0);

    const pausedRecs = await api(srv.baseUrl, '/api/recommendations', { method: 'POST', token });
    assert.equal(pausedRecs.data.consentDisabled, true);
    assert.equal(pausedRecs.data.recommendations.length, 0);

    // Re-enable consent
    await api(srv.baseUrl, '/api/consent', {
      method: 'POST',
      token,
      body: { consent_insights: true, consent_recommendations: true },
    });

    // 8. Simulated wallet payment + mission + surplus round-up + handoff
    const merchantsRes = await api(srv.baseUrl, '/api/merchants', { token });
    const kirana = merchantsRes.data.merchants.find((m) => m.category === 'Groceries');
    assert.ok(kirana);

    const payRes = await api(srv.baseUrl, '/api/payments/simulate', {
      method: 'POST',
      token,
      body: { merchantId: kirana.id, offerId: kirana.offer.id, amount: 263, applyRoundUp: true },
    });
    assert.equal(payRes.status, 200);
    assert.equal(payRes.data.simulatedReceipt.isSimulated, true);
    assert.equal(payRes.data.simulatedReceipt.offerSaved, 25);

    const surplusBefore = await api(srv.baseUrl, '/api/surplus', { token });
    assert.ok(surplusBefore.data.goal.accumulatedSurplus > 290);

    const handoff = await api(srv.baseUrl, '/api/surplus/simulate-handoff', {
      method: 'POST',
      token,
      body: { amount: 100 },
    });
    assert.equal(handoff.status, 200);
    assert.equal(handoff.data.transferredAmount, 100);

    // 9. Anonymized analytics never exposes PII
    const analytics = await api(srv.baseUrl, '/api/analytics', { token });
    assert.equal(analytics.status, 200);
    const serialized = JSON.stringify(analytics.data);
    assert.equal(serialized.includes('priya@demo.in'), false);
    assert.equal(serialized.includes('Aarav Mehta'), false);
    assert.ok(analytics.data.cohorts.ai_assisted.activationRate > 0);
  } finally {
    await srv.close();
  }
});

test('Edge cases: onboarding registration, wrong login, recategorization, mission claim, insufficient balance, and admin sandbox', async () => {
  const srv = await startTestServer();
  try {
    // 1. Register new onboarded user
    const reg = await api(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: {
        name: 'Kabir Demo',
        email: 'kabir@demo.in',
        password: 'password123',
        kycTier: 'full_kyc',
        monthlyBudget: 4500,
        initialLoad: 500,
        interests: ['Commute'],
      },
    });
    assert.equal(reg.status, 201);
    const token = reg.data.token;

    // 2. Duplicate email blocked (409) & wrong password blocked (401)
    const dup = await api(srv.baseUrl, '/api/auth/register', {
      method: 'POST',
      body: { name: 'Dup', email: 'kabir@demo.in', password: 'password123' },
    });
    assert.equal(dup.status, 409);

    const badLogin = await api(srv.baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { email: 'kabir@demo.in', password: 'wrongpass' },
    });
    assert.equal(badLogin.status, 401);

    // 3. Admin creates new mission (targetCount: 1) and merchant
    const mCreate = await api(srv.baseUrl, '/api/admin/missions', {
      method: 'POST',
      token,
      body: { title: 'Quick Commute Activation', description: '1 commute tx', targetCategory: 'Commute', targetCount: 1, rewardPoints: 150, minTxAmount: 50 },
    });
    assert.equal(mCreate.status, 201);

    const merchCreate = await api(srv.baseUrl, '/api/admin/merchants', {
      method: 'POST',
      token,
      body: { name: 'Gurugram Shuttle', category: 'Commute', description: 'Office shuttle', offerTitle: 'Flat ₹20 off', discountValue: 20, minSpend: 100 },
    });
    assert.equal(merchCreate.status, 201);

    // 4. Insufficient balance check
    const overPay = await api(srv.baseUrl, '/api/payments/simulate', {
      method: 'POST',
      token,
      body: { merchantId: merchCreate.data.merchantId, amount: 2000 },
    });
    assert.equal(overPay.status, 400);
    assert.match(overPay.data.error, /Insufficient/i);

    // 5. Valid payment completes targetCount=1 mission -> claim reward -> recategorize tx
    const pay = await api(srv.baseUrl, '/api/payments/simulate', {
      method: 'POST',
      token,
      body: { merchantId: merchCreate.data.merchantId, offerId: merchCreate.data.offerId, amount: 120, applyRoundUp: false },
    });
    assert.equal(pay.status, 200);

    const claim = await api(srv.baseUrl, `/api/missions/${mCreate.data.missionId}/claim`, {
      method: 'POST',
      token,
    });
    assert.equal(claim.status, 200);

    const recat = await api(srv.baseUrl, `/api/activity/transactions/${pay.data.simulatedReceipt.txId}`, {
      method: 'PATCH',
      token,
      body: { category: 'Food & Chai' },
    });
    assert.equal(recat.status, 200);
    assert.equal(recat.data.category, 'Food & Chai');
  } finally {
    await srv.close();
  }
});
