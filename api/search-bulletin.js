// Tüm Bültenden (Canlı + Maç Öncesi) Anlık Maç Arama, Tahmin, Yorum ve İstatistik Bağlantısı
const { fetchEspnFallback, fetchFlashscoreFeed } = require('../lib/providers');

const STANDINGS_SLUGS = ['tur.1', 'eng.1', 'ger.1', 'esp.1', 'ita.1', 'fra.1', 'por.1', 'ned.1', 'bel.1', 'sco.1', 'ger.2'];

function getIstanbulDateStr() {
  const now = new Date();
  const tr = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return tr.toISOString().slice(0, 10);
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

function tokens(s) {
  const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','spor','united','city','town','real']);
  return norm(s).split(' ').filter(w => w.length >= 3 && !STOP.has(w));
}

function fuzzyMatch(a, b) {
  const ta = tokens(a), tb = tokens(b);
  if (!ta.length || !tb.length) return false;
  return ta.some(wa => tb.some(wb => wa === wb || (wa.length >= 4 && wb.includes(wa)) || (wb.length >= 4 && wa.includes(wb))));
}

function extractAnyOdds(markets, isLive) {
  const ms = {}, ou = {}, kg = {}, cs = {};
  for (const m of (markets || [])) {
    const outcomes = m.o || [];
    const g = (name) => {
      const f = outcomes.find(x => String(x.n) === name);
      return f && Number(f.odd) > 1.01 ? Number(f.odd) : null;
    };
    if ((isLive && m.st === 4) || (!isLive && m.t === 1 && m.st === 1)) {
      ms['1'] = g('1'); ms['0'] = g('0'); ms['2'] = g('2');
    }
    if ((isLive && m.st === 14) || (!isLive && m.t === 2 && m.st === 101)) {
      if (m.sov === '1.5' || m.sov === '2.5' || m.sov === '3.5') {
        if (g('Alt')) ou[`${m.sov}A`] = g('Alt');
        if (g('Üst')) ou[`${m.sov}Ü`] = g('Üst');
      }
    }
    if ((m.st === 89 || m.st === 131) && g('Var') && g('Yok')) {
      kg['Var'] = g('Var'); kg['Yok'] = g('Yok');
    }
    if (!isLive && m.t === 2 && m.st === 2) {
      if (g('1-0')) cs['1-0'] = g('1-0');
      if (g('0-2')) cs['0-2'] = g('0-2');
    }
  }
  return { ms, ou, kg, cs };
}

function generateOnDemandAnalysis(home, away, league, country, odds, isLive, liveScore) {
  const { ms, ou, kg, cs } = odds;
  const picks = [];
  const notes = [];
  const m1 = ms['1'], m2 = ms['2'], m0 = ms['0'];
  const u25 = ou['2.5Ü'], a25 = ou['2.5A'], u15 = ou['1.5Ü'], u35 = ou['3.5Ü'];
  const kgv = kg['Var'], kgy = kg['Yok'];

  if (isLive && liveScore) {
    notes.push(`Maç şu an ${liveScore.home}-${liveScore.away} skoruyla canlı oynanıyor.`);
  }

  // Taraf analizi
  if (m1 && m1 <= 1.75) {
    picks.push({ label: 'MS 1', odd: m1, rule: 'MS_1', primary: true });
    notes.push(`${home} oran dengesinde belirgin favori (${m1.toFixed(2)}); iç saha baskısıyla skoru elinde tutması beklenir.`);
  } else if (m2 && m2 <= 1.80) {
    picks.push({ label: 'MS 2', odd: m2, rule: 'MS_2', primary: true });
    notes.push(`${away} deplasmanda olmasına rağmen net favori (${m2.toFixed(2)}); kalite farkıyla kazanmaya yakın.`);
  } else if (m1 && m2 && Math.abs(m1 - m2) < 0.65) {
    notes.push(`${home} (${m1.toFixed(2)}) ile ${away} (${m2.toFixed(2)}) arasında oldukça dengeli bir güç dağılımı var; taraf bahsi yerine gol veya çifte şans tercihleri daha güvenli.`);
    if (cs['1-0'] && m1 <= m2) picks.push({ label: 'ÇŞ 1-0', odd: cs['1-0'], rule: 'CS_10', primary: false });
    else if (cs['0-2'] && m2 < m1) picks.push({ label: 'ÇŞ 0-2', odd: cs['0-2'], rule: 'CS_02', primary: false });
  }

  // Gol analizi
  if (u25 && u25 <= 1.68) {
    picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: picks.length === 0 });
    notes.push(`2.5 Üst oranı (${u25.toFixed(2)}) yüksek tempolu ve gollü bir karşılaşma beklentisini gösteriyor.`);
  } else if (a25 && a25 <= 1.68) {
    picks.push({ label: '2.5 Alt', odd: a25, rule: 'OU_25_A', primary: picks.length === 0 });
    notes.push(`2.5 Alt oranı (${a25.toFixed(2)}) kontrollü, savunma öncelikli ve düşük skorlu bir maç sinyali veriyor.`);
  } else if (u15 && u15 >= 1.25 && u15 <= 2.10) {
    picks.push({ label: '1.5 Üst', odd: u15, rule: 'OU_15_U', primary: picks.length === 0 });
  } else if (u35 && u35 >= 1.35 && u35 <= 2.15) {
    picks.push({ label: '3.5 Üst', odd: u35, rule: 'OU_35_U', primary: picks.length === 0 });
  }

  // KG analizi
  if (kgv && kgv <= 1.65) {
    picks.push({ label: 'KG Var', odd: kgv, rule: 'KG_VAR', primary: picks.length === 0 });
    notes.push(`İki takımın da skor üretme olasılığı yüksek (KG Var: ${kgv.toFixed(2)}).`);
  } else if (kgy && kgy <= 1.65 && picks.length < 3) {
    picks.push({ label: 'KG Yok', odd: kgy, rule: 'KG_YOK', primary: picks.length === 0 });
  }

  // Oranlar askıda veya iddaa'da kapalı olsa bile canlı skor/dakikaya göre anlık tahmin üret
  if (picks.length === 0) {
    if (m1 && m2) {
      const favIsHome = m1 <= m2;
      picks.push({ label: favIsHome ? 'MS 1' : 'MS 2', odd: favIsHome ? m1 : m2, rule: favIsHome ? 'MS_1' : 'MS_2', primary: true });
    } else if (u25) {
      picks.push({ label: '2.5 Üst', odd: u25, rule: 'OU_25_U', primary: true });
    } else if (isLive && liveScore) {
      const h = liveScore.home, a = liveScore.away, tot = h + a;
      if (tot === 0) {
        picks.push({ label: '1.5 Üst (Canlı)', odd: 0, rule: 'OU_15_U', primary: true });
        notes.push('Oranlar şu an askıda/kapalı; 0-0 giden mücadelede kalan sürede gol kilidinin açılması beklenir.');
      } else if (tot === 1) {
        picks.push({ label: '2.5 Üst (Canlı)', odd: 0, rule: 'OU_25_U', primary: true });
        picks.push({ label: 'KG Var (Canlı)', odd: 0, rule: 'KG_VAR', primary: false });
        notes.push('Tek farklı skor gerideki ekibi hücuma zorlayacağından karşılıklı gol ve 2.5 üst öne çıkar.');
      } else {
        const leader = h > a ? `${home} (MS 1)` : a > h ? `${away} (MS 2)` : '3.5 Üst (Canlı)';
        const rule = h > a ? 'MS_1' : a > h ? 'MS_2' : 'OU_35_U';
        picks.push({ label: leader, odd: 0, rule, primary: true });
        notes.push('Yüksek skorlu giden maçta mevcut oyun akışı öne çıkan tarafı destekliyor.');
      }
    }
    if (notes.length === 0) {
      notes.push(`${country ? country + ' ' : ''}${league} bültenindeki oran yapısına göre dengeli bir mücadele bekleniyor.`);
    }
  }

  // Birinci elemanı kesin primary yap
  if (picks.length > 0 && !picks.some(p => p.primary)) picks[0].primary = true;

  return {
    picks: picks.slice(0, 3),
    comment: notes.join(' ')
  };
}

