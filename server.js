const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3456;
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

// Simple in-memory cache to avoid hammering SofaScore API
const cache = new Map();

function getCached(key, ttlMs) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.timestamp > ttlMs) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key, data) {
  cache.set(key, { timestamp: Date.now(), data });
}

const ESPN_LEAGUES = ['eng.1', 'fra.1', 'ita.1', 'esp.1', 'por.1', 'tur.1', 'tur.2'];

async function fetchMackolik(dateStr) {
  const cacheKey = `mackolik:${dateStr}`;
  const cached = getCached(cacheKey, 6000);
  if (cached) return { ok: true, source: 'mackolik', cached: true, data: cached };

  try {
    const url = `https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports[]=Soccer&matchDate=${dateStr}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Referer': 'https://www.mackolik.com/'
      }
    });
    if (!res.ok) {
      return { ok: false, status: res.status, error: `Mackolik HTTP ${res.status}` };
    }
    const json = await res.json();
    const rawMatches = Object.values(json?.data?.matches || {});
    const events = rawMatches.map(m => {
      const stateMap = { pre: 'notstarted', live: 'inprogress', post: 'finished' };
      const statusType = stateMap[m.state] || 'notstarted';

      let minute = null;
      if (statusType === 'inprogress') {
        if (m.status === 'ht' || m.status === 'halftime') {
          minute = 45;
        } else if (m.periodStart) {
          const elapsed = Math.floor((Date.now() - Number(m.periodStart)) / 60000);
          const base = Number(m.periodId) === 2 ? 45 : 0;
          minute = Math.max(1, Math.min(120, base + Math.max(0, elapsed)));
        }
      }

      const hScore = m.score?.home !== null && m.score?.home !== undefined && m.score?.home !== ''
        ? Number(m.score.home) : null;
      const aScore = m.score?.away !== null && m.score?.away !== undefined && m.score?.away !== ''
        ? Number(m.score.away) : null;
      const htH = m.score?.ht?.home !== null && m.score?.ht?.home !== undefined
        ? Number(m.score.ht.home) : null;
      const htA = m.score?.ht?.away !== null && m.score?.ht?.away !== undefined
        ? Number(m.score.ht.away) : null;

      const statusTr = (st) => {
        const s = String(st || '').toLowerCase();
        if (s === 'ht' || s === 'halftime') return 'Devre Arası';
        if (s === 'ft' || s === 'finished') return 'Maç Sonu';
        if (s === 'minutes' || s === 'live') return 'Oynanıyor';
        return 'Canlı';
      };

      return {
        id: m.id,
        matchSlug: m.matchSlug || `${m.homeTeam?.slug || 'ev'}-vs-${m.awayTeam?.slug || 'dep'}`,
        source: 'mackolik',
        homeTeam: { name: m.homeTeam?.name || '' },
        awayTeam: { name: m.awayTeam?.name || '' },
        status: {
          type: statusType,
          description: statusTr(m.status)
        },
        homeScore: { current: statusType === 'notstarted' ? null : (hScore ?? 0), period1: htH },
        awayScore: { current: statusType === 'notstarted' ? null : (aScore ?? 0), period1: htA },
        liveMinute: minute,
        stats: {
          cornersHome: null,
          cornersAway: null,
          cardsHome: null,
          cardsAway: null
        }
      };
    });

    if (events.length === 0) {
      return { ok: false, error: 'Mackolik maç listesi boş' };
    }

    const data = { events };
    setCached(cacheKey, data);
    return { ok: true, source: 'mackolik', cached: false, data };
  } catch (err) {
    return { ok: false, error: err.message || 'Mackolik bağlantı hatası' };
  }
}

async function fetchEspnFallback(dateStr) {
  const compactDate = dateStr.replace(/-/g, '');
  const cacheKey = `espn:${compactDate}`;
  const cached = getCached(cacheKey, 20000);
  if (cached) return { ok: true, source: 'espn', cached: true, data: cached };

  const events = [];
  await Promise.all(ESPN_LEAGUES.map(async (slug) => {
    try {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${compactDate}`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' }
      });
      if (!res.ok) return;
      const json = await res.json();
      for (const ev of (json.events || [])) {
        const comp = ev.competitions?.[0];
        if (!comp) continue;
        const home = comp.competitors?.find(c => c.homeAway === 'home');
        const away = comp.competitors?.find(c => c.homeAway === 'away');
        if (!home || !away) continue;

        const state = ev.status?.type?.state; // 'pre' | 'in' | 'post'
        const statusType = state === 'in' ? 'inprogress' : state === 'post' ? 'finished' : 'notstarted';
        const clockStr = ev.status?.displayClock || '';
        const minuteMatch = clockStr.match(/^(\d+)/);
        const minute = statusType === 'inprogress' && minuteMatch ? Number(minuteMatch[1]) : null;

        const getStat = (compObj, statName) => {
          const s = (compObj.statistics || []).find(x => (x.name || '').toLowerCase() === statName);
          return s ? Number(s.displayValue) : null;
        };

        events.push({
          id: Number(ev.id) || ev.id,
          source: 'espn',
          homeTeam: { name: home.team?.displayName || home.team?.name || '' },
          awayTeam: { name: away.team?.displayName || away.team?.name || '' },
          status: {
            type: statusType,
            description: ev.status?.type?.shortDetail || ev.status?.type?.description || ''
          },
          homeScore: {
            current: statusType === 'notstarted' ? null : Number(home.score ?? 0),
            period1: null
          },
          awayScore: {
            current: statusType === 'notstarted' ? null : Number(away.score ?? 0),
            period1: null
          },
          liveMinute: minute,
          stats: {
            cornersHome: getStat(home, 'woncorners'),
            cornersAway: getStat(away, 'woncorners'),
            cardsHome: null,
            cardsAway: null
          }
        });
      }
    } catch {}
  }));

  if (events.length === 0) {
    return { ok: false, error: 'Canlı maç servisi yanıt vermedi' };
  }
  const data = { events };
  setCached(cacheKey, data);
  return { ok: true, source: 'espn', cached: false, data };
}

