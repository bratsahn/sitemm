// Kendi Kendini Eğiten Tahmin Kalibrasyon Motoru (Gerçek Geçmiş Sonuçlardan Öğrenir)
// Son 7 günün Redis'teki tüm tahminlerini gerçek bitiş skorlarıyla değerlendirir;
// yüksek başarı veren piyasa/lig/oran bantlarına +puan, zayıf kalanlara -ceza uygular.
const { getDayStore, getJsonKey, setJsonKey } = require('./store');
const { fetchMackolik } = require('./providers');

const MODEL_KEY = 'iddaa_learned_model_v1';
let memModelCache = { ts: 0, model: null };

function getBettingDateOffset(daysOffset = 0) {
  return new Date(Date.now() + daysOffset * 86400000).toISOString().slice(0, 10);
}

function norm(s) {
  return (s || '')
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','spor','united','city','town','real']);

function teamMatch(apiName, aliases) {
  const nt = norm(apiName);
  const ta = nt.split(' ').filter(w => w.length >= 3 && !STOP.has(w));
  for (const al of (aliases || [])) {
    const na = norm(al);
    if (!na) continue;
    if (nt === na || nt.includes(na) || na.includes(nt)) return true;
    const tb = na.split(' ').filter(w => w.length >= 3 && !STOP.has(w));
    if (ta.length && tb.length && ta.some(wa => tb.some(wb => wa === wb || (wa.length >= 4 && wb.includes(wa)) || (wb.length >= 4 && wa.includes(wb))))) {
      return true;
    }
  }
  return false;
}

function evaluateFinishedRule(rule, h, a) {
  const tot = h + a;
  switch (rule) {
    case 'MS_1': return h > a;
    case 'MS_0': return h === a;
    case 'MS_2': return a > h;
    case 'CS_10': return h >= a;
    case 'CS_02': return a >= h;
    case 'CS_12': return h !== a;
    case 'OU_15_U': return tot >= 2;
    case 'OU_15_A': return tot <= 1;
    case 'OU_25_U': return tot >= 3;
    case 'OU_25_A': return tot <= 2;
    case 'OU_35_U': return tot >= 4;
    case 'OU_35_A': return tot <= 3;
    case 'KG_VAR': return h >= 1 && a >= 1;
    case 'KG_YOK': return h === 0 || a === 0;
    case 'MS1_15U': return h > a && tot >= 2;
    case 'MS2_15U': return a > h && tot >= 2;
    case 'MS1_25U': return h > a && tot >= 3;
    case 'MS2_25U': return a > h && tot >= 3;
    case 'EV_05_U': return h >= 1;
    case 'EV_15_U': return h >= 2;
    case 'DEP_05_U': return a >= 1;
    case 'DEP_15_U': return a >= 2;
    default: return null;
  }
}

function getOddBand(odd) {
  const o = Number(odd) || 0;
  if (o < 1.35) return '1.01-1.34';
  if (o < 1.55) return '1.35-1.54';
  if (o < 1.80) return '1.55-1.79';
  if (o < 2.15) return '1.80-2.14';
  return '2.15+';
}

function bump(map, key, won) {
  if (!key) return;
  if (!map[key]) map[key] = { w: 0, t: 0 };
  map[key].t++;
  if (won) map[key].w++;
}

// Bayes yumuşatmalı ağırlık hesabı (az örnekte aşırı tepki vermez, veri biriktikçe keskinleşir)
function computeAdjustment(w, t, targetRate = 0.62, maxSwing = 16) {
  if (t < 3) return 0;
  const smoothed = (w + 3 * targetRate) / (t + 3);
  const diff = smoothed - targetRate;
  return Math.max(-maxSwing, Math.min(maxSwing, Math.round(diff * 55)));
}

async function trainModelFromHistory() {
  const ruleStats = {};
  const bandStats = {};
  const leagueStats = {};
  const modeStats = { pre: { w: 0, t: 0 }, live: { w: 0, t: 0 } };
  let totalEvaluated = 0;
  let totalWon = 0;
  let daysWithData = 0;

  // Son 7 gün (bugün dahil bitmiş maçlar + önceki 6 gün)
  for (let offset = 0; offset >= -6; offset--) {
    const dStr = getBettingDateOffset(offset);
    const dayStore = await getDayStore(dStr);
    const matches = Array.isArray(dayStore?.matches) ? dayStore.matches : [];
    if (matches.length === 0) continue;

    const mkRes = await fetchMackolik(dStr);
    const events = mkRes.ok ? (mkRes.data?.events || []) : [];
    if (events.length === 0) continue;

    let dayCount = 0;
    for (const m of matches) {
      const found = events.find(ev =>
        teamMatch(ev.homeTeam?.name, m.aliasesHome || [m.home]) &&
        teamMatch(ev.awayTeam?.name, m.aliasesAway || [m.away])
      );
      if (!found || found.status?.type !== 'finished') continue;
      const h = Number(found.homeScore?.current ?? 0);
      const a = Number(found.awayScore?.current ?? 0);
      const leagueKey = norm(m.league || '').split(' ').slice(0, 3).join(' ');

      for (const p of (m.picks || [])) {
        const res = evaluateFinishedRule(p.rule, h, a);
        if (res === null) continue;
        totalEvaluated++;
        dayCount++;
        if (res) totalWon++;
        bump(ruleStats, p.rule, res);
        bump(bandStats, getOddBand(p.odd), res);
        if (leagueKey) bump(leagueStats, leagueKey, res);
        bump(modeStats, (m.isLiveOnly || p.isLivePick) ? 'live' : 'pre', res);
      }
    }
    if (dayCount > 0) daysWithData++;
  }

  const ruleWeights = {};
  for (const [k, s] of Object.entries(ruleStats)) {
    ruleWeights[k] = {
      w: s.w,
      t: s.t,
      rate: Math.round((s.w / s.t) * 100),
      adj: computeAdjustment(s.w, s.t, 0.62, 16)
    };
  }

  const bandWeights = {};
  for (const [k, s] of Object.entries(bandStats)) {
    bandWeights[k] = {
      w: s.w,
      t: s.t,
      rate: Math.round((s.w / s.t) * 100),
      adj: computeAdjustment(s.w, s.t, 0.62, 12)
    };
  }

  const leagueWeights = {};
  for (const [k, s] of Object.entries(leagueStats)) {
    if (s.t >= 3) {
      leagueWeights[k] = {
        w: s.w,
        t: s.t,
        rate: Math.round((s.w / s.t) * 100),
        adj: computeAdjustment(s.w, s.t, 0.60, 10)
      };
    }
  }

  const model = {
    version: 1,
    trainedAt: Date.now(),
    daysAnalyzed: daysWithData,
    totalEvaluated,
    totalWon,
    overallRate: totalEvaluated > 0 ? Math.round((totalWon / totalEvaluated) * 100) : 0,
    modeStats: {
      pre: { ...modeStats.pre, rate: modeStats.pre.t ? Math.round((modeStats.pre.w / modeStats.pre.t) * 100) : 0 },
      live: { ...modeStats.live, rate: modeStats.live.t ? Math.round((modeStats.live.w / modeStats.live.t) * 100) : 0 }
    },
    ruleWeights,
    bandWeights,
    leagueWeights
  };

  if (totalEvaluated > 0) {
    await setJsonKey(MODEL_KEY, model, 30 * 86400);
    memModelCache = { ts: Date.now(), model };
  }
  return model;
}

async function getLearnedModel(autoTrainIfStale = true) {
  if (memModelCache.model && Date.now() - memModelCache.ts < 15 * 60 * 1000) {
    return memModelCache.model;
  }
  const saved = await getJsonKey(MODEL_KEY, null);
  if (saved && saved.trainedAt) {
    memModelCache = { ts: Date.now(), model: saved };
    // 6 saatten eskiyse arka planda yeniden eğit
    if (autoTrainIfStale && Date.now() - saved.trainedAt > 6 * 3600 * 1000) {
      trainModelFromHistory().catch(() => {});
    }
    return saved;
  }
  if (autoTrainIfStale) {
    try {
      return await trainModelFromHistory();
    } catch {
      return null;
    }
  }
  return null;
}

// Tahmin skoruna öğrenilmiş ağırlıkları uygula (+boost / -ceza)
function getLearnedScoreBoost(model, rule, odd, leagueName) {
  if (!model || !model.totalEvaluated) return 0;
  let boost = 0;
  const rw = model.ruleWeights?.[rule];
  if (rw) boost += rw.adj;
  const bw = model.bandWeights?.[getOddBand(odd)];
  if (bw) boost += Math.round(bw.adj * 0.7);
  const lk = norm(leagueName || '').split(' ').slice(0, 3).join(' ');
  const lw = lk ? model.leagueWeights?.[lk] : null;
  if (lw) boost += Math.round(lw.adj * 0.6);
  return boost;
}

module.exports = {
  trainModelFromHistory,
  getLearnedModel,
  getLearnedScoreBoost
};
