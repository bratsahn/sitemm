// Yurt Dışı Oranlar (odds.am) + Nesine Yedek Oran Karşılaştırması
const HDR_BROWSER = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7'
};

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

const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','spor','united','city','town','real','fk','nk','ik','bk','if']);

function tokens(s) {
  return norm(s).split(' ').filter(w => w.length >= 3 && !STOP.has(w));
}

function fuzzyMatch(a, b) {
  const ta = tokens(a), tb = tokens(b);
  if (!ta.length || !tb.length) return false;
  return ta.some(wa => tb.some(wb => wa === wb || (wa.length >= 4 && wb.includes(wa)) || (wb.length >= 4 && wa.includes(wb))));
}

function slugMatches(slug, home, away) {
  const cleanSlug = norm(slug.replace(/-/g, ' '));
  const th = tokens(home);
  const ta = tokens(away);
  if (!th.length || !ta.length) return false;
  const hOk = th.some(w => cleanSlug.includes(w));
  const aOk = ta.some(w => cleanSlug.includes(w));
  return hOk && aOk;
}

// 45 sn bellek önbelleği
let oddsAmListCache = { ts: 0, links: [] };
let nesineCache = { ts: 0, events: [] };

async function fetchOddsAmMatchLinks() {
  if (Date.now() - oddsAmListCache.ts < 45000 && oddsAmListCache.links.length > 0) {
    return { ok: true, links: oddsAmListCache.links };
  }
  try {
    const [liveHtml, preHtml] = await Promise.all([
      fetch('https://odds.am/tr/live/football/', { headers: HDR_BROWSER }).then(r => r.ok ? r.text() : '').catch(() => ''),
      fetch('https://odds.am/tr/football/', { headers: HDR_BROWSER }).then(r => r.ok ? r.text() : '').catch(() => '')
    ]);
    const combined = `${liveHtml}\n${preHtml}`;
    if (!combined || combined.length < 500) {
      return { ok: false, links: [], error: 'odds.am erişim kısıtlı' };
    }
    const seen = new Set();
    const links = [];
    const rx = /href=["'](\/tr\/match\/(\d+)\/([^"'/]+)\/?)["']/gi;
    let m;
    while ((m = rx.exec(combined)) !== null) {
      const path = m[1];
      if (seen.has(path)) continue;
      seen.add(path);
      links.push({ path, id: m[2], slug: m[3] });
    }
    if (links.length > 0) {
      oddsAmListCache = { ts: Date.now(), links };
    }
    return { ok: links.length > 0, links };
  } catch (err) {
    return { ok: false, links: [], error: err.message };
  }
}

async function fetchOddsAmMatchOdds(path) {
  try {
    const url = `https://odds.am${path}`;
    const res = await fetch(url, { headers: HDR_BROWSER });
    if (!res.ok) return { ok: false, bookmakers: [] };
    const html = await res.text();

    const bookmakers = [];
    const seen = new Set();

    // Bilinen yurt dışı büroların satırlarını HTML'den yakala (logo alt/title veya class/href + hemen ardından gelen 3 decimal oran)
    const knownBooks = [
      '22bet', '22BET', 'Stake', 'VeloBet', '1xBit', 'Spinbetter', 'WinWin',
      '888STARZ', '1xBet', 'Bet365', 'Pinnacle', 'Melbet', 'Megapari', 'Betwinner',
      'Mostbet', 'Linebet', 'Paripesa', 'Unibet', 'Bwin', 'William Hill', 'Betfair'
    ];

    // Tablo satırları (<tr ...>...</tr>) içinde büro adı + en az 3 oran ara
    const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
    let trMatch;
    while ((trMatch = trRegex.exec(html)) !== null) {
      const row = trMatch[1];
      const bookName = knownBooks.find(b => new RegExp(b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i').test(row));
      if (!bookName) continue;

      const textOnly = row.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
      const nums = (textOnly.match(/\b\d{1,2}\.\d{2}\b/g) || [])
        .map(Number)
        .filter(n => n >= 1.02 && n <= 80);

      // İlk 3 oran genellikle Normal Süre 1 - X - 2 (rating gibi 4.7 tek ondalıklı olduğu için \d{2} onu dışlar!)
      if (nums.length >= 3) {
        const key = bookName.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        bookmakers.push({
          name: bookName,
          o1: nums[0],
          o0: nums[1],
          o2: nums[2]
        });
      }
      if (bookmakers.length >= 6) break;
    }

    return { ok: bookmakers.length > 0, url, bookmakers };
  } catch {
    return { ok: false, bookmakers: [] };
  }
}

async function fetchNesineEvents() {
  if (Date.now() - nesineCache.ts < 60000 && nesineCache.events.length > 0) {
    return { ok: true, events: nesineCache.events };
  }
  try {
    const res = await fetch('https://bulten.nesine.com/api/bulten/getprebultenfull', {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept': 'application/json',
        'Referer': 'https://www.nesine.com/'
      }
    });
    if (!res.ok) return { ok: false, events: [] };
    const json = await res.json();
    const ea = json?.sg?.EA || [];
    const events = [];
    for (const ev of ea) {
      if (ev.TYPE !== 1) continue; // 1 = Futbol
      const home = ev.HN || '';
      const away = ev.AN || '';
      if (!home || !away) continue;
      let o1 = null, o0 = null, o2 = null, u25 = null, a25 = null;
      for (const m of (ev.MA || [])) {
        if (m.MTID === 1 && Array.isArray(m.OCA)) {
          for (const o of m.OCA) {
            if (o.N === 1) o1 = Number(o.O);
            if (o.N === 2) o0 = Number(o.O);
            if (o.N === 3) o2 = Number(o.O);
          }
        }
        if (m.MTID === 2 && m.SOV === 2.5 && Array.isArray(m.OCA)) {
          for (const o of m.OCA) {
            if (o.N === 1) a25 = Number(o.O);
            if (o.N === 2) u25 = Number(o.O);
          }
        }
      }
      if (o1 || o2) {
        events.push({ home, away, o1, o0, o2, u25, a25 });
      }
    }
    if (events.length > 0) {
      nesineCache = { ts: Date.now(), events };
    }
    return { ok: events.length > 0, events };
  } catch {
    return { ok: false, events: [] };
  }
}

module.exports = async function handler(req, res) {
  try {
    const home = (req.query && req.query.home) || '';
    const away = (req.query && req.query.away) || '';
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (!home || !away) {
      return res.status(200).json({ ok: false, error: 'Takım adı eksik' });
    }

    const [amList, nesineRes] = await Promise.all([
      fetchOddsAmMatchLinks(),
      fetchNesineEvents()
    ]);

    let oddsAm = { ok: false, url: null, bookmakers: [] };
    if (amList.ok) {
      const matched = amList.links.find(l => slugMatches(l.slug, home, away));
      if (matched) {
        oddsAm = await fetchOddsAmMatchOdds(matched.path);
      }
    }

    let nesine = null;
    if (nesineRes.ok) {
      const nm = nesineRes.events.find(e => fuzzyMatch(home, e.home) && fuzzyMatch(away, e.away));
      if (nm) {
        nesine = { o1: nm.o1, o0: nm.o0, o2: nm.o2, u25: nm.u25, a25: nm.a25 };
      }
    }

    return res.status(200).json({
      ok: Boolean(oddsAm.ok || nesine),
      oddsAmReachable: amList.ok,
      oddsAmUrl: oddsAm.url || null,
      bookmakers: oddsAm.bookmakers || [],
      nesine
    });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Oran servisi hatası' });
  }
};
