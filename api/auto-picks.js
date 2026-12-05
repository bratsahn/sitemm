// 7/24 Otomatik Bülten Tarayıcı (iddaa.com + Mackolik)
// Her gün Türkiye saatine göre güncel bülteni tarar, en değerli maçları otomatik seçer,
// tahmin ve Türkçe analiz yorumu üretir.

const TOP_LEAGUE_KEYWORDS = [
  { kw: 'süper lig', weight: 100, key: 'auto' },
  { kw: '1. lig', weight: 90, key: 'auto' },
  { kw: 'premier lig', weight: 100, key: 'auto' },
  { kw: 'premier league', weight: 100, key: 'auto' },
  { kw: 'la liga', weight: 98, key: 'auto' },
  { kw: 'laliga', weight: 98, key: 'auto' },
  { kw: 'serie a', weight: 98, key: 'auto' },
  { kw: 'bundesliga', weight: 98, key: 'auto' },
  { kw: 'ligue 1', weight: 95, key: 'auto' },
  { kw: 'şampiyonlar ligi', weight: 100, key: 'auto' },
  { kw: 'avrupa ligi', weight: 96, key: 'auto' },
  { kw: 'konferans ligi', weight: 92, key: 'auto' },
  { kw: 'championship', weight: 88, key: 'auto' },
  { kw: 'eredivisie', weight: 88, key: 'auto' },
  { kw: 'liga portugal', weight: 88, key: 'auto' },
  { kw: 'portekiz', weight: 85, key: 'auto' },
  { kw: 'belçika', weight: 82, key: 'auto' },
  { kw: 'pro league', weight: 82, key: 'auto' },
  { kw: 'iskoçya', weight: 80, key: 'auto' },
  { kw: 'avusturya', weight: 80, key: 'auto' },
  { kw: 'isviçre', weight: 78, key: 'auto' },
  { kw: '2. bundesliga', weight: 82, key: 'auto' },
  { kw: 'serie b', weight: 78, key: 'auto' }
];

function getIstanbulDateStr() {
  const now = new Date();
  const tr = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return tr.toISOString().slice(0, 10);
}

