// Tahmin Builder — Kullanıcının Seçtiği Maçlara Ağır Analizli Kombine Tahmin Motoru
// Kaynaklar: iddaa.com (tüm piyasalar) + Mackolik + ESPN (Puan Durumu, Son 5 Maç, Golcü/Asist Oyuncu Liderleri, İlk 11) + Flashscore (Canlı xG/İstatistik)
const { fetchEspnFallback, fetchFlashscoreFeed, fetchFlashscoreMatchStats } = require('../lib/providers');
const { getLearnedModel, getLearnedScoreBoost } = require('../lib/learner');

const HDR = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
  'Accept': 'application/json',
  'Referer': 'https://www.mackolik.com/'
};

function getBettingDateStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatIstanbulTime(unixSec) {
  const d = new Date(Number(unixSec) * 1000 + 3 * 60 * 60 * 1000);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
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

const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','spor','united','city','town','real','nk','ik','bk','if']);

function tokens(s) {
  return norm(s).split(' ').filter(w => w.length >= 3 && !STOP.has(w));
}

function fuzzyMatch(a, b) {
  const ta = tokens(a), tb = tokens(b);
  if (!ta.length || !tb.length) return false;
  return ta.some(wa => tb.some(wb => wa === wb || (wa.length >= 4 && wb.includes(wa)) || (wb.length >= 4 && wa.includes(wb))));
}

function extractAllMarkets(markets, isLive) {
  const ms = {}, cs = {}, ou = {}, kg = {}, combo = {}, teamGoals = {};
  for (const m of (markets || [])) {
    const outcomes = m.o || [];
    const g = (name) => {
      const f = outcomes.find(x => String(x.n) === name);
      return f && Number(f.odd) > 1.01 ? Number(f.odd) : null;
    };
    if ((isLive && m.st === 4) || (!isLive && m.t === 1 && m.st === 1)) {
      if (g('1')) ms['1'] = g('1');
      if (g('0')) ms['0'] = g('0');
      if (g('2')) ms['2'] = g('2');
    }
    if (!isLive && m.t === 2 && m.st === 2) {
      if (g('1-0')) cs['1-0'] = g('1-0');
      if (g('1-2')) cs['1-2'] = g('1-2');
      if (g('0-2')) cs['0-2'] = g('0-2');
    }
    if ((isLive && m.st === 14) || (!isLive && m.t === 2 && m.st === 101)) {
      const sovNum = Number(m.sov);
      if (Number.isFinite(sovNum) && sovNum >= 0.5 && sovNum <= 10.5) {
        if (g('Alt')) ou[`${m.sov}A`] = g('Alt');
        if (g('Üst')) ou[`${m.sov}Ü`] = g('Üst');
      }
    }
    if ((m.st === 89 || m.st === 131) && g('Var') && g('Yok')) {
      kg['Var'] = g('Var');
      kg['Yok'] = g('Yok');
    }
    if (!isLive && m.st === 168 && (m.sov === '1.5' || m.sov === '2.5')) {
      const s = m.sov;
      if (g('1 ve Üst')) combo[`1&${s}Ü`] = g('1 ve Üst');
      if (g('2 ve Üst')) combo[`2&${s}Ü`] = g('2 ve Üst');
    }
    if (!isLive && m.st === 21 && (m.sov === '0.5' || m.sov === '1.5')) {
      if (g('Üst')) teamGoals[`Ev ${m.sov}Ü`] = g('Üst');
    }
    if (!isLive && m.st === 22 && (m.sov === '0.5' || m.sov === '1.5')) {
      if (g('Üst')) teamGoals[`Dep ${m.sov}Ü`] = g('Üst');
    }
  }
  return { ms, cs, ou, kg, combo, teamGoals };
}

const standingsCacheBySlug = new Map();

async function fetchLeagueStandings(slug) {
  if (!slug) return [];
  const cached = standingsCacheBySlug.get(slug);
  if (cached && Date.now() - cached.ts < 6 * 3600 * 1000) return cached.entries;
  try {
    const r = await fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${encodeURIComponent(slug)}/standings`, { headers: HDR });
    if (!r.ok) return [];
    const j = await r.json();
    const entries = j.children?.[0]?.standings?.entries || [];
    if (entries.length > 0) standingsCacheBySlug.set(slug, { ts: Date.now(), entries });
    return entries;
  } catch {
    return [];
  }
}

function parseEspnDeepContext(sum, leagueEntries, homeName, awayName) {
  if (!sum && (!leagueEntries || leagueEntries.length === 0)) return null;
  const out = {
    homeStanding: null,
    awayStanding: null,
    homeForm: null,
    awayForm: null,
    homeLeaders: [],
    awayLeaders: [],
    formations: null
  };

  // 1. Puan Durumu & Puan İhtiyacı
  const entries = (Array.isArray(leagueEntries) && leagueEntries.length > 0)
    ? leagueEntries
    : (sum?.standings?.groups?.[0]?.standings?.entries || sum?.standings?.entries || []);
  if (entries.length > 0) {
    const totalTeams = entries.length;
    const parseEntry = (e) => {
      const get = (n) => Number((e.stats || []).find(s => s.name === n)?.value ?? 0);
      const gp = Math.max(1, get('gamesPlayed'));
      const rank = get('rank');
      const pts = get('points');
      const gf = get('pointsFor');
      const ga = get('pointsAgainst');
      let need = 'Orta sıra mücadelesi';
      if (rank <= 2) need = 'Şampiyonluk yarışı (mutlak puan hedefi)';
      else if (rank <= 5) need = 'Avrupa / Şampiyonlar Ligi hattı mücadelesi';
      else if (rank >= totalTeams - 3) need = 'Küme düşme hattı (kritik hayatta kalma maçı)';
      return {
        name: e.team?.displayName || '',
        rank,
        totalTeams,
        pts,
        gp,
        wins: get('wins'),
        draws: get('ties'),
        losses: get('losses'),
        gfAvg: Number((gf / gp).toFixed(2)),
        gaAvg: Number((ga / gp).toFixed(2)),
        gd: get('pointDifferential'),
        need
      };
    };
    const hE = entries.find(e => fuzzyMatch(e.team?.displayName, homeName));
    const aE = entries.find(e => fuzzyMatch(e.team?.displayName, awayName));
    if (hE) out.homeStanding = parseEntry(hE);
    if (aE) out.awayStanding = parseEntry(aE);
  }

  // 2. Son 5 Maç Formu & Gol Trendleri (lastFiveGames)
  const parseLast5 = (teamBlock) => {
    const evs = Array.isArray(teamBlock?.events) ? teamBlock.events.slice(0, 5) : [];
    if (evs.length === 0) return null;
    let w = 0, d = 0, l = 0, gf = 0, ga = 0, over25 = 0, btts = 0;
    const letters = [];
    for (const ev of evs) {
      const res = String(ev.gameResult || '').toUpperCase();
      if (res === 'W') { w++; letters.push('G'); }
      else if (res === 'D') { d++; letters.push('B'); }
      else if (res === 'L') { l++; letters.push('M'); }

      const hs = Number(ev.homeTeamScore ?? 0);
      const as = Number(ev.awayTeamScore ?? 0);
      const isHome = String(ev.atVs || '') === 'vs';
      const scored = isHome ? hs : as;
      const conceded = isHome ? as : hs;
      gf += scored;
      ga += conceded;
      if (hs + as >= 3) over25++;
      if (hs >= 1 && as >= 1) btts++;
    }
    return {
      games: evs.length,
      series: letters.join('-'),
      w, d, l,
      gfAvg: Number((gf / evs.length).toFixed(2)),
      gaAvg: Number((ga / evs.length).toFixed(2)),
      over25Rate: Math.round((over25 / evs.length) * 100),
      bttsRate: Math.round((btts / evs.length) * 100)
    };
  };

  const l5 = Array.isArray(sum.lastFiveGames) ? sum.lastFiveGames : [];
  if (l5.length >= 2) {
    const h5 = l5.find(x => fuzzyMatch(x.team?.displayName, homeName)) || l5[0];
    const a5 = l5.find(x => fuzzyMatch(x.team?.displayName, awayName)) || l5[1];
    out.homeForm = parseLast5(h5);
    out.awayForm = parseLast5(a5);
  }

  // 3. Kilit Oyuncu / Golcü & Asist Liderleri (leaders — %100 Türkçe)
  const trStat = (s) => String(s || '')
    .replace(/Matches:/gi, 'Maç:')
    .replace(/Goals:/gi, 'Gol:')
    .replace(/Assists:/gi, 'Asist:');

  const parseLeaders = (teamBlock) => {
    const cats = Array.isArray(teamBlock?.leaders) ? teamBlock.leaders : [];
    const list = [];
    for (const cat of cats) {
      const top = cat.leaders?.[0];
      if (!top?.athlete?.displayName) continue;
      const cName = String(cat.name || '').toLowerCase();
      if (cName.includes('goal')) {
        list.push(`Gol lideri: ${top.athlete.displayName} (${trStat(top.displayValue)})`);
      } else if (cName.includes('assist')) {
        list.push(`Asist lideri: ${top.athlete.displayName} (${trStat(top.displayValue)})`);
      }
    }
    return list.slice(0, 2);
  };

  const ldrs = Array.isArray(sum.leaders) ? sum.leaders : [];
  if (ldrs.length >= 2) {
    const hL = ldrs.find(x => fuzzyMatch(x.team?.displayName, homeName)) || ldrs[0];
    const aL = ldrs.find(x => fuzzyMatch(x.team?.displayName, awayName)) || ldrs[1];
    out.homeLeaders = parseLeaders(hL);
    out.awayLeaders = parseLeaders(aL);
  }

  // 4. Resmi Diziliş (rosters)
  const rosters = Array.isArray(sum.rosters) ? sum.rosters : [];
  if (rosters.length >= 2) {
    const hR = rosters.find(r => r.homeAway === 'home') || rosters[0];
    const aR = rosters.find(r => r.homeAway === 'away') || rosters[1];
    if (hR?.formation || aR?.formation) {
      out.formations = { home: hR?.formation || '', away: aR?.formation || '' };
    }
  }

  return out;
}

function buildSameMatchCombo(match, markets, deep, expectedGoals, riskMode, fsLive) {
  const { ms, cs, ou, kg } = markets;
  const hs = deep?.homeStanding;
  const as = deep?.awayStanding;
  const hf = deep?.homeForm;
  const af = deep?.awayForm;

  const isLive = Boolean(match.isLive && match.liveScore);
  const lh = isLive ? Number(match.liveScore.home ?? 0) : 0;
  const la = isLive ? Number(match.liveScore.away ?? 0) : 0;
  const lTot = lh + la;
  const bothScored = isLive && lh >= 1 && la >= 1;

  const m1 = Number(ms['1']) || null;
  const m2 = Number(ms['2']) || null;
  const cs10 = Number(cs['1-0']) || (m1 ? Number((1 + (m1 - 1) * 0.42).toFixed(2)) : null);
  const cs02 = Number(cs['0-2']) || (m2 ? Number((1 + (m2 - 1) * 0.42).toFixed(2)) : null);
  const u15 = Number(ou['1.5Ü']) || 1.24;
  const u25 = Number(ou['2.5Ü']) || 1.78;
  const u35 = Number(ou['3.5Ü']) || 2.35;
  const a25 = Number(ou['2.5A']) || 1.85;
  const kgv = Number(kg['Var']) || 1.72;
  const kgy = Number(kg['Yok']) || 1.92;

  const rankDiff = (hs && as) ? (as.rank - hs.rank) : 0;
  const homeFav = Boolean(m1 && (!m2 || m1 <= m2));
  const strongHome = Boolean(m1 && m1 <= 1.78) || rankDiff >= 4;
  const strongAway = Boolean(m2 && m2 <= 1.82) || rankDiff <= -4;
  const highGoals = expectedGoals >= 2.60 || (hf && af && ((hf.over25Rate + af.over25Rate) / 2) >= 60);
  const bttsLikely = (kgv && kgv <= 1.72) || (hf && af && ((hf.bttsRate + af.bttsRate) / 2) >= 55);
  const lowGoals = expectedGoals <= 2.18 || (a25 && a25 <= 1.68);

  // Korelasyon düzeltmeli tahmini aynı maç kombine oranı (bağımsız çarpımdan %14-20 iskonto)
  const estOdd = (arr, corrFactor = 0.84) => {
    const raw = arr.reduce((a, b) => a * (Number(b) || 1.3), 1);
    return Number(Math.max(1.45, raw * corrFactor).toFixed(2));
  };

  // CANLI MAÇ İÇİN MEVCUT SKOR VE xG'YE GÖRE DİNAMİK AYNI MAÇ KOMBİNE
  if (isLive) {
    const nextOverLabel = lTot === 0 ? (riskMode === 'high' ? '2.5 Üst' : '1.5 Üst')
      : lTot === 1 ? (riskMode === 'high' ? '3.5 Üst' : '2.5 Üst')
      : lTot === 2 ? '3.5 Üst'
      : `${lTot + 0.5} Üst`;
    const nextOverOdd = lTot === 0 ? (riskMode === 'high' ? u25 : u15)
      : lTot === 1 ? (riskMode === 'high' ? u35 : u25)
      : lTot === 2 ? u35
      : 1.68;

    const homeLeadingOrFav = lh > la || (lh === la && m1 && (!m2 || m1 <= m2));
    const sideMain = homeLeadingOrFav ? (riskMode === 'banko' ? '1X' : 'MS 1') : (riskMode === 'banko' ? 'X2' : 'MS 2');
    const sideOdd = homeLeadingOrFav
      ? (riskMode === 'banko' ? (cs10 || 1.25) : (m1 || 1.65))
      : (riskMode === 'banko' ? (cs02 || 1.28) : (m2 || 1.75));

    const legs = [sideMain, nextOverLabel];
    const oddParts = [sideOdd, nextOverOdd];
    if (!bothScored && riskMode === 'high' && lTot <= 2) {
      legs.push('KG Var');
      oddParts.push(kgv);
    }

    const xgRow = fsLive?.stats?.find(s => s.label.includes('xG'));
    const xgTxt = xgRow ? ` (Canlı xG: ${xgRow.home}-${xgRow.away})` : '';
    return {
      label: legs.join(' + '),
      legs,
      estimatedOdd: estOdd(oddParts, legs.length === 3 ? 0.74 : 0.84),
      why: `Canlı ${lh}-${la} skoru${xgTxt} ve anlık oran akışına göre kalan sürede ${sideMain} + ${nextOverLabel} kombinasyonu öne çıkıyor.`
    };
  }

  let legs = [];
  let oddEst = 1.85;
  let why = '';

  if (strongHome) {
    if (lowGoals) {
      legs = riskMode === 'high' ? ['MS 1', 'KG Yok'] : ['1X', '2.5 Alt'];
      oddEst = riskMode === 'high' ? estOdd([m1 || 1.6, kgy], 0.82) : estOdd([cs10 || 1.25, a25], 0.86);
      why = `${match.home} iç sahada oyunu kontrol edip pozisyon vermeden sonuca gitmeye yakın.`;
    } else if (bttsLikely && highGoals) {
      legs = riskMode === 'high'
        ? ['MS 1', 'KG Var', '2.5 Üst']
        : riskMode === 'banko'
          ? ['1X', '1.5 Üst']
          : ['1X', '2.5 Üst'];
      oddEst = riskMode === 'high'
        ? estOdd([m1 || 1.65, kgv, u25], 0.72)
        : riskMode === 'banko'
          ? estOdd([cs10 || 1.22, u15], 0.88)
          : estOdd([cs10 || 1.24, u25], 0.85);
      why = `${match.home} kaybetmemeye yakın ama iki ekip de skor üretiyor; taraf güvencesiyle gol barajı birleştirildi.`;
    } else {
      legs = riskMode === 'high' ? ['MS 1', '2.5 Üst'] : ['MS 1', '1.5 Üst'];
      oddEst = riskMode === 'high' ? estOdd([m1 || 1.65, u25], 0.82) : estOdd([m1 || 1.65, u15], 0.88);
      why = `${match.home} galibiyetiyle birlikte maçın en az 2–3 gole taşınması bekleniyor.`;
    }
  } else if (strongAway) {
    if (lowGoals) {
      legs = riskMode === 'high' ? ['MS 2', 'KG Yok'] : ['X2', '2.5 Alt'];
      oddEst = riskMode === 'high' ? estOdd([m2 || 1.7, kgy], 0.82) : estOdd([cs02 || 1.28, a25], 0.86);
      why = `${match.away} deplasmanda disiplinli savunmayla kontrollü galibiyete yakın.`;
    } else if (bttsLikely && highGoals) {
      legs = riskMode === 'high'
        ? ['MS 2', 'KG Var', '2.5 Üst']
        : riskMode === 'banko'
          ? ['X2', '1.5 Üst']
          : ['X2', '2.5 Üst'];
      oddEst = riskMode === 'high'
        ? estOdd([m2 || 1.75, kgv, u25], 0.72)
        : riskMode === 'banko'
          ? estOdd([cs02 || 1.26, u15], 0.88)
          : estOdd([cs02 || 1.28, u25], 0.85);
      why = `${match.away} form ve kadro üstünlüğüyle öne çıkarken yüksek tempolu bir karşılaşma bekleniyor.`;
    } else {
      legs = riskMode === 'high' ? ['MS 2', '2.5 Üst'] : ['X2', '1.5 Üst'];
      oddEst = riskMode === 'high' ? estOdd([m2 || 1.75, u25], 0.82) : estOdd([cs02 || 1.26, u15], 0.88);
      why = `${match.away} deplasmanda yenilmeden en az 2 gollü bir maça imza atmaya yakın.`;
    }
  } else {
    // Dengeli maç
    const sideDc = homeFav ? '1X' : 'X2';
    const sideOdd = homeFav ? (cs10 || 1.35) : (cs02 || 1.35);
    if (highGoals && bttsLikely) {
      legs = riskMode === 'high'
        ? [sideDc, 'KG Var', '2.5 Üst']
        : riskMode === 'banko'
          ? [sideDc, '1.5 Üst']
          : ['KG Var', '2.5 Üst'];
      oddEst = riskMode === 'high'
        ? estOdd([sideOdd, kgv, u25], 0.74)
        : riskMode === 'banko'
          ? estOdd([sideOdd, u15], 0.88)
          : estOdd([kgv, u25], 0.80);
      why = `Dengeli ama karşılıklı gol potansiyeli yüksek eşleşmede gol odaklı çoklu kombine en mantıklı yol.`;
    } else if (lowGoals) {
      legs = [sideDc, '2.5 Alt'];
      oddEst = estOdd([sideOdd, a25], 0.86);
      why = `Düşük tempolu ve ortada geçen maçta çifte şans + 2.5 Alt kombinasyonu riski dengeliyor.`;
    } else {
      legs = riskMode === 'high' ? [sideDc, 'KG Var'] : [sideDc, '1.5 Üst'];
      oddEst = riskMode === 'high' ? estOdd([sideOdd, kgv], 0.84) : estOdd([sideOdd, u15], 0.88);
      why = `Güç dengesi yakın maçta ${sideDc} güvencesiyle gol seçeneği birleştirildi.`;
    }
  }

  return {
    label: legs.join(' + '),
    legs,
    estimatedOdd: oddEst,
    why
  };
}

function buildDeepPickForMatch(match, markets, deep, fsLive, riskMode, betStyle = 'legal', learnedModel = null) {
  const { ms, cs, ou, kg, combo, teamGoals } = markets;
  const candidates = [];

  const hs = deep?.homeStanding;
  const as = deep?.awayStanding;
  const hf = deep?.homeForm;
  const af = deep?.awayForm;

  // Ortalama beklenen gol tahmini (Lig + Son 5 Maç birleşimi)
  let expectedGoals = 2.45;
  if (hs && as) {
    expectedGoals = ((hs.gfAvg + as.gaAvg) / 2) + ((as.gfAvg + hs.gaAvg) / 2);
  }
  if (hf && af) {
    const recentExp = ((hf.gfAvg + af.gaAvg) / 2) + ((af.gfAvg + hf.gaAvg) / 2);
    expectedGoals = (expectedGoals * 0.55) + (recentExp * 0.45);
  }
  expectedGoals = Number(expectedGoals.toFixed(2));

  const rankDiff = (hs && as) ? (as.rank - hs.rank) : 0; // Pozitif = Ev sahibi ligde daha üstte
  const formDiff = (hf && af) ? ((hf.w * 3 + hf.d) - (af.w * 3 + af.d)) : 0;

  const addCand = (label, odd, rule, baseScore, rationale) => {
    const o = Number(odd);
    const minOdd = riskMode === 'banko' ? 1.20 : riskMode === 'high' ? 1.52 : 1.28;
    if (!o || o < minOdd) return;
    // Risk moduna göre oran ağırlığı
    let modeAdj = 0;
    if (riskMode === 'banko') {
      if (o >= 1.20 && o <= 1.48) modeAdj = 18;
      else if (o <= 1.65) modeAdj = 6;
      else modeAdj = -14;
    } else if (riskMode === 'high') {
      if (o >= 1.75 && o <= 2.95) modeAdj = 18;
      else if (o >= 1.52) modeAdj = 6;
      else modeAdj = -12;
    } else {
      // balanced
      if (o >= 1.35 && o <= 1.90) modeAdj = 16;
      else if (o >= 1.28 && o <= 2.15) modeAdj = 6;
      else modeAdj = -8;
    }
    const probScore = Math.round((1 / o) * 65);
    const learnedBoost = getLearnedScoreBoost(learnedModel, rule, o, match.league);
    candidates.push({
      label,
      odd: o,
      rule,
      score: Math.min(96, Math.max(25, Math.round(probScore + baseScore + modeAdj + learnedBoost))),
      rationale
    });
  };

  // Canlı maçsa mevcut skor/xG'ye göre ağırlıkla — zaten sonuçlanmış bahisleri (ör. 1-1'de KG Var / 2-1'de 2.5 Üst) ASLA önerme!
  const lhLive = match.isLive && match.liveScore ? Number(match.liveScore.home ?? 0) : 0;
  const laLive = match.isLive && match.liveScore ? Number(match.liveScore.away ?? 0) : 0;
  const liveTot = lhLive + laLive;
  const liveBothScored = Boolean(match.isLive && lhLive >= 1 && laLive >= 1);

  // 1. Taraf (MS 1 / MS 2 / ÇŞ / MS+Üst)
  if (ms['1']) {
    let bonus = 10 + (rankDiff >= 5 ? 12 : rankDiff >= 2 ? 6 : 0) + (formDiff >= 4 ? 8 : 0);
    if (hs && hs.rank <= 3) bonus += 5;
    addCand('MS 1', ms['1'], 'MS_1', bonus, `${match.home} iç saha avantajı, lig konumu ve oran gücüyle galibiyete yakın.`);
  }
  if (ms['2']) {
    let bonus = 8 + (rankDiff <= -5 ? 12 : rankDiff <= -2 ? 6 : 0) + (formDiff <= -4 ? 8 : 0);
    if (as && as.rank <= 3) bonus += 5;
    addCand('MS 2', ms['2'], 'MS_2', bonus, `${match.away} deplasmanda olmasına rağmen kadro kalitesi ve puan tablosuyla ağır basıyor.`);
  }
  if (cs['1-0'] && ms['1'] && ms['2'] && ms['1'] <= ms['2'] + 0.35) {
    addCand('ÇŞ 1-0', cs['1-0'], 'CS_10', 16 + (rankDiff >= 0 ? 6 : 0), `${match.home} evinde kolay kaybetmiyor; beraberliği de kapsayan güvenli tercih.`);
  }
  if (cs['0-2'] && ms['1'] && ms['2'] && ms['2'] < ms['1']) {
    addCand('ÇŞ 0-2', cs['0-2'], 'CS_02', 16 + (rankDiff <= 0 ? 6 : 0), `${match.away} form avantajıyla deplasmandan en az 1 puan çıkarmaya yakın.`);
  }
  if (combo['1&1.5Ü'] && ms['1'] && ms['1'] <= 1.75) {
    addCand('MS 1 ve 1.5 Üst', combo['1&1.5Ü'], 'MS1_15U', 12 + (expectedGoals >= 2.5 ? 10 : 0) + (rankDiff >= 4 ? 8 : 0), `${match.home} kazanırken maçın en az 2 gole taşınması yüksek ihtimal.`);
  }
  if (combo['2&1.5Ü'] && ms['2'] && ms['2'] <= 1.85) {
    addCand('MS 2 ve 1.5 Üst', combo['2&1.5Ü'], 'MS2_15U', 12 + (expectedGoals >= 2.5 ? 10 : 0) + (rankDiff <= -4 ? 8 : 0), `${match.away} deplasman galibiyetiyle birlikte gollü bir senaryo öne çıkıyor.`);
  }

  // 2. Gol Barajları — Canlıda 4.5 / 5.5 / 6.5 / 7.5+ dahil TÜM açık barajları tara, mevcut skorun altındakileri kesinlikle ele!
  for (const [k, oddVal] of Object.entries(ou || {})) {
    const isOver = k.endsWith('Ü');
    const isUnder = k.endsWith('A');
    if (!isOver && !isUnder) continue;
    const line = Number(k.slice(0, -1));
    if (!Number.isFinite(line)) continue;
    // Canlıda zaten geçilmiş barajları (ör. 1-5 skorda 1.5/2.5/3.5/4.5/5.5) ASLA önerme!
    if (match.isLive && line <= liveTot) continue;

    const ruleKey = `OU_${String(line).replace('.', '')}_${isOver ? 'U' : 'A'}`;
    if (isOver) {
      let bonus = 10;
      if (match.isLive) {
        // Canlıda bir sonraki gol barajı (ör. 1-5'te 6.5 Üst) en mantıklı canlı gol seçeneği
        bonus = (line === liveTot + 0.5) ? 16 : (line === liveTot + 1.5 ? 8 : -2);
      } else {
        if (line === 1.5) bonus = 16 + (expectedGoals >= 2.3 ? 8 : 0);
        else if (line === 2.5) bonus = 8 + (expectedGoals >= 2.85 ? 14 : expectedGoals >= 2.55 ? 8 : -4) + (hf && af && ((hf.over25Rate + af.over25Rate) / 2) >= 60 ? 8 : 0);
        else if (line === 3.5) bonus = expectedGoals >= 3.1 ? 10 : -8;
        else bonus = -10;
      }
      addCand(`${line} Üst`, oddVal, ruleKey, bonus, match.isLive
        ? `Canlı ${lhLive}-${laLive} skor akışına göre kalan sürede en az 1 gol daha (${line} Üst) öne çıkıyor.`
        : `Takımların gol üretimi ve son 5 maç temposu ${line} üst barajını destekliyor (beklenen gol: ${expectedGoals}).`);
    } else if (isUnder) {
      let bonus = 8;
      if (match.isLive) {
        bonus = (line === liveTot + 0.5 || line === liveTot + 1.5) ? 12 : -4;
      } else {
        if (line === 2.5) bonus = 8 + (expectedGoals <= 2.15 ? 14 : expectedGoals <= 2.35 ? 6 : -6) + (hf && af && ((hf.over25Rate + af.over25Rate) / 2) <= 40 ? 8 : 0);
        else if (line === 3.5) bonus = expectedGoals <= 2.4 ? 10 : -4;
        else bonus = -8;
      }
      addCand(`${line} Alt`, oddVal, ruleKey, bonus, match.isLive
        ? `Canlı ${lhLive}-${laLive} skoru sonrası oyunun dengelenmesiyle ${line} Alt güvenli görünüyor.`
        : `Savunma öncelikli ve kontrollü oyun yapısı nedeniyle ${line} alt mantıklı (beklenen gol: ${expectedGoals}).`);
    }
  }
  if (kg['Var'] && !liveBothScored) {
    let bonus = 10 + (expectedGoals >= 2.65 ? 10 : 0);
    if (hf && af && ((hf.bttsRate + af.bttsRate) / 2) >= 60) bonus += 10;
    addCand('KG Var', kg['Var'], 'KG_VAR', bonus, `Her iki takımın da gol bulma ve kalesinde gol görme oranı yüksek.`);
  }
  if (kg['Yok'] && !liveBothScored && expectedGoals <= 2.2) {
    addCand('KG Yok', kg['Yok'], 'KG_YOK', 10, `Taraflardan birinin skor üretmekte zorlanacağı bir eşleşme.`);
  }
  if (teamGoals['Ev 1.5Ü'] && hs && hs.gfAvg >= 1.65) {
    addCand('Ev 1.5 Üst', teamGoals['Ev 1.5Ü'], 'EV_15_U', 12, `${match.home} maç başı ${hs.gfAvg} gol ortalamasıyla en az 2 gol bulmaya yakın.`);
  }
  if (teamGoals['Dep 1.5Ü'] && as && as.gfAvg >= 1.65) {
    addCand('Dep 1.5 Üst', teamGoals['Dep 1.5Ü'], 'DEP_15_U', 12, `${match.away} deplasmanda ${as.gfAvg} gol ortalamasıyla etkili.`);
  }

  // Canlı maçta oranlar geçici askıdaysa uydurma maç öncesi oran verme; varsa açık canlı oranı kullan, yoksa "Askıda" (0) döndür
  candidates.sort((a, b) => b.score - a.score);
  let fallbackPick;
  if (match.isLive) {
    const nextLine = liveTot + 0.5;
    const liveOverOdd = Number(ou[`${nextLine}Ü`]) || 0;
    fallbackPick = {
      label: `${nextLine} Üst`,
      odd: liveOverOdd,
      rule: `OU_${String(nextLine).replace('.', '')}_U`,
      score: 58,
      rationale: liveOverOdd > 0
        ? `Canlı ${lhLive}-${laLive} skoruna göre güncel canlı oranıyla ${nextLine} Üst öne çıkıyor.`
        : `Canlı ${lhLive}-${laLive} skoru dikkate alınarak ${nextLine} Üst önerildi (oran iddaa'da anlık askıda).`
    };
  } else {
    fallbackPick = {
      label: '1.5 Üst',
      odd: Number(ou['1.5Ü']) || 1.30,
      rule: 'OU_15_U',
      score: 55,
      rationale: 'Oranlar kısıtlı olduğu için en dengeli gol tercihi seçildi.'
    };
  }
  const best = candidates[0] || fallbackPick;
  const alt = candidates.find(c => c.rule !== best.rule) || null;

  // Ağır Analiz Raporu Kartı Metinleri
  const leagueInfo = (hs && as)
    ? `${match.home}: ${hs.rank}. sıra (${hs.pts} puan, ${hs.wins}G-${hs.draws}B-${hs.losses}M, maç başı ${hs.gfAvg} atılan / ${hs.gaAvg} yenilen) · ${hs.need}. | ${match.away}: ${as.rank}. sıra (${as.pts} puan, ${as.wins}G-${as.draws}B-${as.losses}M, ${as.gfAvg}/${as.gaAvg} gol) · ${as.need}.`
    : `${match.country ? match.country + ' · ' : ''}${match.league} karşılaşması; oran dengesi ve güncel maç akışı üzerinden analiz edildi.`;

  const formInfo = (hf && af)
    ? `${match.home} son ${hf.games} maç: ${hf.series} (${hf.gfAvg} atılan / ${hf.gaAvg} yenilen, %${hf.over25Rate} 2.5 Üst, %${hf.bttsRate} KG Var) | ${match.away} son ${af.games} maç: ${af.series} (${af.gfAvg} atılan / ${af.gaAvg} yenilen, %${af.over25Rate} 2.5 Üst, %${af.bttsRate} KG Var).`
    : 'Son 5 maç detaylı formu bu lig için API tarafında sınırlı; oran hareketleri ve saha avantajı baz alındı.';

  const playerParts = [];
  if (deep?.homeLeaders?.length) playerParts.push(`${match.home} → ${deep.homeLeaders.join(', ')}`);
  if (deep?.awayLeaders?.length) playerParts.push(`${match.away} → ${deep.awayLeaders.join(', ')}`);
  if (deep?.formations?.home || deep?.formations?.away) {
    playerParts.push(`Dizilişler: ${match.home} (${deep.formations.home || '?'}) vs ${match.away} (${deep.formations.away || '?'})`);
  }
  const playerInfo = playerParts.length > 0
    ? playerParts.join(' | ')
    : 'Kilit oyuncu ve ilk 11 verileri maç saatine yakın netleşiyor.';

  let liveInfo = null;
  if (match.isLive && match.liveScore) {
    const xgRow = fsLive?.stats?.find(s => s.label.includes('xG'));
    const shotRow = fsLive?.stats?.find(s => s.label === 'İsabetli Şut');
    const extra = [
      xgRow ? `xG: ${xgRow.home}-${xgRow.away}` : null,
      shotRow ? `İsabetli Şut: ${shotRow.home}-${shotRow.away}` : null
    ].filter(Boolean).join(' · ');
    liveInfo = `Canlı skor ${match.liveScore.home}-${match.liveScore.away}${match.minute ? ` (${match.minute}')` : ''}${extra ? ' · ' + extra : ''}`;
  }

  const sameMatchCombo = buildSameMatchCombo(match, markets, deep, expectedGoals, riskMode, fsLive);
  const useMulti = betStyle === 'multi';

  return {
    matchId: 600000 + Number(match.iddaaCode || Math.floor(Math.random() * 90000)),
    iddaaCode: match.iddaaCode,
    home: match.home,
    away: match.away,
    league: match.country ? `${match.country} · ${match.league}` : match.league,
    time: match.isLive ? 'Canlı' : (match.time || ''),
    isMultiCombo: useMulti,
    pick: useMulti
      ? {
          label: sameMatchCombo.label,
          legs: sameMatchCombo.legs,
          odd: sameMatchCombo.estimatedOdd,
          isEstimated: true,
          rule: 'CUSTOM',
          confidence: Math.max(48, Math.min(88, best.score - (sameMatchCombo.legs.length === 3 ? 10 : 5)))
        }
      : {
          label: best.label,
          odd: best.odd,
          isEstimated: false,
          rule: best.rule,
          confidence: best.score
        },
    sameMatchCombo,
    alternative: alt ? { label: alt.label, odd: alt.odd, rule: alt.rule } : null,
    expectedGoals,
    analysis: {
      why: useMulti ? sameMatchCombo.why : best.rationale,
      leagueInfo,
      formInfo,
      playerInfo,
      liveInfo
    }
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  try {
    const dateStr = (req.query && req.query.date) || getBettingDateStr();

    // 1) GET ?mode=list -> Tahmin Builder için bugünün seçilebilir tüm maç listesi
    if (req.method === 'GET') {
      res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
      const [iddaaPre, iddaaLive, mkRes, espnRes, fsRes] = await Promise.all([
        fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=0&version=0', { headers: HDR }).then(r => r.json()).catch(() => null),
        fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0', { headers: HDR }).then(r => r.json()).catch(() => null),
        fetch(`https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports[]=Soccer&matchDate=${dateStr}`, { headers: HDR }).then(r => r.json()).catch(() => null),
        fetchEspnFallback(dateStr),
        fetchFlashscoreFeed()
      ]);

      const mkMatches = Object.values(mkRes?.data?.matches || {});
      const mkComps = mkRes?.data?.competitions || {};
      const espnEvents = espnRes.ok ? (espnRes.data?.events || []) : [];
      const fsEvents = fsRes.ok ? (fsRes.events || []) : [];

      const iddaaSet = new Set();
      for (const ev of (iddaaPre?.data?.events || [])) iddaaSet.add(Number(ev.i));
      for (const ev of (iddaaLive?.data?.events || [])) iddaaSet.add(Number(ev.i));

      const MAJOR_RX = /süper lig|premier lig|la liga|laliga|serie a|bundesliga|ligue 1|şampiyonlar|avrupa ligi|konferans|eredivisie|liga portugal|1\. lig/i;
      const list = [];

      for (const mk of mkMatches) {
        if (mk.state === 'post') continue; // Bitmiş maçlar seçilemesin
        const isLive = mk.state === 'live';
        const code = mk.iddaaCode ? Number(mk.iddaaCode) : Number(String(mk.id || '').replace(/\D/g, '').slice(-7)) || null;
        // Canlı maçlarda gol/VAR anında iddaa oranı geçici askıya alınsa bile maç Builder listesinde kalsın!
        if (!isLive && (!code || !iddaaSet.has(code))) continue;
        if (!code) continue;

        const comp = mkComps[mk.competitionId] || {};
        const league = comp.name || '';
        const country = comp.country?.name || '';
        const home = mk.homeTeam?.name || '';
        const away = mk.awayTeam?.name || '';
        if (!home || !away) continue;

        const d = new Date(mk.mstUtc + 3 * 3600 * 1000);
        const timeStr = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;

        const espnMatch = espnEvents.find(x => fuzzyMatch(home, x.homeTeam?.name) && fuzzyMatch(away, x.awayTeam?.name));
        const fsMatch = fsEvents.find(x => fuzzyMatch(home, x.home) && fuzzyMatch(away, x.away));

        list.push({
          iddaaCode: code,
          home,
          away,
          league,
          country,
          time: timeStr,
          isLive,
          liveScore: isLive ? { home: Number(mk.score?.home ?? 0), away: Number(mk.score?.away ?? 0) } : null,
          espnId: espnMatch?.espnId || null,
          espnLeague: espnMatch?.espnLeague || null,
          fsId: fsMatch?.fsId || null,
          isMajor: MAJOR_RX.test(league)
        });
      }

      // Canlı maçlar en üstte, sonra büyük ligler, sonra başlama saatine göre sırala
      list.sort((a, b) => {
        if (a.isLive !== b.isLive) return a.isLive ? -1 : 1;
        if (a.isMajor !== b.isMajor) return a.isMajor ? -1 : 1;
        return a.time.localeCompare(b.time);
      });

      return res.status(200).json({ ok: true, count: list.length, matches: list });
    }

    // 2) POST -> Seçilen maçlar için AĞIR ANALİZLİ KOMBİNE TAHMİN ÜRET
    if (req.method === 'POST') {
      res.setHeader('Cache-Control', 'no-store');
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const selected = Array.isArray(body.matches) ? body.matches.slice(0, 12) : [];
      const riskMode = ['banko', 'balanced', 'high'].includes(body.riskMode) ? body.riskMode : 'balanced';
      const betStyle = body.betStyle === 'multi' ? 'multi' : 'legal';

      if (selected.length === 0) {
        return res.status(200).json({ ok: false, error: 'Kombine üretmek için en az 1 maç seçmelisin.' });
      }

      const [learnedModel, iddaaPre, iddaaLive, mkLiveRes] = await Promise.all([
        getLearnedModel(false),
        fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=0&version=0', { headers: HDR }).then(r => r.json()).catch(() => null),
        fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0', { headers: HDR }).then(r => r.json()).catch(() => null),
        fetch(`https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports[]=Soccer&matchDate=${dateStr}`, { headers: HDR }).then(r => r.json()).catch(() => null)
      ]);

      const iddaaPreMap = new Map();
      const iddaaLiveMap = new Map();
      for (const ev of (iddaaPre?.data?.events || [])) iddaaPreMap.set(Number(ev.i), ev);
      for (const ev of (iddaaLive?.data?.events || [])) iddaaLiveMap.set(Number(ev.i), ev);
      const mkLiveByCode = new Map();
      for (const mk of Object.values(mkLiveRes?.data?.matches || {})) {
        if (mk.iddaaCode) mkLiveByCode.set(Number(mk.iddaaCode), mk);
      }

      // Her seçilen maç için güncel canlı durum/skor + canlı iddaa oranları + ESPN derin özet + canlıysa Flashscore xG paralel çek
      const results = await Promise.all(selected.map(async (rawM) => {
        const code = Number(rawM.iddaaCode);
        const liveEv = iddaaLiveMap.get(code);
        const preEv = iddaaPreMap.get(code);
        const mkNow = mkLiveByCode.get(code);

        // Maç şu an canlıysa (Mackolik veya iddaaLive'da canlıysa) kesinlikle canlı moduna geç ve ASLA maç öncesi (preEv) oranını kullanma!
        const actuallyLive = Boolean(rawM.isLive || liveEv || (mkNow && mkNow.state === 'live'));
        const m = {
          ...rawM,
          isLive: actuallyLive,
          liveScore: actuallyLive
            ? (mkNow ? { home: Number(mkNow.score?.home ?? 0), away: Number(mkNow.score?.away ?? 0) } : (rawM.liveScore || { home: 0, away: 0 }))
            : null
        };

        const markets = actuallyLive
          ? (liveEv ? extractAllMarkets(liveEv.m, true) : { ms: {}, cs: {}, ou: {}, kg: {}, combo: {}, teamGoals: {} })
          : (preEv ? extractAllMarkets(preEv.m, false) : { ms: {}, cs: {}, ou: {}, kg: {}, combo: {}, teamGoals: {} });

        const [espnSum, leagueEntries, fsLive] = await Promise.all([
          (m.espnId && m.espnLeague)
            ? fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(m.espnLeague)}/summary?event=${encodeURIComponent(m.espnId)}`, { headers: HDR }).then(r => r.ok ? r.json() : null).catch(() => null)
            : Promise.resolve(null),
          m.espnLeague ? fetchLeagueStandings(m.espnLeague) : Promise.resolve([]),
          (m.isLive && m.fsId)
            ? fetchFlashscoreMatchStats(m.fsId).then(r => r.ok ? r.data : null).catch(() => null)
            : Promise.resolve(null)
        ]);

        const deep = parseEspnDeepContext(espnSum, leagueEntries, m.home, m.away);
        return buildDeepPickForMatch(m, markets, deep, fsLive, riskMode, betStyle, learnedModel);
      }));

      const totalOdd = Number(results.reduce((acc, r) => acc * (r.pick.odd || 1), 1).toFixed(2));
      const avgConf = Math.round(results.reduce((s, r) => s + r.pick.confidence, 0) / results.length);
      const comboScore = Math.max(25, Math.min(95, avgConf - Math.max(0, (results.length - 3) * 3)));

      const modeLabel = riskMode === 'banko' ? 'Banko (Güvenli)' : riskMode === 'high' ? 'Yüksek Oran' : 'Dengeli';
      const styleLabel = betStyle === 'multi' ? 'Aynı Maç Kombine (2–3 Tercih)' : 'Yasal Bülten (Tek Tercih)';

      return res.status(200).json({
        ok: true,
        riskMode,
        betStyle,
        modeLabel,
        styleLabel,
        totalOdd,
        comboScore,
        payout100: Number((totalOdd * 100).toFixed(2)),
        summary: `Seçtiğin ${results.length} maç için ${styleLabel} · ${modeLabel} stratejiyle lig durumu, puan ihtiyacı, son 5 maç formu ve oyuncu verileri taranarak en mantıklı kombine oluşturuldu.${betStyle === 'multi' ? ' (Aynı maç kombine oranları yurt dışı piyasasına göre tahmini hesaplanmıştır.)' : ''}`,
        items: results
      });
    }

    return res.status(405).json({ ok: false });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Tahmin Builder hatası' });
  }
};
