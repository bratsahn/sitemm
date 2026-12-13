// 7/24 Derin Analizli Otomatik Bülten & Canlı Maç Tarayıcı
// iddaa.com + Mackolik + ESPN Puan Durumu & Gol Ortalamaları

const ALLOWED_COUNTRY_LEAGUES = [
  { country: 'türkiye', kw: 'süper lig', weight: 100, espn: 'tur.1' },
  { country: 'türkiye', kw: '1. lig', weight: 92, espn: null },
  { country: 'ingiltere', kw: 'premier lig', weight: 100, espn: 'eng.1' },
  { country: 'ingiltere', kw: 'championship', weight: 88, espn: 'eng.2' },
  { country: 'ispanya', kw: 'la liga', weight: 98, espn: 'esp.1' },
  { country: 'ispanya', kw: 'laliga', weight: 98, espn: 'esp.1' },
  { country: 'italya', kw: 'serie a', weight: 98, espn: 'ita.1' },
  { country: 'almanya', kw: 'bundesliga', weight: 98, espn: 'ger.1' },
  { country: 'almanya', kw: '2. bundesliga', weight: 86, espn: 'ger.2' },
  { country: 'fransa', kw: 'ligue 1', weight: 96, espn: 'fra.1' },
  { country: 'portekiz', kw: 'premier lig', weight: 88, espn: 'por.1' },
  { country: 'portekiz', kw: 'liga portugal', weight: 88, espn: 'por.1' },
  { country: 'hollanda', kw: 'eredivisie', weight: 90, espn: 'ned.1' },
  { country: 'belçika', kw: 'pro', weight: 84, espn: 'bel.1' },
  { country: 'belçika', kw: '1. lig', weight: 84, espn: 'bel.1' },
  { country: 'iskoçya', kw: 'premiership', weight: 82, espn: 'sco.1' },
  { country: 'avusturya', kw: 'bundesliga', weight: 84, espn: 'aut.1' },
  { country: 'isviçre', kw: 'süper lig', weight: 82, espn: 'sui.1' },
  { country: 'yunanistan', kw: 'süper lig', weight: 82, espn: 'gre.1' },
  { country: 'suudi arabistan', kw: 'pro', weight: 82, espn: null },
  { country: 'brezilya', kw: 'serie a', weight: 86, espn: 'bra.1' },
  { country: 'arjantin', kw: 'primera', weight: 84, espn: 'arg.1' },
  { country: 'meksika', kw: 'liga mx', weight: 82, espn: 'mex.1' },
  { country: 'japonya', kw: 'j1', weight: 82, espn: null },
  { country: 'güney kore', kw: 'k', weight: 80, espn: null },
  { country: 'avustralya', kw: 'a-lig', weight: 82, espn: 'aus.1' },
  { country: 'avrupa', kw: 'şampiyonlar', weight: 100, espn: null },
  { country: 'avrupa', kw: 'avrupa ligi', weight: 96, espn: null },
  { country: 'avrupa', kw: 'konferans', weight: 92, espn: null }
];

const STANDINGS_SLUGS = ['tur.1', 'eng.1', 'ger.1', 'esp.1', 'ita.1', 'fra.1', 'por.1', 'ned.1', 'bel.1', 'sco.1', 'ger.2'];

const BLOCKED_KEYWORDS = [
  'kadın', 'women', 'u17', 'u18', 'u19', 'u20', 'u21', 'u23', 'rezerv', 'reserve',
  'genç', 'youth', 'amatör', 'bölgesel', '3. lig', '3.lig', '2. lig', '2.lig', '4. lig', '4.lig',
  'rfef', 'liga 2', 'liga 3', 'primera b', 'nacional b', 'oberliga', 'regionalliga', 'serie c', 'serie d'
];

const BLOCKED_COUNTRIES = [
  'ruanda', 'angola', 'tayvan', 'burundi', 'etiyopya', 'tanzanya', 'kenya', 'uganda',
  'lüksemburg', 'andorra', 'san marino', 'cebelitarık', 'faroe', 'malta', 'bahreyn',
  'umman', 'kuveyt', 'bangladeş', 'myanmar', 'kamboçya', 'nikaragua', 'jamaika', 'haiti'
];

function isBlockedLeague(compName, countryName) {
  const n = (compName || '').toLowerCase();
  const c = (countryName || '').toLowerCase();
  if (BLOCKED_KEYWORDS.some(bk => n.includes(bk))) return true;
  if (BLOCKED_COUNTRIES.some(bc => c.includes(bc))) return true;
  return false;
}

