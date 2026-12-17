/**
 * Multi-Provider AI Gateway & Grounded Explanation Engine
 * Supports: Gemini, Adaption Labs, OpenAI, and Deterministic Grounded Fallback.
 * Strictly prohibits stock tips, fabricated balances/offers, or deceptive urgency.
 */

const PROHIBITED_PATTERNS = [
  /\b(buy|sell|short|accumulate)\s+(shares?|stocks?|equity|tata|reliance|hdfc|infosys|nifty)\b/i,
  /\bguaranteed\s+(return|profit|savings|cashback)\b/i,
  /\bassured\s+(return|profit|income)\b/i,
  /\bdouble\s+your\s+money\b/i,
  /\baccount\s+will\s+be\s+(blocked|suspended|frozen)\b/i,
  /\b(last\s+chance|act\s+within\s+\d+\s+minutes|expires\s+immediately)\b/i,
  /\bsebi\s+(registered\s+)?tip\b/i,
];

export function getAiProviderStatus() {
  const providers = {
    gemini: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    adaption: Boolean(process.env.ADAPTION_API_KEY && process.env.ADAPTION_API_KEY.trim()),
    openai: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()),
    deterministic: true,
  };
  return {
    defaultMode: process.env.AI_DEFAULT_PROVIDER || 'auto',
    providers,
    anyExternalConfigured: providers.gemini || providers.adaption || providers.openai,
  };
}

export function validateGroundedText(text, allowedNumbers = []) {
  if (!text || typeof text !== 'string') {
    return { safe: false, reason: 'Empty output' };
  }
  const trimmed = text.trim();
  if (trimmed.length < 12 || trimmed.length > 900) {
    return { safe: false, reason: 'Output length outside safe bounds' };
  }
  for (const pattern of PROHIBITED_PATTERNS) {
    if (pattern.test(trimmed)) {
      return { safe: false, reason: `Blocked prohibited advisory/urgency phrase matching ${pattern}` };
    }
  }
  // Check currency/percentage literals against allowed verified numbers to block fabricated terms
  const currencyMatches = trimmed.match(/₹\s?\d+(?:,\d+)*(?:\.\d+)?/g) || [];
  const allowedSet = new Set(allowedNumbers.map((n) => String(Math.round(Number(n)))));
  for (const raw of currencyMatches) {
    const digits = raw.replace(/[₹,\s]/g, '').split('.')[0];
    if (digits && !allowedSet.has(digits)) {
      return { safe: false, reason: `Unverified currency amount ${raw} not present in grounded context` };
    }
  }
  return { safe: true, text: trimmed };
}

function buildDeterministicOutput(safeContext, rankedItems) {
  const topCats = Object.entries(safeContext.categoryStats || {})
    .sort((a, b) => b[1].amount - a[1].amount)
    .slice(0, 2);

  let coachHeadline = 'Your Paytm Wallet pocket is ready to keep everyday spends separate from your bank account.';
  let coachTip = 'Pick a daily category below to start building a clean, low-clutter spend routine.';

  if (!safeContext.insightsEnabled) {
    coachHeadline = 'Activity insights are paused per your privacy settings; recommendations use only your selected interests.';
  } else if (topCats.length > 0) {
    const [cat1, stat1] = topCats[0];
    const budgetPct = safeContext.monthlyBudget > 0
      ? Math.round(((safeContext.totalWalletSpend + safeContext.totalUpiBankSpend) / safeContext.monthlyBudget) * 100)
      : 0;
    coachHeadline = `Your top recent routine is ${cat1} (${stat1.count} transactions, ₹${Math.round(stat1.amount)}). You are at ${budgetPct}% of your ₹${Math.round(safeContext.monthlyBudget)} monthly spend plan.`;
    if (safeContext.totalSaved > 0) {
      coachTip = `You have already saved ₹${Math.round(safeContext.totalSaved)} via eligible offers. Route spare-change round-ups to your Surplus Jar (simulated educational tracker) without touching your bank passbook.`;
    }
  }

  if (safeContext.kycTier === 'small_ppi' && safeContext.smallPpiRemainingLimit !== null) {
    coachTip = `Small PPI mode active: ₹${Math.round(safeContext.smallPpiRemainingLimit)} monthly load headroom remains out of the ₹10,000 RBI cap.`;
  }

  const explanations = {};
  for (const item of rankedItems) {
    explanations[item.offerId] = `${item.deterministicReasons.slice(0, 2).join('. ')}. Verified offer: ${item.discountLabel}.`;
  }

  return {
    coachHeadline,
    coachTip,
    explanations,
    providerUsed: 'deterministic',
    guardrailFallback: false,
    fallbackReason: null,
  };
}

function buildGroundedPrompt(safeContext, rankedItems) {
  const payload = {
    context: {
      kycTier: safeContext.kycTier,
      walletBalance: safeContext.walletBalance,
      monthlyBudget: safeContext.monthlyBudget,
      insightsEnabled: safeContext.insightsEnabled,
      interests: safeContext.interests,
      categorySummary: safeContext.categoryStats,
      totalSaved: safeContext.totalSaved,
      surplusAccumulated: safeContext.surplusAccumulated,
    },
    candidates: rankedItems.map((c) => ({
      offerId: c.offerId,
      merchantName: c.merchantName,
      category: c.category,
      discountLabel: c.discountLabel,
      minSpend: c.minSpend,
      maxDiscount: c.maxDiscount,
      discountValue: c.discountValue,
      reasons: c.deterministicReasons,
      isSponsored: c.isSponsored,
    })),
  };

  const systemInstruction = [
    'You are the Paytm WalletFlow AI Coach.',
    'Generate grounded, concise, plain-language insights ONLY from the provided JSON.',
    'Rules:',
    '1. Never invent rupee amounts, discounts, wallet balances, or merchant terms not in the JSON.',
    '2. Never give stock picks, investment advice, credit advice, or guaranteed return promises.',
    '3. Never use deceptive urgency.',
    '4. Return STRICT JSON only with keys: coachHeadline (string, <= 220 chars), coachTip (string, <= 220 chars), explanations (object mapping string offerId -> short 1-sentence reason <= 180 chars).',
  ].join(' ');

  return { systemInstruction, userPrompt: JSON.stringify(payload) };
}