function formatIstanbulTime(unixSec) {
  const d = new Date(Number(unixSec) * 1000 + 3 * 60 * 60 * 1000);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getLeagueWeight(leagueName) {
  const n = (leagueName || '').toLowerCase();
  if (n.includes('kadın') || n.includes('women') || n.includes('u19') || n.includes('u21') || n.includes('rezerv')) {
    return 0;
  }
  for (const item of TOP_LEAGUE_KEYWORDS) {
    if (n.includes(item.kw)) return item.weight;
  }
  return 40;
}

function extractOdds(markets) {
  const ms = {};
  const ou = {};
  const kg = {};
  const cs = {};
  const combo = {};
  const teamGoals = {};

  for (const m of (markets || [])) {
    const outcomes = m.o || [];
    const getVal = (name) => {
      const f = outcomes.find(x => String(x.n) === name);
      return f && Number(f.odd) > 1.01 ? Number(f.odd) : null;
    };

    // Maç Sonucu (t=1, st=1)
    if (m.t === 1 && m.st === 1) {
      ms['1'] = getVal('1');
      ms['0'] = getVal('0');
      ms['2'] = getVal('2');
    }
    // Alt/Üst (t=2, st=101)
    if (m.t === 2 && m.st === 101 && (m.sov === '1.5' || m.sov === '2.5' || m.sov === '3.5')) {
      const alt = getVal('Alt');
      const ust = getVal('Üst');
      if (alt) ou[`${m.sov}A`] = alt;
      if (ust) ou[`${m.sov}Ü`] = ust;
    }
    // Çifte Şans (t=2, st=2)
    if (m.t === 2 && m.st === 2) {
      if (getVal('1-0')) cs['1-0'] = getVal('1-0');
      if (getVal('1-2')) cs['1-2'] = getVal('1-2');
      if (getVal('0-2')) cs['0-2'] = getVal('0-2');
    }
    // KG Var / Yok (st=89 veya st=131 veya Var/Yok)
    if ((m.st === 89 || m.st === 131) && getVal('Var') && getVal('Yok')) {
      kg['Var'] = getVal('Var');
      kg['Yok'] = getVal('Yok');
    }
    // MS & 1.5 / 2.5 Üst (t=2, st=7)
    if (m.t === 2 && m.st === 7 && (m.sov === '1.5' || m.sov === '2.5')) {
      const u1 = getVal('1 ve Üst');
      const u2 = getVal('2 ve Üst');
      if (u1) combo[`1&${m.sov}Ü`] = u1;
      if (u2) combo[`2&${m.sov}Ü`] = u2;
    }
    // Ev / Dep 1.5 Üst (st=60 / st=61)
    if (m.t === 2 && m.st === 60 && m.sov === '1.5' && getVal('Üst')) {
      teamGoals['Ev 1.5Ü'] = getVal('Üst');
    }
    if (m.t === 2 && m.st === 61 && m.sov === '1.5' && getVal('Üst')) {
      teamGoals['Dep 1.5Ü'] = getVal('Üst');
    }
  }

  return { ms, ou, kg, cs, combo, teamGoals };
}

function buildSmartPicksAndComment(home, away, leagueName, odds) {
  const { ms, ou, kg, combo, teamGoals } = odds;
  const picks = [];
  let score = 0;
  let comment = '';

  const m1 = ms['1'];
  const m2 = ms['2'];
  const u25 = ou['2.5Ü'];
  const a25 = ou['2.5A'];
  const kgv = kg['Var'];
  const kgy = kg['Yok'];

  // Senaryo 1: Güçlü Ev Sahibi Favorisi (1.28 - 1.72)
  if (m1 && m1 >= 1.28 && m1 <= 1.72) {
    score += 35;
    if (combo['1&1.5Ü'] && combo['1&1.5Ü'] >= 1.40 && combo['1&1.5Ü'] <= 2.10) {
      picks.push({ label: 'MS 1 ve 1.5 Üst', odd: combo['1&1.5Ü'], rule: 'MS1_15U', primary: true });
      picks.push({ label: 'MS 1', odd: m1, rule: 'MS_1', primary: false });
      score += 18;
      comment = `${home}, ${leagueName} sahnesinde oran yapısına göre net favori konumunda (${m1.toFixed(2)}). Ev sahibi baskısıyla maçın en az 2 golle ev galibiyetine gitmesi öne çıkıyor.`;
    } else {
      picks.push({ label: 'MS 1', odd: m1, rule: 'MS_1', primary: true });
      if (teamGoals['Ev 1.5Ü'] && teamGoals['Ev 1.5Ü'] <= 1.85) {
        picks.push({ label: 'Ev 1.5 Üst', odd: teamGoals['Ev 1.5Ü'], rule: 'EV_15_U', primary: false });
      }
      comment = `${home} kendi sahasında açık favori (${m1.toFixed(2)}). Oran dengesi ev sahibinin maçı kontrol altında tutarak galibiyete ulaşacağını işaret ediyor.`;
    }
    if (u25 && u25 <= 1.65) {
      picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: false });
      score += 8;
    }
  }
  // Senaryo 2: Güçlü Deplasman Favorisi (1.28 - 1.78)
  else if (m2 && m2 >= 1.28 && m2 <= 1.78) {
    score += 34;
    if (combo['2&1.5Ü'] && combo['2&1.5Ü'] >= 1.42 && combo['2&1.5Ü'] <= 2.15) {
      picks.push({ label: 'MS 2 ve 1.5 Üst', odd: combo['2&1.5Ü'], rule: 'MS2_15U', primary: true });
      picks.push({ label: 'MS 2', odd: m2, rule: 'MS_2', primary: false });
      score += 18;
      comment = `${away} deplasmanda olmasına rağmen ciddi kalite farkıyla favori gösteriliyor (${m2.toFixed(2)}). Konuk ekibin en az 2 golün çıkacağı maçta kazanması güçlü seçenek.`;
    } else {
      picks.push({ label: 'MS 2', odd: m2, rule: 'MS_2', primary: true });
      if (teamGoals['Dep 1.5Ü'] && teamGoals['Dep 1.5Ü'] <= 1.85) {
        picks.push({ label: 'Dep 1.5 Üst', odd: teamGoals['Dep 1.5Ü'], rule: 'DEP_15_U', primary: false });
      }
      comment = `${away} dış sahada net favori (${m2.toFixed(2)}). Maçın akışında konuk ekibin skor üstünlüğünü alması bekleniyor.`;
    }
    if (u25 && u25 <= 1.65) {
      picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: false });
      score += 8;
    }
  }
  // Senaryo 3: Çok Yüksek Gol & KG Potansiyeli
  else if (u25 && u25 <= 1.58) {
    score += 30;
    if (kgv && kgv <= 1.60) {
      picks.push({ label: 'KG Var', odd: kgv, rule: 'KG_VAR', primary: true });
      picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: false });
      score += 16;
      comment = `${home} - ${away} eşleşmesinde oranlar açık ve tempolu bir maçı işaret ediyor (2.5 Üst: ${u25.toFixed(2)}). Taraf riskine girmeden iki takımın da gol bulması en mantıklı tercih.`;
    } else {
      picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: true });
      if (ou['3.5Ü'] && ou['3.5Ü'] <= 2.35) {
        picks.push({ label: '3.5 Üst', odd: ou['3.5Ü'], rule: 'OU_35_U', primary: false });
      }
      comment = `Bültendeki gol beklentisi en yüksek maçlardan biri (2.5 Üst: ${u25.toFixed(2)}). Hücum temposunun yüksek geçmesi ve skor üretiminin erken başlaması bekleniyor.`;
    }
  }
  // Senaryo 4: Ağır Favori (1.10 - 1.27) -> Handikap / MS+Üst
  else if ((m1 && m1 < 1.28) || (m2 && m2 < 1.28)) {
    const isHome = Boolean(m1 && m1 < 1.28);
    const fav = isHome ? home : away;
    const comboKey = isHome ? '1&2.5Ü' : '2&2.5Ü';
    const comboRule = isHome ? 'MS1_25U' : 'MS2_25U';
    const tgKey = isHome ? 'Ev 1.5Ü' : 'Dep 1.5Ü';
    const tgRule = isHome ? 'EV_15_U' : 'DEP_15_U';

    if (combo[comboKey] && combo[comboKey] >= 1.38 && combo[comboKey] <= 2.05) {
      score += 36;
      picks.push({ label: `${isHome ? 'MS 1' : 'MS 2'} ve 2.5 Üst`, odd: combo[comboKey], rule: comboRule, primary: true });
      if (teamGoals[tgKey]) picks.push({ label: tgKey.replace('Ü', ' Üst'), odd: teamGoals[tgKey], rule: tgRule, primary: false });
      comment = `${fav} maçın ağır favorisi olduğu için düz galibiyet oranı düşük kalıyor. Farklı ve gollü galibiyet senaryosuyla kombine gol tercihi çok daha değerli.`;
    }
  }
  // Senaryo 5: Dengeli & Kapalı Maç (2.5 Alt <= 1.58)
  else if (a25 && a25 <= 1.58) {
    score += 24;
    picks.push({ label: '2.5 Alt', odd: a25, rule: 'OU_25_A', primary: true });
    if (kgy && kgy <= 1.75) {
      picks.push({ label: 'KG Yok', odd: kgy, rule: 'KG_YOK', primary: false });
    }
    comment = `${home} - ${away} mücadelesinde oranlar düşük skorlu ve kontrollü bir oyun profili çiziyor (2.5 Alt: ${a25.toFixed(2)}). Savunma disiplininin öne çıkması beklenir.`;
  }

  return { picks: picks.slice(0, 3), score, comment };
}