async function fetchSofaScore(apiPath, ttlMs = 20000) {
  const cached = getCached(apiPath, ttlMs);
  if (cached) return { ok: true, cached: true, data: cached };

  const url = `https://api.sofascore.com/api/v1${apiPath}`;
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'tr-TR,tr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Origin': 'https://www.sofascore.com',
        'Referer': 'https://www.sofascore.com/'
      }
    });

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: `SofaScore HTTP ${response.status}`
      };
    }

    const data = await response.json();
    setCached(apiPath, data);
    return { ok: true, cached: false, data };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: err.message || 'SofaScore bağlantı hatası'
    };
  }
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache',
    'Access-Control-Allow-Origin': '*'
  });
  res.end(body);
}

function serveStatic(req, res, pathname) {
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.normalize(filePath).replace(/^(\.\.[\/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, filePath);

  if (!fullPath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(fullPath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
      } else {
        res.writeHead(500);
        res.end('Internal Server Error');
      }
      return;
    }
    const ext = path.extname(fullPath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
      'Cache-Control': 'no-cache'
    });
    res.end(content);
  });
}

async function fetchMackolikMatchStats(matchId, matchSlug) {
  const cacheKey = `mkstats:${matchId}`;
  const cached = getCached(cacheKey, 7000);
  if (cached) return { ok: true, cached: true, data: cached };

  const slug = matchSlug || 'mac';
  const url = `https://www.mackolik.com/mac/${slug}/istatistik/${matchId}`;
  let lastErr = 'İstatistik alınamadı';

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Referer': 'https://www.mackolik.com/'
        }
      });
      if (!res.ok) {
        lastErr = `İstatistik verisi geçici olarak kapalı (${res.status})`;
        continue;
      }
      const html = await res.text();

      const stats = [];
      const seen = new Set();
      const regex = /<th[^>]*class="[^"]*Opta-Stats-Bars-Text[^"]*"[^>]*>([\s\S]*?)<\/th>\s*<\/tr>\s*<tr>\s*<td[^>]*class="[^"]*Opta-Outer[^"]*"[^>]*>([\s\S]*?)<\/td>[\s\S]*?<td[^>]*class="[^"]*Opta-Outer[^"]*"[^>]*>([\s\S]*?)<\/td>/gi;
      let match;
      while ((match = regex.exec(html)) !== null) {
        const label = match[1].replace(/<[^>]+>/g, '').trim();
        const home = match[2].replace(/<[^>]+>/g, '').trim();
        const away = match[3].replace(/<[^>]+>/g, '').trim();
        if (label && !seen.has(label)) {
          seen.add(label);
          stats.push({ label, home, away });
        }
      }

      const toNum = v => {
        const n = Number(String(v || '').replace(/[^\d.]/g, ''));
        return Number.isFinite(n) ? n : null;
      };
      const cornerRow = stats.find(s => s.label.toLowerCase() === 'korner');
      const yellowRow = stats.find(s => s.label.toLowerCase().includes('sarı kart'));
      const redRow = stats.find(s => s.label.toLowerCase().includes('kırmızı kart'));

      const summary = {
        cornersHome: cornerRow ? toNum(cornerRow.home) : null,
        cornersAway: cornerRow ? toNum(cornerRow.away) : null,
        cardsHome: (yellowRow || redRow) ? ((toNum(yellowRow?.home) || 0) + (toNum(redRow?.home) || 0)) : null,
        cardsAway: (yellowRow || redRow) ? ((toNum(yellowRow?.away) || 0) + (toNum(redRow?.away) || 0)) : null
      };

      const payload = { stats, summary, source: 'Canlı İstatistik' };
      setCached(cacheKey, payload);
      return { ok: true, cached: false, data: payload };
    } catch (err) {
      lastErr = 'Bağlantı geçici olarak yenileniyor...';
    }
  }
  return { ok: false, error: lastErr };
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = parsedUrl.pathname;

  // API Routes
  if (pathname === '/api/health') {
    return sendJson(res, 200, { ok: true, timestamp: new Date().toISOString() });
  }

  if (pathname === '/api/match-stats') {
    const id = parsedUrl.searchParams.get('id');
    const slug = parsedUrl.searchParams.get('slug') || 'mac';
    if (!id || !/^[a-z0-9_-]+$/i.test(id)) {
      return sendJson(res, 400, { ok: false, error: 'Geçersiz maç ID' });
    }
    const result = await fetchMackolikMatchStats(id, slug);
    return sendJson(res, 200, result);
  }