module.exports = async function handler(req, res) {
  try {
    const q = norm((req.query && req.query.q) || '');
    const dateStr = (req.query && req.query.date) || getIstanbulDateStr();
    res.setHeader('Cache-Control', 's-maxage=20, stale-while-revalidate=30');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (q.length < 2) {
      return res.status(200).json({ ok: true, results: [] });
    }

    const hdr = {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json',
      'Referer': 'https://www.mackolik.com/'
    };

    const [iddaaPre, iddaaLive, mkRes, espnRes, fsRes] = await Promise.all([
      fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=0&version=0', { headers: hdr }).then(r => r.json()).catch(() => null),
      fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0', { headers: hdr }).then(r => r.json()).catch(() => null),
      fetch(`https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports[]=Soccer&matchDate=${dateStr}`, { headers: hdr }).then(r => r.json()).catch(() => null),
      fetchEspnFallback(dateStr),
      fetchFlashscoreFeed()
    ]);

    const mkMatches = Object.values(mkRes?.data?.matches || {});
    const mkComps = mkRes?.data?.competitions || {};
    const espnEvents = espnRes.ok ? (espnRes.data?.events || []) : [];
    const fsEvents = fsRes.ok ? (fsRes.events || []) : [];

    const iddaaByCode = new Map();
    for (const ev of (iddaaPre?.data?.events || [])) iddaaByCode.set(Number(ev.i), { ev, isLive: false });
    for (const ev of (iddaaLive?.data?.events || [])) iddaaByCode.set(Number(ev.i), { ev, isLive: true });

    const results = [];
    for (const mk of mkMatches) {
      const comp = mkComps[mk.competitionId] || {};
      const home = mk.homeTeam?.name || '';
      const away = mk.awayTeam?.name || '';
      const league = comp.name || '';
      const country = comp.country?.name || '';
      const hay = norm(`${home} ${away} ${league} ${country}`);
      if (!hay.includes(q)) continue;

      const iddaaEntry = mk.iddaaCode ? iddaaByCode.get(Number(mk.iddaaCode)) : null;
      const isLive = mk.state === 'live';
      const isFinished = mk.state === 'post';
      const statusType = isLive ? 'inprogress' : isFinished ? 'finished' : 'notstarted';

      const isHT = mk.status === 'ht' || mk.substate === 'halfTime' || mk.statusBoxContent === 'İY';
      let minute = null;
      if (isLive) {
        if (isHT) minute = 45;
        else if (mk.periodStart) {
          const elapsed = Math.floor((Date.now() - Number(mk.periodStart)) / 60000);
          minute = (Number(mk.periodId) === 2 ? 45 : 0) + Math.max(0, elapsed);
        }
      }

      const liveScore = statusType === 'notstarted'
        ? null
        : { home: Number(mk.score?.home ?? 0), away: Number(mk.score?.away ?? 0) };

      const odds = iddaaEntry
        ? extractAnyOdds(iddaaEntry.ev.m, iddaaEntry.isLive)
        : { ms: {}, ou: {}, kg: {}, cs: {} };

      const { picks, comment } = generateOnDemandAnalysis(home, away, league, country, odds, isLive, liveScore);

      // Flashscore + ESPN eşleştirmesi (dünya genelindeki tüm ligler için canlı istatistik + gol/kart olayları)
      const fsMatch = fsEvents.find(x => fuzzyMatch(home, x.home) && fuzzyMatch(away, x.away));
      const espnMatch = espnEvents.find(x => fuzzyMatch(home, x.homeTeam?.name) && fuzzyMatch(away, x.awayTeam?.name));

      const d = new Date(mk.mstUtc + 3 * 3600 * 1000);
      const timeStr = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;

      results.push({
        id: 500000 + (Number(mk.iddaaCode) || Math.floor(Math.random() * 90000)),
        apiId: mk.id,
        matchSlug: mk.matchSlug || `${mk.homeTeam?.slug || 'ev'}-vs-${mk.awayTeam?.slug || 'dep'}`,
        fsId: fsMatch?.fsId || null,
        espnId: espnMatch?.espnId || null,
        espnLeague: espnMatch?.espnLeague || null,
        home,
        away,
        league: country ? `${country} · ${league}` : league,
        time: timeStr,
        status: statusType,
        statusDesc: isHT ? 'Devre Arası' : (isLive ? 'Oynanıyor' : isFinished ? 'Maç Sonu' : ''),
        minute,
        homeScore: liveScore ? liveScore.home : null,
        awayScore: liveScore ? liveScore.away : null,
        htHome: mk.score?.ht?.home ?? null,
        htAway: mk.score?.ht?.away ?? null,
        odds,
        picks,
        comment,
        standings: `${country ? country + ' ' : ''}${league} · Tüm bültenden anlık analiz`
      });

      if (results.length >= 12) break;
    }

    return res.status(200).json({ ok: true, count: results.length, results });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Arama hatası', results: [] });
  }
};