module.exports = async function handler(req, res) {
  try {
    const dateStr = (req.query && req.query.date) || getIstanbulDateStr();
    res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=300');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const hdr = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json',
      'Referer': 'https://www.mackolik.com/'
    };

    const [iddaaRes, mkRes] = await Promise.all([
      fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=0&version=0', { headers: hdr }).then(r => r.json()).catch(() => null),
      fetch(`https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports[]=Soccer&matchDate=${dateStr}`, { headers: hdr }).then(r => r.json()).catch(() => null)
    ]);

    const iddaaEvents = iddaaRes?.data?.events || [];
    const mkMatches = Object.values(mkRes?.data?.matches || {});
    const mkComps = mkRes?.data?.competitions || {};

    // Mackolik maçlarını iddaaCode ile indeksle
    const mkByIddaaCode = new Map();
    for (const m of mkMatches) {
      if (m.iddaaCode) mkByIddaaCode.set(Number(m.iddaaCode), m);
    }

    const candidates = [];

    for (const ev of iddaaEvents) {
      const mk = mkByIddaaCode.get(Number(ev.i));
      if (!mk) continue; // Sadece bugünün Mackolik programında olan (canlı takip edilebilir) maçlar!

      const compName = mkComps[mk.competitionId]?.name || 'Uluslararası Lig';
      const leagueWeight = getLeagueWeight(compName);
      if (leagueWeight === 0) continue;

      const odds = extractOdds(ev.m);
      if (!odds.ms['1'] && !odds.ou['2.5Ü']) continue;

      const { picks, score, comment } = buildSmartPicksAndComment(
        mk.homeTeam?.name || ev.hn,
        mk.awayTeam?.name || ev.an,
        compName,
        odds
      );
      if (picks.length === 0 || score < 24) continue;

      const totalScore = leagueWeight + score;
      const homeName = mk.homeTeam?.name || ev.hn;
      const awayName = mk.awayTeam?.name || ev.an;

      candidates.push({
        _score: totalScore,
        id: 100000 + Number(ev.i),
        iddaaCode: Number(ev.i),
        league: compName,
        leagueKey: 'auto',
        country: mkComps[mk.competitionId]?.country?.name || '',
        time: formatIstanbulTime(ev.d),
        home: homeName,
        away: awayName,
        aliasesHome: [homeName.toLowerCase(), (ev.hn || '').toLowerCase()].filter(Boolean),
        aliasesAway: [awayName.toLowerCase(), (ev.an || '').toLowerCase()].filter(Boolean),
        standings: `${compName} · Otomatik Bülten Taraması (Güven Puanı: ${Math.min(99, Math.round(totalScore / 1.6))}/100)`,
        injuries: comment,
        comment,
        trap: false,
        autoPicked: true,
        featured: 'OTOMATİK SEÇİM',
        odds: {
          ms: odds.ms,
          cs: Object.keys(odds.cs).length ? odds.cs : null,
          ou: Object.keys(odds.ou).length ? odds.ou : null,
          kg: Object.keys(odds.kg).length ? odds.kg : null,
          iy: null,
          handikap: null,
          combo: Object.keys(odds.combo).length ? odds.combo : null,
          teamGoals: Object.keys(odds.teamGoals).length ? odds.teamGoals : null,
          iyms: null,
          korner: null,
          kart: null
        },
        picks
      });
    }

    // En yüksek puanlı en iyi 24 maçı seç, saat sırasına diz
    candidates.sort((a, b) => b._score - a._score);
    const selected = candidates.slice(0, 24).sort((a, b) => a.time.localeCompare(b.time));
    selected.forEach(x => delete x._score);

    return res.status(200).json({
      ok: true,
      date: dateStr,
      scannedTotal: iddaaEvents.length,
      selectedCount: selected.length,
      matches: selected
    });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Bülten tarama hatası', matches: [] });
  }
};
