import { anonymizeUserId } from './db.js';

export function logAnalyticsEvent(db, user, consent, eventType, metadata = {}) {
  if (!consent?.consent_analytics) return false;
  const anonId = anonymizeUserId(user.id);
  db.prepare(`
    INSERT INTO analytics_events (anon_cohort_id, cohort, event_type, metadata_json)
    VALUES (?, ?, ?, ?)
  `).run(anonId, user.cohort, eventType, JSON.stringify(metadata));
  return true;
}

export function getExperimentSummary(db) {
  const rows = db.prepare(`
    SELECT cohort, event_type, COUNT(DISTINCT anon_cohort_id) AS unique_users, COUNT(*) AS total_events
    FROM analytics_events
    GROUP BY cohort, event_type
  `).all();

  const buildCohort = (cohortName) => {
    const map = {};
    for (const r of rows) {
      if (r.cohort === cohortName) {
        map[r.event_type] = { uniqueUsers: r.unique_users, totalEvents: r.total_events };
      }
    }
    const onboarded = Math.max(1, map.onboarded?.uniqueUsers || 0);
    const activated = map.activated?.uniqueUsers || 0;
    const impressions = Math.max(1, map.rec_impression?.uniqueUsers || 0);
    const clicks = map.rec_click?.uniqueUsers || 0;
    const checkouts = map.sim_checkout?.uniqueUsers || 0;
    const repeat = map.repeat_use?.uniqueUsers || 0;
    const surplusHandoffs = map.surplus_handoff?.uniqueUsers || 0;
    const optOuts = map.opt_out?.uniqueUsers || 0;

    return {
      onboarded,
      activated,
      recImpressions: map.rec_impression?.uniqueUsers || 0,
      recClicks: clicks,
      simCheckouts: checkouts,
      repeatUsers: repeat,
      surplusHandoffs,
      optOuts,
      activationRate: Number(((activated / onboarded) * 100).toFixed(1)),
      recommendationCtr: Number(((clicks / impressions) * 100).toFixed(1)),
      conversionRate: Number(((checkouts / onboarded) * 100).toFixed(1)),
      repeatUsageRate: Number(((repeat / Math.max(1, activated)) * 100).toFixed(1)),
      optOutRate: Number(((optOuts / onboarded) * 100).toFixed(1)),
    };
  };

  const baseline = buildCohort('baseline_control');
  const aiAssisted = buildCohort('ai_assisted');

  const feedbackAgg = db.prepare(`
    SELECT action, COUNT(*) AS count
    FROM feedback_events
    GROUP BY action
  `).all();

  const feedbackSummary = { thumbs_up: 0, thumbs_down: 0, hide: 0, clicked: 0 };
  for (const row of feedbackAgg) {
    feedbackSummary[row.action] = row.count;
  }

  return {
    privacyNote: 'All metrics use SHA-256 anonymized cohort IDs separated from PII user records.',
    cohorts: {
      baseline_control: baseline,
      ai_assisted: aiAssisted,
    },
    incrementalLift: {
      activationLiftPctPoints: Number((aiAssisted.activationRate - baseline.activationRate).toFixed(1)),
      repeatUsageLiftPctPoints: Number((aiAssisted.repeatUsageRate - baseline.repeatUsageRate).toFixed(1)),
      ctrLiftPctPoints: Number((aiAssisted.recommendationCtr - baseline.recommendationCtr).toFixed(1)),
    },
    feedbackSummary,
  };
}
