// 7/24 Otomatik Bülten Tarayıcı (iddaa.com + Mackolik)
// Her gün Türkiye saatine göre güncel bülteni tarar, en değerli maçları otomatik seçer,
// tahmin ve Türkçe analiz yorumu üretir.

const ALLOWED_COUNTRY_LEAGUES = [
  { country: 'türkiye', kw: 'süper lig', weight: 100 },
  { country: 'türkiye', kw: '1. lig', weight: 92 },
  { country: 'ingiltere', kw: 'premier lig', weight: 100 },
  { country: 'ingiltere', kw: 'championship', weight: 88 },
  { country: 'ispanya', kw: 'la liga', weight: 98 },
  { country: 'ispanya', kw: 'laliga', weight: 98 },
  { country: 'italya', kw: 'serie a', weight: 98 },
  { country: 'almanya', kw: 'bundesliga', weight: 98 },
  { country: 'almanya', kw: '2. bundesliga', weight: 84 },
  { country: 'fransa', kw: 'ligue 1', weight: 96 },
  { country: 'portekiz', kw: 'premier lig', weight: 88 },
  { country: 'portekiz', kw: 'liga portugal', weight: 88 },
  { country: 'hollanda', kw: 'eredivisie', weight: 88 },
  { country: 'belçika', kw: 'pro', weight: 84 },
  { country: 'belçika', kw: '1. lig', weight: 84 },
  { country: 'iskoçya', kw: 'premiership', weight: 82 },
  { country: 'avusturya', kw: 'bundesliga', weight: 84 },
  { country: 'isviçre', kw: 'süper lig', weight: 82 },
  { country: 'yunanistan', kw: 'süper lig', weight: 82 },
  { country: 'suudi arabistan', kw: 'pro', weight: 82 },
  { country: 'brezilya', kw: 'serie a', weight: 86 },
  { country: 'arjantin', kw: 'primera', weight: 84 },
  { country: 'meksika', kw: 'liga mx', weight: 82 },
  { country: 'japonya', kw: 'j1', weight: 82 },
  { country: 'güney kore', kw: 'k', weight: 80 },
  { country: 'avustralya', kw: 'a-lig', weight: 82 },
  { country: 'avrupa', kw: 'şampiyonlar', weight: 100 },
  { country: 'avrupa', kw: 'avrupa ligi', weight: 96 },
  { country: 'avrupa', kw: 'konferans', weight: 92 }
];