async function fetchIddaaLive() {
  const cacheKey = 'iddaa:live';
  const cached = getCached(cacheKey, 15000);
  if (cached) return { ok: true, cached: true, count: cached.length };
  try {
    const res = await fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    });
    if (!res.ok) return { ok: false };
    const j = await res.json();
    const events = j?.data?.events || [];
    setCached(cacheKey, events);
    return { ok: true, cached: false, count: events.length };
  } catch {
    return { ok: false };
  }
}

  if (pathname === '/api/sofascore/scheduled') {
    const date = parsedUrl.searchParams.get('date') || '2026-12-05';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return sendJson(res, 400, { ok: false, error: 'Geçersiz tarih formatı' });
    }
    // Çoklu Kaynak Birleştirme: Mackolik + ESPN (Korner & Çapraz Doğrulama) + SofaScore + iddaa Canlı
    const [mackolik, espn, iddaaLive] = await Promise.all([
      fetchMackolik(date),
      fetchEspnFallback(date),
      fetchIddaaLive()
    ]);

    const sources = {
      mackolik: Boolean(mackolik.ok),
      espn: Boolean(espn.ok),
      sofascore: false,
      iddaaLive: Boolean(iddaaLive.ok)
    };

    if (mackolik.ok) {
      // ESPN'den gelen korner verilerini Mackolik maçlarıyla zenginleştir
      const events = mackolik.data.events.map(ev => ({ ...ev, stats: { ...(ev.stats || {}) } }));
      if (espn.ok && Array.isArray(espn.data?.events)) {
        const norm = s => (s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        for (const ev of events) {
          const eh = norm(ev.homeTeam?.name);
          const ea = norm(ev.awayTeam?.name);
          const espnMatch = espn.data.events.find(x => {
            const xh = norm(x.homeTeam?.name);
            const xa = norm(x.awayTeam?.name);
            return (xh.includes(eh.slice(0, 5)) || eh.includes(xh.slice(0, 5))) &&
                   (xa.includes(ea.slice(0, 5)) || ea.includes(xa.slice(0, 5)));
          });
          if (espnMatch?.stats) {
            if (espnMatch.stats.cornersHome !== null) ev.stats.cornersHome = espnMatch.stats.cornersHome;
            if (espnMatch.stats.cornersAway !== null) ev.stats.cornersAway = espnMatch.stats.cornersAway;
            ev.verifiedSources = ['Mackolik', 'ESPN'];
          } else {
            ev.verifiedSources = ['Mackolik'];
          }
        }
      }
      return sendJson(res, 200, { ok: true, source: 'multi', sources, data: { events } });
    }

    if (espn.ok) {
      return sendJson(res, 200, { ...espn, sources });
    }

    const sofa = await fetchSofaScore(`/sport/football/scheduled-events/${date}`, 25000);
    if (sofa.ok) {
      sources.sofascore = true;
      return sendJson(res, 200, { ...sofa, source: 'sofascore', sources });
    }
    return sendJson(res, 200, { ok: false, sources, error: mackolik.error || 'Canlı kaynaklara ulaşılamadı' });
  }

  if (pathname === '/api/sofascore/live') {
    const result = await fetchSofaScore('/sport/football/events/live', 15000);
    return sendJson(res, 200, result);
  }

  const eventStatsMatch = pathname.match(/^\/api\/sofascore\/event\/(\d+)\/statistics$/);
  if (eventStatsMatch) {
    const eventId = eventStatsMatch[1];
    const result = await fetchSofaScore(`/event/${eventId}/statistics`, 20000);
    return sendJson(res, 200, result);
  }

  const eventMatch = pathname.match(/^\/api\/sofascore\/event\/(\d+)$/);
  if (eventMatch) {
    const eventId = eventMatch[1];
    const result = await fetchSofaScore(`/event/${eventId}`, 15000);
    return sendJson(res, 200, result);
  }

  // Static files
  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Iddaa & SofaScore Canlı Takip sunucusu çalışıyor: http://localhost:${PORT}`);
});
