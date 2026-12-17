import crypto from 'node:crypto';

const AUTH_SECRET = process.env.AUTH_SECRET || 'walletflow-hackathon-demo-secret';

export function signToken(payload) {
  const data = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(data).digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

export function authMiddleware(db) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    const decoded = verifyToken(token);
    if (!decoded || !decoded.userId) {
      return res.status(401).json({ error: 'Authentication required. Please sign in or pick a demo persona.' });
    }
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(decoded.userId);
    if (!user) {
      return res.status(401).json({ error: 'User session no longer exists.' });
    }
    req.user = user;
    next();
  };
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    personaTag: user.persona_tag,
    kycTier: user.kyc_tier,
    walletBalance: Number(user.wallet_balance),
    monthlyLoadUsed: Number(user.monthly_load_used),
    monthlyBudget: Number(user.monthly_budget),
    rewardPoints: Number(user.reward_points),
    interests: JSON.parse(user.interests_json || '[]'),
    cohort: user.cohort,
    isDemoPersona: Boolean(user.is_demo_persona),
    createdAt: user.created_at,
  };
}