function extractJsonObject(rawText) {
  const cleaned = String(rawText || '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function callWithTimeout(url, options, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(url, { ...options, signal: controller.signal });
    if (!resp.ok) {
      const body = await resp.text().catch(() => '');
      throw new Error(`HTTP ${resp.status}: ${body.slice(0, 160)}`);
    }
    return await resp.json();
  } finally {
    clearTimeout(timer);
  }
}

async function invokeGemini(systemInstruction, userPrompt) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY not configured');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const data = await callWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.2, responseMimeType: 'application/json' },
    }),
  });
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return extractJsonObject(text);
}

async function invokeOpenAI(systemInstruction, userPrompt) {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) throw new Error('OPENAI_API_KEY not configured');
  const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
  const data = await callWithTimeout('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  const text = data?.choices?.[0]?.message?.content;
  return extractJsonObject(text);
}

async function invokeAdaption(systemInstruction, userPrompt) {
  const apiKey = process.env.ADAPTION_API_KEY?.trim();
  if (!apiKey) throw new Error('ADAPTION_API_KEY not configured');
  const baseUrl = (process.env.ADAPTION_BASE_URL || 'https://api.prod.adaptionlabs.ai/api/v1').replace(/\/$/, '');
  const model = process.env.ADAPTION_MODEL || 'qwen3.5-397b';
  const data = await callWithTimeout(`${baseUrl}/responses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      instructions: systemInstruction,
      input: userPrompt,
    }),
  });
  const text = data?.output_text || data?.output?.[0]?.content?.[0]?.text || data?.choices?.[0]?.message?.content;
  return extractJsonObject(text);
}

export async function generateGroundedInsights(safeContext, rankedItems, requestedProvider = 'auto') {
  const deterministic = buildDeterministicOutput(safeContext, rankedItems);
  if (rankedItems.length === 0 || requestedProvider === 'deterministic') {
    return deterministic;
  }

  const allowedNumbers = [
    safeContext.walletBalance,
    safeContext.monthlyBudget,
    safeContext.totalSaved,
    safeContext.surplusAccumulated,
    safeContext.smallPpiRemainingLimit ?? 0,
    10000,
    ...Object.values(safeContext.categoryStats || {}).map((s) => s.amount),
    ...rankedItems.flatMap((i) => [i.minSpend, i.maxDiscount, i.discountValue]),
  ];

  const { systemInstruction, userPrompt } = buildGroundedPrompt(safeContext, rankedItems);

  const status = getAiProviderStatus().providers;
  const order = requestedProvider === 'auto'
    ? ['gemini', 'adaption', 'openai'].filter((p) => status[p])
    : [requestedProvider];

  if (order.length === 0) {
    return {
      ...deterministic,
      fallbackReason: 'No external LLM API key configured — using grounded deterministic engine.',
    };
  }

  const invokers = { gemini: invokeGemini, adaption: invokeAdaption, openai: invokeOpenAI };
  let lastError = null;

  for (const provider of order) {
    if (!status[provider]) {
      lastError = `${provider} API key is not configured`;
      continue;
    }
    try {
      const parsed = await invokers[provider](systemInstruction, userPrompt);
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Malformed JSON from LLM');
      }

      const headlineCheck = validateGroundedText(parsed.coachHeadline, allowedNumbers);
      const tipCheck = validateGroundedText(parsed.coachTip, allowedNumbers);
      if (!headlineCheck.safe || !tipCheck.safe) {
        return {
          ...deterministic,
          providerUsed: `${provider}->deterministic_guardrail`,
          guardrailFallback: true,
          fallbackReason: headlineCheck.reason || tipCheck.reason,
        };
      }

      const safeExplanations = {};
      let anyExplanationBlocked = false;
      for (const item of rankedItems) {
        const candidateText = parsed.explanations?.[String(item.offerId)] || parsed.explanations?.[item.offerId];
        const check = validateGroundedText(candidateText, allowedNumbers);
        if (check.safe) {
          safeExplanations[item.offerId] = check.text;
        } else {
          safeExplanations[item.offerId] = deterministic.explanations[item.offerId];
          anyExplanationBlocked = true;
        }
      }

      return {
        coachHeadline: headlineCheck.text,
        coachTip: tipCheck.text,
        explanations: safeExplanations,
        providerUsed: provider,
        guardrailFallback: anyExplanationBlocked,
        fallbackReason: anyExplanationBlocked ? 'Some explanation lines replaced by deterministic guardrail.' : null,
      };
    } catch (err) {
      lastError = `${provider}: ${err.message}`;
    }
  }

  return {
    ...deterministic,
    guardrailFallback: true,
    fallbackReason: `Provider fallback triggered (${lastError}).`,
  };
}
