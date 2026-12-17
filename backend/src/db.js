import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DB_PATH = path.resolve(process.cwd(), 'data', 'walletflow.db');

export function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 32, 'sha256').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, originalHash] = String(stored || '').split(':');
  if (!salt || !originalHash) return false;
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 32, 'sha256').toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(originalHash, 'hex'));
}

export function anonymizeUserId(userId) {
  return crypto.createHash('sha256').update(`wf-anon-${userId}`).digest('hex').slice(0, 16);
}

export function createDatabase(dbPath = process.env.DB_PATH || DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  initializeSchema(db);
  seedIfEmpty(db);
  return db;
}

function initializeSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      persona_tag TEXT NOT NULL DEFAULT 'custom_user',
      kyc_tier TEXT NOT NULL DEFAULT 'small_ppi' CHECK (kyc_tier IN ('small_ppi', 'full_kyc')),
      wallet_balance REAL NOT NULL DEFAULT 1500,
      monthly_load_used REAL NOT NULL DEFAULT 1500,
      monthly_budget REAL NOT NULL DEFAULT 5000,
      reward_points INTEGER NOT NULL DEFAULT 0,
      interests_json TEXT NOT NULL DEFAULT '[]',
      cohort TEXT NOT NULL DEFAULT 'ai_assisted' CHECK (cohort IN ('ai_assisted', 'baseline_control')),
      is_demo_persona INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS consent_settings (
      user_id INTEGER PRIMARY KEY,
      consent_insights INTEGER NOT NULL DEFAULT 1,
      consent_recommendations INTEGER NOT NULL DEFAULT 1,
      consent_surplus_bridge INTEGER NOT NULL DEFAULT 1,
      consent_analytics INTEGER NOT NULL DEFAULT 1,
      ai_provider_preference TEXT NOT NULL DEFAULT 'auto',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS merchants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('offline_soundbox', 'online')),
      city_zone TEXT NOT NULL,
      soundbox_verified INTEGER NOT NULL DEFAULT 0,
      requires_full_kyc INTEGER NOT NULL DEFAULT 0,
      is_sponsored INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      merchant_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      discount_type TEXT NOT NULL CHECK (discount_type IN ('flat', 'percent', 'cashback_points')),
      discount_value REAL NOT NULL,
      min_spend REAL NOT NULL DEFAULT 0,
      max_discount REAL NOT NULL DEFAULT 100,
      eligibility_kyc TEXT NOT NULL DEFAULT 'all' CHECK (eligibility_kyc IN ('all', 'full_kyc')),
      tags_json TEXT NOT NULL DEFAULT '[]',
      valid_until TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      merchant_id INTEGER,
      merchant_name TEXT NOT NULL,
      category TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_channel TEXT NOT NULL DEFAULT 'wallet' CHECK (payment_channel IN ('wallet', 'upi_bank')),
      round_up_amount REAL NOT NULL DEFAULT 0,
      offer_saved_amount REAL NOT NULL DEFAULT 0,
      is_simulated INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (merchant_id) REFERENCES merchants(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS missions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      target_category TEXT NOT NULL,
      target_count INTEGER NOT NULL DEFAULT 3,
      reward_points INTEGER NOT NULL DEFAULT 100,
      min_tx_amount REAL NOT NULL DEFAULT 50,
      expiry_days INTEGER NOT NULL DEFAULT 14,
      active INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS user_mission_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      mission_id INTEGER NOT NULL,
      current_count INTEGER NOT NULL DEFAULT 0,
      completed INTEGER NOT NULL DEFAULT 0,
      claimed INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, mission_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (mission_id) REFERENCES missions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS surplus_goals (
      user_id INTEGER PRIMARY KEY,
      goal_name TEXT NOT NULL DEFAULT 'Nifty 50 Index Habit Jar (Educational)',
      monthly_target REAL NOT NULL DEFAULT 1000,
      round_up_rule TEXT NOT NULL DEFAULT 'nearest_10' CHECK (round_up_rule IN ('off', 'nearest_10', 'nearest_50')),
      accumulated_surplus REAL NOT NULL DEFAULT 0,
      offer_savings_total REAL NOT NULL DEFAULT 0,
      round_up_total REAL NOT NULL DEFAULT 0,
      simulated_handoff_total REAL NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feedback_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      target_type TEXT NOT NULL CHECK (target_type IN ('offer', 'merchant', 'insight', 'mission')),
      target_id INTEGER NOT NULL,
      action TEXT NOT NULL CHECK (action IN ('thumbs_up', 'thumbs_down', 'hide', 'clicked')),
      reason TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS analytics_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      anon_cohort_id TEXT NOT NULL,
      cohort TEXT NOT NULL CHECK (cohort IN ('ai_assisted', 'baseline_control')),
      event_type TEXT NOT NULL,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

function seedIfEmpty(db) {
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) return;

  const demoPass = hashPassword('demo1234');

  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, persona_tag, kyc_tier, wallet_balance, monthly_load_used, monthly_budget, reward_points, interests_json, cohort, is_demo_persona)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `);

  const aaravId = insertUser.run(
    'Aarav Mehta',
    'aarav@demo.in',
    demoPass,
    'Urban Commuter (Full-KYC)',
    'full_kyc',
    2450,
    4200,
    6000,
    320,
    JSON.stringify(['Commute', 'Food & Chai', 'Quick Commerce', 'Bills']),
    'ai_assisted'
  ).lastInsertRowid;

  const priyaId = insertUser.run(
    'Priya Nair',
    'priya@demo.in',
    demoPass,
    'Budget Household (Small PPI)',
    'small_ppi',
    1850,
    6400,
    5000,
    180,
    JSON.stringify(['Groceries', 'Health & Pharmacy', 'Bills']),
    'ai_assisted'
  ).lastInsertRowid;

  const rohanId = insertUser.run(
    'Rohan Kapoor',
    'rohan@demo.in',
    demoPass,
    'Dormant Switcher (Baseline)',
    'full_kyc',
    920,
    1200,
    4000,
    60,
    JSON.stringify(['Food & Chai', 'Entertainment']),
    'baseline_control'
  ).lastInsertRowid;

  const insertConsent = db.prepare(`
    INSERT INTO consent_settings (user_id, consent_insights, consent_recommendations, consent_surplus_bridge, consent_analytics, ai_provider_preference)
    VALUES (?, 1, 1, 1, 1, 'auto')
  `);
  insertConsent.run(aaravId);
  insertConsent.run(priyaId);
  insertConsent.run(rohanId);

  const insertSurplus = db.prepare(`
    INSERT INTO surplus_goals (user_id, goal_name, monthly_target, round_up_rule, accumulated_surplus, offer_savings_total, round_up_total, simulated_handoff_total)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insertSurplus.run(aaravId, 'Broad Index ETF Habit Jar (Educational)', 1200, 'nearest_10', 485, 310, 175, 500);
  insertSurplus.run(priyaId, 'Emergency Liquid Mutual Fund Jar (Educational)', 1000, 'nearest_10', 290, 195, 95, 0);
  insertSurplus.run(rohanId, 'Nifty 50 SIP Starter Goal (Educational)', 800, 'off', 60, 60, 0, 0);

  const insertMerchant = db.prepare(`
    INSERT INTO merchants (name, category, channel, city_zone, soundbox_verified, requires_full_kyc, is_sponsored, description)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const merchantsData = [
    ['Delhi Metro & Rapid Transit', 'Commute', 'offline_soundbox', 'Gurugram CyberHub / NCR', 1, 0, 0, 'Fast tap & QR metro/feeder ticket payments without bank server delays.'],
    ['Chai Point CyberHub', 'Food & Chai', 'offline_soundbox', 'DLF CyberHub, Gurugram', 1, 0, 0, 'Quick morning & evening tea/snacks with instant Soundbox confirmation.'],
    ['FreshBasket Kirana Mart', 'Groceries', 'offline_soundbox', 'Sector 29, Gurugram', 1, 0, 0, 'Neighborhood fresh produce, dairy, and daily staples accepting Paytm Wallet.'],
    ['Zepto Express Hub', 'Quick Commerce', 'online', 'Pan-City Delivery', 0, 0, 1, '10-minute grocery & snack delivery with wallet express checkout.'],
    ['Apollo Neighborhood Pharmacy', 'Health & Pharmacy', 'offline_soundbox', 'DLF Phase 3, Gurugram', 1, 0, 0, 'Medicines and wellness essentials with digital receipt tracking.'],
    ['BluSmart & Auto Stand', 'Commute', 'offline_soundbox', 'MG Road / Udyog Vihar', 1, 0, 0, 'Daily office commute rides via Paytm QR Soundbox.'],
    ['BBPS Electricity & Wi-Fi', 'Bills', 'online', 'All India Utility', 0, 1, 0, 'Recurring broadband, mobile, and electricity bills with zero failed UPI retries.'],
    ['Bikanervala Express', 'Food & Chai', 'offline_soundbox', 'Sector 14, Gurugram', 1, 0, 1, 'South Indian breakfast, thalis, and quick evening snacks.'],
    ['PVR INOX Box Office', 'Entertainment', 'online', 'Ambience Mall / Online', 0, 1, 0, 'Weekend movie tickets and F&B combos via Full-KYC interoperable wallet.'],
    ['BookStore & Campus Cafe', 'Shopping', 'offline_soundbox', 'HUDA City Centre', 1, 0, 0, 'Books, stationery, and cold brew coffee spot.'],
  ];

  const merchantIds = merchantsData.map((m) => insertMerchant.run(...m).lastInsertRowid);

  const insertOffer = db.prepare(`
    INSERT INTO offers (merchant_id, title, discount_type, discount_value, min_spend, max_discount, eligibility_kyc, tags_json, valid_until)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const offersData = [
    [merchantIds[0], 'Flat ₹15 off on Metro/Rapid Pass reload', 'flat', 15, 100, 15, 'all', JSON.stringify(['Commute', 'Daily Routine']), '2026-12-31'],
    [merchantIds[1], '15% instant wallet saving on morning chai', 'percent', 15, 60, 30, 'all', JSON.stringify(['Food & Chai', 'Soundbox']), '2026-12-31'],
    [merchantIds[2], 'Flat ₹25 off on kirana basket ₹250+', 'flat', 25, 250, 25, 'all', JSON.stringify(['Groceries', 'Neighborhood']), '2026-12-31'],
    [merchantIds[3], 'Flat ₹40 off on express snack & milk order', 'flat', 40, 299, 40, 'all', JSON.stringify(['Quick Commerce', 'Sponsored']), '2026-12-31'],
    [merchantIds[4], '10% savings on wellness & OTC medicines', 'percent', 10, 200, 50, 'all', JSON.stringify(['Health & Pharmacy', 'Soundbox']), '2026-12-31'],
    [merchantIds[5], 'Earn 40 bonus points on 2nd daily ride', 'cashback_points', 40, 80, 40, 'all', JSON.stringify(['Commute', 'Streak']), '2026-12-31'],
    [merchantIds[6], 'Flat ₹35 off on Broadband/Electricity via Full-KYC', 'flat', 35, 500, 35, 'full_kyc', JSON.stringify(['Bills', 'Full-KYC Only']), '2026-12-31'],
    [merchantIds[7], 'Flat ₹30 off on evening tiffin combo', 'flat', 30, 180, 30, 'all', JSON.stringify(['Food & Chai', 'Sponsored']), '2026-12-31'],
    [merchantIds[8], '20% off (up to ₹75) on weekend tickets', 'percent', 20, 350, 75, 'full_kyc', JSON.stringify(['Entertainment', 'Full-KYC Only']), '2026-12-31'],
    [merchantIds[9], 'Flat ₹20 off on coffee + stationery', 'flat', 20, 150, 20, 'all', JSON.stringify(['Shopping', 'Food & Chai']), '2026-12-31'],
  ];
  offersData.forEach((o) => insertOffer.run(...o));

  const insertMission = db.prepare(`
    INSERT INTO missions (title, description, target_category, target_count, reward_points, min_tx_amount, expiry_days)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const missionIds = [
    insertMission.run('3-Day Morning Commute Streak', 'Complete 3 Commute wallet payments (₹50+) to build a clean bank-free transit habit.', 'Commute', 3, 120, 50, 14).lastInsertRowid,
    insertMission.run('Soundbox Neighborhood Explorer', 'Pay at 3 offline Soundbox Food & Chai or Kirana spots via Paytm Wallet.', 'Food & Chai', 3, 150, 60, 14).lastInsertRowid,
    insertMission.run('Smart Grocery Discipline', 'Keep 2 weekly grocery payments inside Paytm Wallet (₹150+ each).', 'Groceries', 2, 100, 150, 14).lastInsertRowid,
    insertMission.run('Zero-Fail Bill Saver', 'Settle 1 utility bill using WalletFlow to earn bonus simulated points.', 'Bills', 1, 90, 200, 21).lastInsertRowid,
  ];

  const insertProgress = db.prepare(`
    INSERT INTO user_mission_progress (user_id, mission_id, current_count, completed, claimed)
    VALUES (?, ?, ?, ?, ?)
  `);
  insertProgress.run(aaravId, missionIds[0], 2, 0, 0);
  insertProgress.run(aaravId, missionIds[1], 1, 0, 0);
  insertProgress.run(priyaId, missionIds[2], 1, 0, 0);
  insertProgress.run(priyaId, missionIds[3], 0, 0, 0);

  const insertTx = db.prepare(`
    INSERT INTO transactions (user_id, merchant_id, merchant_name, category, amount, payment_channel, round_up_amount, offer_saved_amount, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now', ?))
  `);

  const aaravTxs = [
    [merchantIds[0], 'Delhi Metro & Rapid Transit', 'Commute', 120, 'wallet', 10, 15, '-11 days'],
    [merchantIds[1], 'Chai Point CyberHub', 'Food & Chai', 85, 'wallet', 5, 13, '-10 days'],
    [merchantIds[3], 'Zepto Express Hub', 'Quick Commerce', 340, 'wallet', 10, 40, '-8 days'],
    [merchantIds[5], 'BluSmart & Auto Stand', 'Commute', 195, 'wallet', 5, 0, '-7 days'],
    [merchantIds[1], 'Chai Point CyberHub', 'Food & Chai', 72, 'wallet', 8, 11, '-5 days'],
    [merchantIds[6], 'BBPS Electricity & Wi-Fi', 'Bills', 799, 'wallet', 1, 35, '-4 days'],
    [merchantIds[2], 'FreshBasket Kirana Mart', 'Groceries', 280, 'wallet', 10, 25, '-3 days'],
    [merchantIds[0], 'Delhi Metro & Rapid Transit', 'Commute', 110, 'wallet', 10, 15, '-2 days'],
    [merchantIds[4], 'Apollo Neighborhood Pharmacy', 'Health & Pharmacy', 240, 'wallet', 10, 24, '-1 days'],
  ];
  aaravTxs.forEach((t) => insertTx.run(aaravId, ...t));

  const priyaTxs = [
    [merchantIds[2], 'FreshBasket Kirana Mart', 'Groceries', 420, 'wallet', 10, 25, '-9 days'],
    [merchantIds[4], 'Apollo Neighborhood Pharmacy', 'Health & Pharmacy', 310, 'wallet', 10, 31, '-6 days'],
    [merchantIds[2], 'FreshBasket Kirana Mart', 'Groceries', 265, 'wallet', 5, 25, '-3 days'],
    [merchantIds[1], 'Chai Point CyberHub', 'Food & Chai', 90, 'wallet', 10, 14, '-1 days'],
  ];
  priyaTxs.forEach((t) => insertTx.run(priyaId, ...t));

  const rohanTxs = [
    [merchantIds[7], 'Bikanervala Express', 'Food & Chai', 220, 'upi_bank', 0, 0, '-12 days'],
    [merchantIds[8], 'PVR INOX Box Office', 'Entertainment', 480, 'upi_bank', 0, 0, '-5 days'],
  ];
  rohanTxs.forEach((t) => insertTx.run(rohanId, ...t));

  // Seed anonymized experiment telemetry (Baseline Control vs AI-Assisted) so PM dashboard shows realistic synthetic comparison
  const insertEvent = db.prepare(`
    INSERT INTO analytics_events (anon_cohort_id, cohort, event_type, metadata_json, created_at)
    VALUES (?, ?, ?, ?, datetime('now', ?))
  `);

  const seedCohortEvents = (prefix, cohort, counts) => {
    for (let i = 1; i <= counts.onboarded; i++) {
      const id = `${prefix}-${i}`;
      insertEvent.run(id, cohort, 'onboarded', '{}', `-${(i % 14) + 1} days`);
      if (i <= counts.activated) insertEvent.run(id, cohort, 'activated', '{}', `-${(i % 12) + 1} days`);
      if (i <= counts.rec_impression) insertEvent.run(id, cohort, 'rec_impression', '{}', `-${(i % 10) + 1} days`);
      if (i <= counts.rec_click) insertEvent.run(id, cohort, 'rec_click', '{}', `-${(i % 9) + 1} days`);
      if (i <= counts.sim_checkout) insertEvent.run(id, cohort, 'sim_checkout', '{}', `-${(i % 7) + 1} days`);
      if (i <= counts.repeat_use) insertEvent.run(id, cohort, 'repeat_use', '{}', `-${(i % 5) + 1} days`);
      if (i <= counts.surplus_handoff) insertEvent.run(id, cohort, 'surplus_handoff', '{}', `-${(i % 4) + 1} days`);
      if (i <= counts.opt_out) insertEvent.run(id, cohort, 'opt_out', '{}', `-${(i % 6) + 1} days`);
    }
  };

  seedCohortEvents('ctrl', 'baseline_control', {
    onboarded: 40,
    activated: 21,
    rec_impression: 36,
    rec_click: 9,
    sim_checkout: 8,
    repeat_use: 6,
    surplus_handoff: 2,
    opt_out: 3,
  });

  seedCohortEvents('ai', 'ai_assisted', {
    onboarded: 40,
    activated: 32,
    rec_impression: 39,
    rec_click: 26,
    sim_checkout: 24,
    repeat_use: 21,
    surplus_handoff: 12,
    opt_out: 1,
  });
}