const BLOCKED_KEYWORDS = [
  'kadın', 'women', 'u19', 'u20', 'u21', 'u23', 'rezerv', 'reserve',
  'genç', 'youth', 'amatör', 'bölgesel', '3. lig', '2. lig', 'liga 2',
  'liga 3', 'primera b', 'nacional b', 'oberliga', 'regionalliga', 'serie c', 'serie d'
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

function buildAutoCoupons(preMatches) {
  const bankoLegs = [];
  const yuksekLegs = [];
  const karisikLegs = [];

  for (const m of preMatches) {
    const primary = m.picks[0];
    if (!primary) continue;
    const leg = { matchId: m.id, label: primary.label, odd: primary.odd, rule: primary.rule };

    if (primary.odd >= 1.20 && primary.odd <= 1.62 && bankoLegs.length < 5) {
      bankoLegs.push(leg);
    }
    if (primary.odd >= 1.63 && yuksekLegs.length < 4) {
      yuksekLegs.push(leg);
    }
  }

  // Yüksek oran yeterince dolmadıysa en yüksek oranlı ikincil tahminlerden tamamla
  if (yuksekLegs.length < 3) {
    const used = new Set(yuksekLegs.map(l => l.matchId));
    for (const m of preMatches) {
      if (used.has(m.id)) continue;
      const alt = m.picks.find(p => p.odd >= 1.60) || m.picks[0];
      if (alt && yuksekLegs.length < 4) {
        yuksekLegs.push({ matchId: m.id, label: alt.label, odd: alt.odd, rule: alt.rule });
        used.add(m.id);
      }
    }
  }

  // Karışık kupon: farklı bahis türlerinden (MS, KG Var, 2.5 Üst, MS+Üst) dengeli 4-5 maç
  const seenRules = new Set();
  const usedKarisik = new Set();
  for (const m of preMatches) {
    for (const p of m.picks) {
      if (usedKarisik.has(m.id)) break;
      if (!seenRules.has(p.rule) && p.odd >= 1.25 && p.odd <= 2.15 && karisikLegs.length < 5) {
        karisikLegs.push({ matchId: m.id, label: p.label, odd: p.odd, rule: p.rule });
        seenRules.add(p.rule);
        usedKarisik.add(m.id);
      }
    }
  }
  for (const m of preMatches) {
    if (karisikLegs.length >= 4) break;
    if (usedKarisik.has(m.id)) continue;
    const p = m.picks[0];
    if (p) {
      karisikLegs.push({ matchId: m.id, label: p.label, odd: p.odd, rule: p.rule });
      usedKarisik.add(m.id);
    }
  }

  return [
    { id: 'banko', name: 'Banko kuponu', legs: bankoLegs },
    { id: 'yuksek', name: 'Yüksek oran kuponu', legs: yuksekLegs },
    { id: 'karisik', name: 'Karışık kupon', legs: karisikLegs }
  ];
}

function getLeagueWeight(leagueName, countryName) {
  const n = (leagueName || '').toLowerCase();
  const c = (countryName || '').toLowerCase();
  if (!n) return 0;
  for (const bk of BLOCKED_KEYWORDS) {
    if (n.includes(bk)) return 0;
  }
  for (const item of ALLOWED_COUNTRY_LEAGUES) {
    if (c.includes(item.country) && n.includes(item.kw)) return item.weight;
  }
  // Yalnızca seçkin, takip edilen ligler — rastgele alt liglere tahmin yapma!
  return 0;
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

function extractLiveOdds(markets) {
  const ms = {};
  const ou = {};
  const kg = {};
  for (const m of (markets || [])) {
    const outcomes = m.o || [];
    const getVal = (name) => {
      const f = outcomes.find(x => String(x.n) === name);
      return f && Number(f.odd) > 1.05 ? Number(f.odd) : null;
    };
    if (m.st === 4) {
      ms['1'] = getVal('1');
      ms['0'] = getVal('0');
      ms['2'] = getVal('2');
    }
    if (m.st === 14 && (m.sov === '1.5' || m.sov === '2.5' || m.sov === '3.5')) {
      const alt = getVal('Alt');
      const ust = getVal('Üst');
      if (alt) ou[`${m.sov}A`] = alt;
      if (ust) ou[`${m.sov}Ü`] = ust;
    }
    if (m.st === 131 && getVal('Var') && getVal('Yok')) {
      kg['Var'] = getVal('Var');
      kg['Yok'] = getVal('Yok');
    }
  }
  return { ms, ou, kg };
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

  // Canlı 1: 0-0 veya 1 gol varken 1.5 Üst / 2.5 Üst fırsatı
  if (total === 0 && ou['1.5Ü'] && ou['1.5Ü'] >= 1.30 && ou['1.5Ü'] <= 2.20) {
    picks.push({ label: '1.5 Üst', odd: ou['1.5Ü'], rule: 'OU_15_U', primary: true });
    score += 40;
    comment = `${home} - ${away} maçı şu an 0-0 devam ediyor. Canlı oran akışı maçta gol kilidinin açılacağını ve en az 2 gol çıkabileceğini işaret ediyor (1.5 Üst: ${ou['1.5Ü'].toFixed(2)}).`;
  } else if (total <= 1 && ou['2.5Ü'] && ou['2.5Ü'] >= 1.35 && ou['2.5Ü'] <= 2.25) {
    picks.push({ label: '2.5 Üst', odd: ou['2.5Ü'], rule: 'OU_25_U', primary: true });
    score += 42;
    comment = `Canlı skoru ${h}-${a} olan mücadelede tempo yüksek. Kalan sürede en az 2 gol daha gelerek 2.5 üst barajının aşılması güçlü seçenek (Oran: ${ou['2.5Ü'].toFixed(2)}).`;
  } else if (total === 2 && ou['3.5Ü'] && ou['3.5Ü'] >= 1.40 && ou['3.5Ü'] <= 2.30) {
    picks.push({ label: '3.5 Üst', odd: ou['3.5Ü'], rule: 'OU_35_U', primary: true });
    score += 36;
    comment = `Şimdiden 2 gol çıkan ${home} - ${away} (${h}-${a}) maçında hücum temposu sürüyor; 3.5 üst oranı (${ou['3.5Ü'].toFixed(2)}) canlıda değerlendirilebilir.`;
  }

  // Canlı 2: Tek taraflı gol varken KG Var
  if (((h > 0 && a === 0) || (a > 0 && h === 0)) && kg['Var'] && kg['Var'] >= 1.30 && kg['Var'] <= 2.15) {
    picks.push({ label: 'KG Var', odd: kg['Var'], rule: 'KG_VAR', primary: picks.length === 0 });
    score += 18;
    if (!comment) {
      comment = `${home} - ${away} (${h}-${a}) maçında geride olan ekibin baskısıyla karşılıklı gol çıkma olasılığı canlı oranlara yansımış durumda (KG Var: ${kg['Var'].toFixed(2)}).`;
    }
  }

  // Canlı 3: Net canlı favori (1.25 - 1.85)
  if (m1 && m1 >= 1.25 && m1 <= 1.85) {
    picks.push({ label: 'MS 1', odd: m1, rule: 'MS_1', primary: picks.length === 0 });
    score += 22;
    if (!comment) comment = `Canlı akışta ${home} (${h}-${a}) oyun üstünlüğünü oranlara yansıttı; ev sahibi galibiyeti (${m1.toFixed(2)}) öne çıkıyor.`;
  } else if (m2 && m2 >= 1.25 && m2 <= 1.85) {
    picks.push({ label: 'MS 2', odd: m2, rule: 'MS_2', primary: picks.length === 0 });
    score += 22;
    if (!comment) comment = `Canlı akışta ${away} (${h}-${a}) üstün taraf olarak öne çıkıyor; deplasman galibiyeti (${m2.toFixed(2)}) güçlü seçenek.`;
  }

  return { picks: picks.slice(0, 3), score, comment };
}

module.exports = async function handler(req, res) {
  try {
    const dateStr = (req.query && req.query.date) || getIstanbulDateStr();
    res.setHeader('Cache-Control', 's-maxage=45, stale-while-revalidate=30');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const hdr = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json',
      'Referer': 'https://www.mackolik.com/'
    };

    const [iddaaPreRes, iddaaLiveRes, mkRes] = await Promise.all([
      fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=0&version=0', { headers: hdr }).then(r => r.json()).catch(() => null),
      fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0', { headers: hdr }).then(r => r.json()).catch(() => null),
      fetch(`https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports[]=Soccer&matchDate=${dateStr}`, { headers: hdr }).then(r => r.json()).catch(() => null)
    ]);

    const iddaaEvents = iddaaPreRes?.data?.events || [];
    const iddaaLiveEvents = iddaaLiveRes?.data?.events || [];
    const mkMatches = Object.values(mkRes?.data?.matches || {});
    const mkComps = mkRes?.data?.competitions || {};

    const mkByIddaaCode = new Map();
    for (const m of mkMatches) {
      if (m.iddaaCode) mkByIddaaCode.set(Number(m.iddaaCode), m);
    }

    // 1) SADECE SEÇKİN LİGLERDEKİ EN MANTIKLI CANLI MAÇLARI SEÇ (15'-72' arası)
    const liveCandidates = [];
    for (const ev of iddaaLiveEvents) {
      const mk = mkByIddaaCode.get(Number(ev.i));
      if (!mk || mk.state !== 'live') continue;
      const compName = mkComps[mk.competitionId]?.name || '';
      const countryName = mkComps[mk.competitionId]?.country?.name || '';
      const lw = getLeagueWeight(compName, countryName);
      if (lw === 0) continue;

      // Dakika filtresi: 12. dk öncesi ve 72. dk sonrası riskli anları alma
      const isHT = mk.substate === 'halfTime' || mk.statusBoxContent === 'İY';
      let liveMin = isHT ? 45 : null;
      if (liveMin === null && mk.periodStart) {
        const elapsed = Math.floor((Date.now() - Number(mk.periodStart)) / 60000);
        liveMin = (Number(mk.periodId) === 2 ? 45 : 0) + Math.max(0, elapsed);
      }
      if (liveMin !== null && (liveMin < 12 || liveMin > 72)) continue;

      const liveOdds = extractLiveOdds(ev.m);
      const homeName = mk.homeTeam?.name || ev.hn;
      const awayName = mk.awayTeam?.name || ev.an;
      const { picks, score, comment } = buildLivePicksAndComment(homeName, awayName, compName, mk, liveOdds);
      if (picks.length === 0 || score < 38) continue;

      liveCandidates.push({
        _score: lw + score,
        id: 200000 + Number(ev.i),
        iddaaCode: Number(ev.i),
        league: `${compName} (Canlı)`,
        leagueKey: 'canli_test',
        country: mkComps[mk.competitionId]?.country?.name || '',
        time: 'CANLI',
        home: homeName,
        away: awayName,
        aliasesHome: [homeName.toLowerCase(), (ev.hn || '').toLowerCase()].filter(Boolean),
        aliasesAway: [awayName.toLowerCase(), (ev.an || '').toLowerCase()].filter(Boolean),
        standings: `${compName} · Canlı Otomatik Analiz`,
        injuries: comment,
        comment,
        trap: false,
        autoPicked: true,
        featured: 'CANLI OTOMATİK',
        odds: {
          ms: liveOdds.ms,
          cs: null,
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

    // 2) MAÇ ÖNCESİ KALİTE EŞİĞİNİ GEÇEN TÜM MANTIKLI MAÇLAR (Sınır yok, tamamen kalite odaklı)
    const candidates = [];

    for (const ev of iddaaEvents) {
      const mk = mkByIddaaCode.get(Number(ev.i));
      if (!mk) continue; // Sadece bugünün Mackolik programında olan (canlı takip edilebilir) maçlar!

      const compName = mkComps[mk.competitionId]?.name || '';
      const countryName = mkComps[mk.competitionId]?.country?.name || '';
      const leagueWeight = getLeagueWeight(compName, countryName);
      if (leagueWeight === 0) continue;

      const odds = extractOdds(ev.m);
      if (!odds.ms['1'] && !odds.ou['2.5Ü']) continue;

      const { picks, score, comment } = buildSmartPicksAndComment(
        mk.homeTeam?.name || ev.hn,
        mk.awayTeam?.name || ev.an,
        compName,
        odds
      );
      if (picks.length === 0 || score < 35) continue;

      const totalScore = leagueWeight + score;
      const homeName = mk.homeTeam?.name || ev.hn;
      const awayName = mk.awayTeam?.name || ev.an;

      const leagueKey = detectLeagueKey(compName, countryName);

      candidates.push({
        _score: totalScore,
        id: 100000 + Number(ev.i),
        iddaaCode: Number(ev.i),
        league: compName,
        leagueKey,
        isAutoBulletin: true,
        country: countryName,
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

    // Kalite eşiğini geçen tüm seçkin bülten maçlarını saat sırasına diz (yapay sınır yok)
    candidates.sort((a, b) => b._score - a._score);
    const selectedPre = candidates.sort((a, b) => a.time.localeCompare(b.time));
    selectedPre.forEach(x => delete x._score);

    const autoCoupons = buildAutoCoupons(selectedPre);
    const allSelected = [...selectedLive, ...selectedPre];

    return res.status(200).json({
      ok: true,
      date: dateStr,
      scannedTotal: iddaaEvents.length + iddaaLiveEvents.length,
      liveScanned: iddaaLiveEvents.length,
      liveSelected: selectedLive.length,
      selectedCount: allSelected.length,
      matches: allSelected,
      autoCoupons
    });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Bülten tarama hatası', matches: [] });
  }
};