function getIstanbulDateStr() {
  // Bülten günü 03:00 İstanbul'da (UTC 00:00) yenilenir — 23:00 Şampiyonlar Ligi maçları bitmeden sıfırlanmaz!
  return new Date().toISOString().slice(0, 10);
}

function formatIstanbulTime(unixSec) {
  const d = new Date(Number(unixSec) * 1000 + 3 * 60 * 60 * 1000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function normTokens(s) {
  const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','sportif','spor','united','city','town','real']);
  return (s || '')
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP.has(w));
}

function teamMatchFuzzy(a, b) {
  const ta = normTokens(a);
  const tb = normTokens(b);
  if (!ta.length || !tb.length) return false;
  return ta.some(wa => tb.some(wb => wa === wb || (wa.length >= 4 && wb.includes(wa)) || (wb.length >= 4 && wa.includes(wb))));
}

let standingsCache = { ts: 0, map: null };

async function fetchStandingsMap() {
  // 6 saat önbellek — puan durumu her dakika değişmez, 11 ESPN isteğini tekrar tekrar atmaz
  if (standingsCache.map && Date.now() - standingsCache.ts < 6 * 3600 * 1000) {
    return standingsCache.map;
  }
  const map = {};
  await Promise.all(STANDINGS_SLUGS.map(async (slug) => {
    try {
      const r = await fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${slug}/standings`, {
        headers: { 'User-Agent': 'Mozilla/5.0' }
      });
      if (!r.ok) return;
      const j = await r.json();
      const entries = j.children?.[0]?.standings?.entries || [];
      const totalTeams = entries.length;
      map[slug] = entries.map(e => {
        const get = n => Number((e.stats || []).find(s => s.name === n)?.value ?? 0);
        const gp = Math.max(1, get('gamesPlayed'));
        return {
          name: e.team?.displayName || e.team?.name || '',
          rank: get('rank'),
          totalTeams,
          points: get('points'),
          gp,
          wins: get('wins'),
          draws: get('ties'),
          losses: get('losses'),
          gf: get('pointsFor'),
          ga: get('pointsAgainst'),
          gd: get('pointDifferential'),
          gfAvg: Number((get('pointsFor') / gp).toFixed(2)),
          gaAvg: Number((get('pointsAgainst') / gp).toFixed(2))
        };
      });
    } catch {}
  }));
  if (Object.keys(map).length > 0) standingsCache = { ts: Date.now(), map };
  return map;
}

function findLeagueMeta(leagueName, countryName) {
  const n = (leagueName || '').toLowerCase();
  const c = (countryName || '').toLowerCase();
  if (!n) return { weight: 0, espn: null };
  for (const bk of BLOCKED_KEYWORDS) {
    if (n.includes(bk)) return { weight: 0, espn: null };
  }
  for (const item of ALLOWED_COUNTRY_LEAGUES) {
    if (c.includes(item.country) && n.includes(item.kw)) {
      return { weight: item.weight, espn: item.espn };
    }
  }
  return { weight: 0, espn: null };
}

function detectLeagueKey(leagueName, countryName) {
  const n = (leagueName || '').toLowerCase();
  const c = (countryName || '').toLowerCase();
  if (c.includes('türkiye') && n.includes('süper lig')) return 'superlig';
  if (c.includes('türkiye') && n.includes('1. lig')) return '1lig';
  if (c.includes('ingiltere') && n.includes('premier')) return 'pl';
  if (c.includes('fransa') && n.includes('ligue 1')) return 'ligue1';
  if (c.includes('italya') && n.includes('serie a')) return 'seriea';
  if (c.includes('ispanya') && (n.includes('la liga') || n.includes('laliga'))) return 'laliga';
  if (c.includes('portekiz') && (n.includes('premier') || n.includes('liga portugal'))) return 'portugal';
  return 'dunya';
}

function extractOdds(markets) {
  const ms = {}, ou = {}, kg = {}, cs = {}, combo = {}, teamGoals = {};
  for (const m of (markets || [])) {
    const outcomes = m.o || [];
    const getVal = (name) => {
      const f = outcomes.find(x => String(x.n) === name);
      return f && Number(f.odd) > 1.01 ? Number(f.odd) : null;
    };
    if (m.t === 1 && m.st === 1) { ms['1'] = getVal('1'); ms['0'] = getVal('0'); ms['2'] = getVal('2'); }
    if (m.t === 2 && m.st === 101 && (m.sov === '1.5' || m.sov === '2.5' || m.sov === '3.5')) {
      if (getVal('Alt')) ou[`${m.sov}A`] = getVal('Alt');
      if (getVal('Üst')) ou[`${m.sov}Ü`] = getVal('Üst');
    }
    if (m.t === 2 && m.st === 2) {
      if (getVal('1-0')) cs['1-0'] = getVal('1-0');
      if (getVal('1-2')) cs['1-2'] = getVal('1-2');
      if (getVal('0-2')) cs['0-2'] = getVal('0-2');
    }
    if ((m.st === 89 || m.st === 131) && getVal('Var') && getVal('Yok')) {
      kg['Var'] = getVal('Var'); kg['Yok'] = getVal('Yok');
    }
    if (m.t === 2 && m.st === 7 && (m.sov === '1.5' || m.sov === '2.5')) {
      if (getVal('1 ve Üst')) combo[`1&${m.sov}Ü`] = getVal('1 ve Üst');
      if (getVal('2 ve Üst')) combo[`2&${m.sov}Ü`] = getVal('2 ve Üst');
    }
    if (m.t === 2 && m.st === 60 && m.sov === '1.5' && getVal('Üst')) teamGoals['Ev 1.5Ü'] = getVal('Üst');
    if (m.t === 2 && m.st === 61 && m.sov === '1.5' && getVal('Üst')) teamGoals['Dep 1.5Ü'] = getVal('Üst');
  }
  return { ms, ou, kg, cs, combo, teamGoals };
}

function extractLiveOdds(markets) {
  const ms = {}, ou = {}, kg = {};
  for (const m of (markets || [])) {
    const outcomes = m.o || [];
    const getVal = (name) => {
      const f = outcomes.find(x => String(x.n) === name);
      return f && Number(f.odd) > 1.05 ? Number(f.odd) : null;
    };
    if (m.st === 4) { ms['1'] = getVal('1'); ms['0'] = getVal('0'); ms['2'] = getVal('2'); }
    if (m.st === 14 && (m.sov === '1.5' || m.sov === '2.5' || m.sov === '3.5' || m.sov === '4.5')) {
      if (getVal('Alt')) ou[`${m.sov}A`] = getVal('Alt');
      if (getVal('Üst')) ou[`${m.sov}Ü`] = getVal('Üst');
    }
    if (m.st === 131 && getVal('Var') && getVal('Yok')) {
      kg['Var'] = getVal('Var'); kg['Yok'] = getVal('Yok');
    }
  }
  return { ms, ou, kg };
}

function buildDeepContextText(home, away, hSt, aSt) {
  if (!hSt || !aSt) return { standingsStr: null, urgencyNote: '' };
  const standingsStr = `${home} ${hSt.rank}. (${hSt.points}p, ${hSt.gf}A/${hSt.ga}Y) — ${away} ${aSt.rank}. (${aSt.points}p, ${aSt.gf}A/${aSt.ga}Y)`;
  const notes = [];
  if (hSt.rank <= 4) notes.push(`${home} zirve/Avrupa yarışı için mutlak puan arıyor`);
  else if (hSt.rank >= hSt.totalTeams - 3) notes.push(`${home} düşme hattı baskısında`);
  if (aSt.rank <= 4) notes.push(`${away} üst sıra takibinde`);
  else if (aSt.rank >= aSt.totalTeams - 3) notes.push(`${away} alt sıralardan kurtulma mücadelesinde`);
  const avgTotal = Number((hSt.gfAvg + hSt.gaAvg + aSt.gfAvg + aSt.gaAvg) / 2).toFixed(1);
  notes.push(`maç başı gol ortalaması ~${avgTotal}`);
  return { standingsStr, urgencyNote: notes.join('; ') + '.' };
}

function buildSmartPicksAndComment(home, away, leagueName, odds, hSt, aSt) {
  const { ms, ou, kg, combo, teamGoals } = odds;
  const picks = [];
  let score = 0;
  let comment = '';
  const { standingsStr, urgencyNote } = buildDeepContextText(home, away, hSt, aSt);

  const m1 = ms['1'], m2 = ms['2'];
  const u25 = ou['2.5Ü'], a25 = ou['2.5A'];
  const kgv = kg['Var'], kgy = kg['Yok'];

  // Puan durumu bonusu: sıralama farkı netse güven puanı artar
  const rankDiff = (hSt && aSt) ? (aSt.rank - hSt.rank) : 0; // pozitifse ev sahibi daha üstte

  if (m1 && m1 >= 1.28 && m1 <= 1.75) {
    score += 36 + (rankDiff >= 4 ? 10 : 0);
    if (combo['1&1.5Ü'] && combo['1&1.5Ü'] >= 1.38 && combo['1&1.5Ü'] <= 2.10) {
      picks.push({ label: 'MS 1 ve 1.5 Üst', odd: combo['1&1.5Ü'], rule: 'MS1_15U', primary: true });
      picks.push({ label: 'MS 1', odd: m1, rule: 'MS_1', primary: false });
      score += 15;
    } else {
      picks.push({ label: 'MS 1', odd: m1, rule: 'MS_1', primary: true });
      if (teamGoals['Ev 1.5Ü'] && teamGoals['Ev 1.5Ü'] <= 1.85) {
        picks.push({ label: 'Ev 1.5 Üst', odd: teamGoals['Ev 1.5Ü'], rule: 'EV_15_U', primary: false });
      }
    }
    if (u25 && u25 <= 1.60) picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: false });
    comment = `${home} evinde net favori (${m1.toFixed(2)}). ${urgencyNote || `${leagueName} sahnesinde iç saha baskısıyla galibiyete yakın.`}`;
  } else if (m2 && m2 >= 1.28 && m2 <= 1.80) {
    score += 35 + (rankDiff <= -4 ? 10 : 0);
    if (combo['2&1.5Ü'] && combo['2&1.5Ü'] >= 1.40 && combo['2&1.5Ü'] <= 2.15) {
      picks.push({ label: 'MS 2 ve 1.5 Üst', odd: combo['2&1.5Ü'], rule: 'MS2_15U', primary: true });
      picks.push({ label: 'MS 2', odd: m2, rule: 'MS_2', primary: false });
      score += 15;
    } else {
      picks.push({ label: 'MS 2', odd: m2, rule: 'MS_2', primary: true });
      if (teamGoals['Dep 1.5Ü'] && teamGoals['Dep 1.5Ü'] <= 1.85) {
        picks.push({ label: 'Dep 1.5 Üst', odd: teamGoals['Dep 1.5Ü'], rule: 'DEP_15_U', primary: false });
      }
    }
    if (u25 && u25 <= 1.60) picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: false });
    comment = `${away} deplasmanda olmasına rağmen belirgin güç üstünlüğüyle öne çıkıyor (${m2.toFixed(2)}). ${urgencyNote}`;
  } else if (u25 && u25 <= 1.58) {
    score += 34;
    if (kgv && kgv >= 1.35 && kgv <= 1.62 && u25 < 1.42) {
      picks.push({ label: 'KG Var', odd: kgv, rule: 'KG_VAR', primary: true });
      picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: false });
      score += 14;
      comment = `İki hücum odaklı ekibin karşılaşmasında karşılıklı gol (${kgv.toFixed(2)}) ve 2.5 üst (${u25.toFixed(2)}) güçlü. ${urgencyNote}`;
    } else {
      picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: true });
      if (kgv && kgv >= 1.30 && kgv <= 1.68) {
        picks.push({ label: 'KG Var', odd: kgv, rule: 'KG_VAR', primary: false });
      }
      comment = `Günün gol beklentisi en yüksek eşleşmelerinden; 2.5 üst (${u25.toFixed(2)}) değer olarak öne çıkıyor. ${urgencyNote}`;
    }
  } else if ((m1 && m1 < 1.28) || (m2 && m2 < 1.28)) {
    const isHome = Boolean(m1 && m1 < 1.28);
    const fav = isHome ? home : away;
    const comboKey = isHome ? '1&2.5Ü' : '2&2.5Ü';
    const comboRule = isHome ? 'MS1_25U' : 'MS2_25U';
    if (combo[comboKey] && combo[comboKey] >= 1.32 && combo[comboKey] <= 2.05) {
      score += 38;
      picks.push({ label: `${isHome ? 'MS 1' : 'MS 2'} ve 2.5 Üst`, odd: combo[comboKey], rule: comboRule, primary: true });
      comment = `${fav} ağır favori; düz oran düşük olduğu için gollü galibiyet tercihi çok daha değerli. ${urgencyNote}`;
    } else if (u25 && u25 <= 1.45) {
      score += 35;
      picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: true });
      comment = `${fav} maçı domine edip farklı skor üretmeye yakın; 2.5 üst (${u25.toFixed(2)}) öne çıkıyor. ${urgencyNote}`;
    }
  } else if (a25 && a25 <= 1.58) {
    score += 26;
    picks.push({ label: '2.5 Alt', odd: a25, rule: 'OU_25_A', primary: true });
    if (kgy && kgy <= 1.75) picks.push({ label: 'KG Yok', odd: kgy, rule: 'KG_YOK', primary: false });
    comment = `Düşük tempolu ve kontrollü geçmeye aday mücadelede 2.5 alt (${a25.toFixed(2)}) mantıklı. ${urgencyNote}`;
  }

  return { picks: picks.slice(0, 3), score, comment, standingsStr };
}

function buildLivePicksAndComment(home, away, leagueName, mk, odds) {
  const h = Number(mk.score?.home ?? 0);
  const a = Number(mk.score?.away ?? 0);
  const total = h + a;
  const picks = [];
  let score = 0;
  let comment = '';

  const { ms, ou, kg } = odds;
  const m1 = ms['1'], m2 = ms['2'];

  if (m1 && m1 >= 1.28 && m1 <= 1.82) {
    picks.push({ label: 'MS 1', odd: m1, rule: 'MS_1', primary: true, isLivePick: true });
    score += 38;
    comment = `Canlı akışta ${home} (${h}-${a}) baskıyı artırdı; ev sahibi galibiyeti (${m1.toFixed(2)}) öne çıkıyor.`;
  } else if (m2 && m2 >= 1.28 && m2 <= 1.82) {
    picks.push({ label: 'MS 2', odd: m2, rule: 'MS_2', primary: true, isLivePick: true });
    score += 38;
    comment = `Canlı akışta ${away} (${h}-${a}) oyunun hakimi; deplasman galibiyeti (${m2.toFixed(2)}) güçlü seçenek.`;
  }

  if (total === 0 && ou['1.5Ü'] && ou['1.5Ü'] >= 1.28 && ou['1.5Ü'] <= 2.15) {
    picks.push({ label: '1.5 Üst', odd: ou['1.5Ü'], rule: 'OU_15_U', primary: picks.length === 0, isLivePick: true });
    score += 40;
    if (!comment) comment = `${home} - ${away} 0-0 devam ediyor; canlı oranlar en az 2 gol çıkacağını işaret ediyor (1.5 Üst: ${ou['1.5Ü'].toFixed(2)}).`;
  } else if (total <= 1 && ou['2.5Ü'] && ou['2.5Ü'] >= 1.30 && ou['2.5Ü'] <= 2.10) {
    picks.push({ label: '2.5 Üst', odd: ou['2.5Ü'], rule: 'OU_25_U', primary: picks.length === 0, isLivePick: true });
    score += 42;
    if (!comment) comment = `Canlı skoru ${h}-${a} olan maçta tempo yüksek; 2.5 üst (${ou['2.5Ü'].toFixed(2)}) öne çıkıyor.`;
  } else if (total <= 2 && ou['3.5Ü'] && ou['3.5Ü'] >= 1.40 && ou['3.5Ü'] <= 2.10) {
    picks.push({ label: '3.5 Üst', odd: ou['3.5Ü'], rule: 'OU_35_U', primary: picks.length === 0, isLivePick: true });
    score += 38;
    if (!comment) comment = `${home} - ${away} (${h}-${a}) maçında gollü akış sürüyor; 3.5 üst (${ou['3.5Ü'].toFixed(2)}) değerlendirilebilir.`;
  }

  if (!(h > 0 && a > 0) && kg['Var'] && kg['Var'] >= 1.25 && kg['Var'] <= 1.95) {
    picks.push({ label: 'KG Var', odd: kg['Var'], rule: 'KG_VAR', primary: picks.length === 0, isLivePick: true });
    score += 28;
    if (!comment) comment = `${home} - ${away} (${h}-${a}) maçında karşılıklı gol ihtimali canlıda güçlü (KG Var: ${kg['Var'].toFixed(2)}).`;
  }

  return { picks: picks.slice(0, 3), score, comment };
}

function buildAutoCoupons(preMatches) {
  const bankoLegs = [], yuksekLegs = [], karisikLegs = [];
  for (const m of preMatches) {
    const p = m.picks[0];
    if (!p) continue;
    const leg = { matchId: m.id, label: p.label, odd: p.odd, rule: p.rule };
    if (p.odd >= 1.20 && p.odd <= 1.62 && bankoLegs.length < 5) bankoLegs.push(leg);
    if (p.odd >= 1.63 && yuksekLegs.length < 4) yuksekLegs.push(leg);
  }
  if (yuksekLegs.length < 3) {
    const used = new Set(yuksekLegs.map(l => l.matchId));
    for (const m of preMatches) {
      if (used.has(m.id)) continue;
      const alt = m.picks.find(p => p.odd >= 1.58) || m.picks[0];
      if (alt && yuksekLegs.length < 4) { yuksekLegs.push({ matchId: m.id, label: alt.label, odd: alt.odd, rule: alt.rule }); used.add(m.id); }
    }
  }
  const seenRules = new Set(), usedK = new Set();
  for (const m of preMatches) {
    for (const p of m.picks) {
      if (usedK.has(m.id)) break;
      if (!seenRules.has(p.rule) && p.odd >= 1.25 && p.odd <= 2.15 && karisikLegs.length < 5) {
        karisikLegs.push({ matchId: m.id, label: p.label, odd: p.odd, rule: p.rule });
        seenRules.add(p.rule); usedK.add(m.id);
      }
    }
  }
  return [
    { id: 'banko', name: 'Banko kuponu', legs: bankoLegs },
    { id: 'yuksek', name: 'Yüksek oran kuponu', legs: yuksekLegs },
    { id: 'karisik', name: 'Karışık kupon', legs: karisikLegs }
  ];
}

const { isPersistentConfigured, getDayStore, saveDayStore } = require('../lib/store');
const { getLearnedModel, getLearnedScoreBoost } = require('../lib/learner');

module.exports = async function handler(req, res) {
  try {
    const dateStr = (req.query && req.query.date) || getIstanbulDateStr();
    const readonly = req.query && req.query.readonly === '1';
    res.setHeader('Cache-Control', readonly ? 's-maxage=300, stale-while-revalidate=600' : 's-maxage=120, stale-while-revalidate=120');
    res.setHeader('Access-Control-Allow-Origin', '*');

    // Geçmiş gün ("Dün raporu") için sadece depodan oku, yeni tarama yapma
    if (readonly) {
      const archived = await getDayStore(dateStr);
      return res.status(200).json({
        ok: true,
        date: dateStr,
        persistent: isPersistentConfigured(),
        matches: archived.matches || [],
        autoCoupons: archived.autoCoupons || []
      });
    }

    const hdr = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json',
      'Referer': 'https://www.mackolik.com/'
    };

    const [savedDay, learnedModel, iddaaPreRes, iddaaLiveRes, mkRes, standingsMap] = await Promise.all([
      getDayStore(dateStr),
      getLearnedModel(true),
      fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=0&version=0', { headers: hdr }).then(r => r.json()).catch(() => null),
      fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0', { headers: hdr }).then(r => r.json()).catch(() => null),
      fetch(`https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports[]=Soccer&matchDate=${dateStr}`, { headers: hdr }).then(r => r.json()).catch(() => null),
      fetchStandingsMap()
    ]);

    const iddaaEvents = iddaaPreRes?.data?.events || [];
    const iddaaLiveEvents = iddaaLiveRes?.data?.events || [];
    const mkMatches = Object.values(mkRes?.data?.matches || {});
    const mkComps = mkRes?.data?.competitions || {};

    const mkByIddaaCode = new Map();
    for (const m of mkMatches) if (m.iddaaCode) mkByIddaaCode.set(Number(m.iddaaCode), m);

    // 1) CANLI OYNANAN TÜM DÜNYA MAÇLARINDAN MANTIKLI CANLI TAHMİNLER
    // (Önceden tahmin verdiğimiz maçlara bağlı değil — herhangi bir profesyonel maçtan!)
    const liveCandidates = [];
    for (const ev of iddaaLiveEvents) {
      const mk = mkByIddaaCode.get(Number(ev.i));
      if (!mk || mk.state !== 'live') continue;
      const compName = mkComps[mk.competitionId]?.name || '';
      const countryName = mkComps[mk.competitionId]?.country?.name || '';
      if (isBlockedLeague(compName, countryName)) continue;

      const meta = findLeagueMeta(compName, countryName);
      const lw = meta.weight > 0 ? meta.weight : 60; // Kaliteli profesyonel dünya ligleri canlıya dahil!

      const isHT = mk.substate === 'halfTime' || mk.statusBoxContent === 'İY';
      let liveMin = isHT ? 45 : null;
      if (liveMin === null && mk.periodStart) {
        const elapsed = Math.floor((Date.now() - Number(mk.periodStart)) / 60000);
        liveMin = (Number(mk.periodId) === 2 ? 45 : 0) + Math.max(0, elapsed);
      }
      if (liveMin !== null && (liveMin < 8 || liveMin > 76)) continue;

      const liveOdds = extractLiveOdds(ev.m);
      const homeName = mk.homeTeam?.name || ev.hn;
      const awayName = mk.awayTeam?.name || ev.an;
      const { picks, score, comment } = buildLivePicksAndComment(homeName, awayName, compName, mk, liveOdds);
      if (picks.length === 0) continue;

      // Öğrenen model kalibrasyonu: geçmişte tutturma oranı yüksek piyasaları öne al, zayıf olanları ele
      const primaryLive = picks.find(p => p.primary) || picks[0];
      const liveRuleStat = learnedModel?.ruleWeights?.[primaryLive.rule];
      if (liveRuleStat && liveRuleStat.t >= 8 && liveRuleStat.rate < 40) continue;
      const learnedAdj = getLearnedScoreBoost(learnedModel, primaryLive.rule, primaryLive.odd, compName);
      const calibratedLiveScore = score + learnedAdj;
      if (calibratedLiveScore < 41) continue;

      liveCandidates.push({
        _score: lw + calibratedLiveScore,
        id: 200000 + Number(ev.i),
        iddaaCode: Number(ev.i),
        league: `${countryName ? countryName + ' · ' : ''}${compName}`,
        leagueKey: 'canli_only',
        isLiveOnly: true,
        country: countryName,
        time: 'Canlı',
        home: homeName,
        away: awayName,
        aliasesHome: [homeName.toLowerCase(), (ev.hn || '').toLowerCase()].filter(Boolean),
        aliasesAway: [awayName.toLowerCase(), (ev.an || '').toLowerCase()].filter(Boolean),
        standings: `${countryName} ${compName} · Canlı tahmin (${liveMin ? liveMin + "'" : 'Canlı'})`,
        injuries: comment,
        comment,
        trap: false,
        autoPicked: true,
        featured: 'Canlı tahmin',
        odds: {
          ms: liveOdds.ms, cs: null,
          ou: Object.keys(liveOdds.ou).length ? liveOdds.ou : null,
          kg: Object.keys(liveOdds.kg).length ? liveOdds.kg : null,
          iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
        },
        picks
      });
    }

    liveCandidates.sort((a, b) => b._score - a._score);
    const selectedLive = liveCandidates;
    selectedLive.forEach(x => delete x._score);

    // 2) MAÇ ÖNCESİ SEÇİLİ BÜLTEN (Puan durumu + gol ortalaması + oran analizi)
    const candidates = [];
    for (const ev of iddaaEvents) {
      const mk = mkByIddaaCode.get(Number(ev.i));
      if (!mk) continue;
      const compName = mkComps[mk.competitionId]?.name || '';
      const countryName = mkComps[mk.competitionId]?.country?.name || '';
      const meta = findLeagueMeta(compName, countryName);
      if (meta.weight === 0) continue;

      const odds = extractOdds(ev.m);
      if (!odds.ms['1'] && !odds.ou['2.5Ü']) continue;

      const homeName = mk.homeTeam?.name || ev.hn;
      const awayName = mk.awayTeam?.name || ev.an;

      // ESPN puan durumu eşleştirmesi
      let hSt = null, aSt = null;
      if (meta.espn && standingsMap[meta.espn]) {
        const table = standingsMap[meta.espn];
        hSt = table.find(t => teamMatchFuzzy(t.name, homeName)) || null;
        aSt = table.find(t => teamMatchFuzzy(t.name, awayName)) || null;
      }

      const { picks, score, comment, standingsStr } = buildSmartPicksAndComment(homeName, awayName, compName, odds, hSt, aSt);
      if (picks.length === 0) continue;

      const primaryPre = picks.find(p => p.primary) || picks[0];
      const preRuleStat = learnedModel?.ruleWeights?.[primaryPre.rule];
      if (preRuleStat && preRuleStat.t >= 8 && preRuleStat.rate < 40) continue;
      const preAdj = getLearnedScoreBoost(learnedModel, primaryPre.rule, primaryPre.odd, compName);
      const calibratedPreScore = score + preAdj;
      if (calibratedPreScore < 37) continue;

      const leagueKey = detectLeagueKey(compName, countryName);
      candidates.push({
        _score: meta.weight + calibratedPreScore,
        id: 100000 + Number(ev.i),
        iddaaCode: Number(ev.i),
        league: compName,
        leagueKey,
        isAutoBulletin: true,
        isLiveOnly: false,
        country: countryName,
        time: formatIstanbulTime(ev.d),
        home: homeName,
        away: awayName,
        aliasesHome: [homeName.toLowerCase(), (ev.hn || '').toLowerCase()].filter(Boolean),
        aliasesAway: [awayName.toLowerCase(), (ev.an || '').toLowerCase()].filter(Boolean),
        standings: standingsStr || `${countryName} ${compName} · Seçili bülten analizi`,
        injuries: comment,
        comment,
        trap: false,
        autoPicked: true,
        featured: 'Seçili bülten',
        odds: {
          ms: odds.ms,
          cs: Object.keys(odds.cs).length ? odds.cs : null,
          ou: Object.keys(odds.ou).length ? odds.ou : null,
          kg: Object.keys(odds.kg).length ? odds.kg : null,
          iy: null, handikap: null,
          combo: Object.keys(odds.combo).length ? odds.combo : null,
          teamGoals: Object.keys(odds.teamGoals).length ? odds.teamGoals : null,
          iyms: null, korner: null, kart: null
        },
        picks
      });
    }

    candidates.sort((a, b) => b._score - a._score);
    const selectedPre = candidates.sort((a, b) => a.time.localeCompare(b.time));
    selectedPre.forEach(x => delete x._score);

    // Gün içi TÜM tahminleri merkezi depoda birleştir; dünden sızan veya amatör/engelli lig maçlarını otomatik temizle!
    const forceRefresh = req.query && req.query.refresh === '1';
    const rawSaved = Array.isArray(savedDay?.matches) ? savedDay.matches : [];
    const mergedMatches = [];
    let storeChanged = false;

    for (const sm of rawSaved) {
      // Bugünün Mackolik takviminde hiç olmayan (dünden sızmış) maçları otomatik çıkar!
      if (mkMatches.length >= 20 && sm.iddaaCode && !mkByIddaaCode.has(Number(sm.iddaaCode))) {
        storeChanged = true;
        continue;
      }
      // Engelli/amatör lig canlı tahminlerini temizle
      if (sm.isLiveOnly && isBlockedLeague(sm.league, sm.country)) {
        storeChanged = true;
        continue;
      }
      // refresh=1 istendiyse henüz başlamamış maç öncesi tahminleri yeni algoritma ile tazele
      if (forceRefresh && !sm.isLiveOnly) {
        const mk = sm.iddaaCode ? mkByIddaaCode.get(Number(sm.iddaaCode)) : null;
        if (mk && mk.state === 'pre') {
          storeChanged = true;
          continue;
        }
      }
      mergedMatches.push(sm);
    }

    const existingIds = new Set(mergedMatches.map(m => m.id));

    for (const m of [...selectedLive, ...selectedPre]) {
      if (!existingIds.has(m.id)) {
        mergedMatches.push(m);
        existingIds.add(m.id);
        storeChanged = true;
      }
    }

    const allLive = mergedMatches.filter(m => m.isLiveOnly);
    const allPre = mergedMatches.filter(m => !m.isLiveOnly).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const orderedMatches = [...allLive, ...allPre];

    let autoCoupons = (!forceRefresh && Array.isArray(savedDay?.autoCoupons) && savedDay.autoCoupons.length > 0)
      ? savedDay.autoCoupons
      : buildAutoCoupons(allPre);

    if ((forceRefresh || !savedDay?.autoCoupons || savedDay.autoCoupons.length === 0) && autoCoupons.some(c => c.legs.length > 0)) {
      storeChanged = true;
    }

    if (storeChanged) {
      await saveDayStore(dateStr, { matches: orderedMatches, autoCoupons });
    }

    return res.status(200).json({
      ok: true,
      date: dateStr,
      persistent: isPersistentConfigured(),
      scannedTotal: iddaaEvents.length + iddaaLiveEvents.length,
      liveScanned: iddaaLiveEvents.length,
      liveSelected: allLive.length,
      preSelected: allPre.length,
      selectedCount: orderedMatches.length,
      liveMatches: allLive,
      preMatches: allPre,
      matches: orderedMatches,
      autoCoupons
    });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Bülten tarama hatası', liveMatches: [], preMatches: [], matches: [] });
  }
};
