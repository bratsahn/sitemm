// Resmi YouTube Canlı Maç Yayını Bulucu + Admin Özel Maç Yayın Linkleri (Her türlü link desteklenir)
const { getJsonKey, setJsonKey } = require('../lib/store');
const CUSTOM_STREAMS_KEY = 'iddaa_custom_streams_v1';

const HDR_YT = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9',
  'Cookie': 'SOCS=CAESEwgDEgk0ODE3Nzk3MjQaAmVuIAEaBgiA_LyaBg; CONSENT=YES+cb'
};

const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','spor','united','city','town','real','nk','ik','bk','if','utd','athletic','atletico','women','men']);

const FAKE_STREAM_RX = /\b(scoreboard|live score|score\s*&|match tracker|tracker|play[\s-]*by[\s-]*play|efootball|ea\s*fc|fc\s*2[456]|fifa\s*2[456]|pes\s*202|simulation|sim\b|watch\s*along|watchalong|reaction|commentary only|radio|prediction|betting tips|highlights|özet|press conference|post-match|pre-match)\b/i;

const OFFICIAL_CHANNEL_RX = /\b(a-leagues|aleagues|keepup|football australia|j\.?league|k\s*league|afc\s|fifa|uefa|conmebol|concacaf|dazn|onefootball|trt\s*spor|a\s*spor|tff|usl|mls|nwsl|espn|cbs sports|tnt sports|bein|nzf|new zealand football|bundesliga|serie a|laliga|ligue 1|eredivisie|liga portugal|fa cup|efl)\b/i;

// Resmi canlı yayın yapan lig kanalları (RSS channelId'si olanlar EU/coğrafi kısıt olmadan %100 çalışır)
const OFFICIAL_SOURCES = [
  {
    rx: /avustralya|australia|a-?lig|a-?league|wellington|adelaide|sydney|melbourne|brisbane|perth|newcastle jets|central coast|macarthur|auckland/i,
    rss: [{ channelId: 'UCzRogd_oK3bzKvAW-4aLuPQ', name: 'A-Leagues' }],
    handles: ['@aleagues', '@FootballAustralia']
  },
  { rx: /japonya|japan|j-?lig|j\.?league/i, rss: [], handles: ['@JLEAGUEInternational'] },
  { rx: /kore|korea|k-?lig|k\s*league/i, rss: [], handles: ['@KLEAGUE'] },
  { rx: /asya|afc|champions league elite|afc cup/i, rss: [], handles: ['@TheAFCHub'] },
  { rx: /abd|usa|usl/i, rss: [], handles: ['@USL'] },
  { rx: /türkiye|turkiye|tff|ziraat|kupa/i, rss: [], handles: ['@ASpor', '@TRTSpor'] }
];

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
  return norm(s).split(' ').filter(w => w.length >= 3 && !STOP.has(w));
}

function titleMatchesBothTeams(title, home, away) {
  const nt = norm(title);
  const th = tokens(home);
  const ta = tokens(away);
  if (!th.length || !ta.length) return false;
  const hOk = th.some(w => nt.includes(w));
  const aOk = ta.some(w => nt.includes(w));
  return hOk && aOk;
}

function extractYtInitialData(html) {
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) return null;
  try {
    return JSON.parse(m[1]);
  } catch {
    return null;
  }
}

async function fetchChannelRss(channelId, channelName) {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`, {
      headers: { 'User-Agent': HDR_YT['User-Agent'] }
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const out = [];
    const rx = /<entry>[\s\S]*?<yt:videoId>([^<]+)<\/yt:videoId>[\s\S]*?<title>([^<]+)<\/title>[\s\S]*?<updated>([^<]+)<\/updated>[\s\S]*?<\/entry>/g;
    let m;
    const now = Date.now();
    while ((m = rx.exec(xml)) !== null) {
      const updMs = Date.parse(m[3]);
      // Planlanan canlı yayınlar günler önceden oluşturulabildiği için son 14 gün updated penceresi kullan
      if (Number.isFinite(updMs) && now - updMs > 14 * 24 * 3600 * 1000) continue;
      out.push({
        videoId: m[1].trim(),
        title: m[2].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim(),
        channel: channelName,
        verified: true,
        officialHandle: true
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchChannelLiveStreams(handle) {
  try {
    const res = await fetch(`https://www.youtube.com/${handle}/streams`, { headers: HDR_YT });
    if (!res.ok) return [];
    const html = await res.text();
    const data = extractYtInitialData(html);
    if (!data) return [];

    const channelName = data?.metadata?.channelMetadataRenderer?.title || handle;
    const tabs = data?.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
    const streamsTab = tabs.find(t => t.tabRenderer?.selected) || tabs.find(t => /live|streams|canlı/i.test(t.tabRenderer?.title || ''));
    const items = streamsTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

    const liveList = [];
    for (const it of items) {
      const vr = it.richItemRenderer?.content?.videoRenderer;
      if (!vr || !vr.videoId) continue;
      const title = vr.title?.runs?.map(r => r.text).join('') || '';
      const badges = (vr.badges || []).map(b => b.metadataBadgeRenderer?.label || '').join(' ');
      const overlayStyle = (vr.thumbnailOverlays || []).map(o => o.thumbnailOverlayTimeStatusRenderer?.style || '').join(' ');
      const isLive = /live|canlı/i.test(badges) || overlayStyle.includes('LIVE');
      if (!isLive) continue;
      liveList.push({ videoId: vr.videoId, title, channel: channelName, verified: true, officialHandle: true });
    }
    return liveList;
  } catch {
    return [];
  }
}

async function searchYouTubeLive(query) {
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgJAAQ%253D%253D`;
  const res = await fetch(url, { headers: HDR_YT });
  if (!res.ok) return [];
  const html = await res.text();
  const data = extractYtInitialData(html);
  if (!data) return [];

  const sections = data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
  const results = [];
  for (const sec of sections) {
    for (const item of (sec.itemSectionRenderer?.contents || [])) {
      const vr = item.videoRenderer;
      if (!vr || !vr.videoId) continue;
      const title = vr.title?.runs?.map(r => r.text).join('') || '';
      const channel = vr.ownerText?.runs?.map(r => r.text).join('') || '';
      const badges = (vr.badges || []).map(b => b.metadataBadgeRenderer?.label || '').join(' ');
      const ownerBadges = (vr.ownerBadges || []).map(b => b.metadataBadgeRenderer?.tooltip || b.metadataBadgeRenderer?.style || '').join(' ');
      const isLive = /live|canlı/i.test(badges) || (vr.thumbnailOverlays || []).some(o => o.thumbnailOverlayTimeStatusRenderer?.style === 'LIVE');
      const verified = /verified|official/i.test(ownerBadges);
      if (!isLive) continue;
      results.push({ videoId: vr.videoId, title, channel, verified, officialHandle: false });
    }
  }
  return results;
}

function normalizeStreamUrl(rawUrl) {
  const u = String(rawUrl || '').trim();
  if (!/^https?:\/\//i.test(u)) return null;

  // YouTube watch / live / youtu.be linklerini embed formatına çevir
  const ytMatch = u.match(/(?:youtube\.com\/(?:watch\?v=|live\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) {
    return {
      watchUrl: u,
      embedUrl: `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1&rel=0`,
      isYouTube: true
    };
  }
  return {
    watchUrl: u,
    embedUrl: u,
    isYouTube: false
  };
}

function customLinkMatches(item, home, away) {
  const hTok = tokens(home);
  const aTok = tokens(away);
  const ih = norm(item.home);
  const ia = norm(item.away);
  const hOk = hTok.some(w => ih.includes(w)) || norm(home).includes(ih) || ih.includes(norm(home));
  const aOk = aTok.some(w => ia.includes(w)) || norm(away).includes(ia) || ia.includes(norm(away));
  return hOk && aOk;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');
  if (req.method === 'OPTIONS') return res.status(200).end();

  // ADMIN ÖZEL LİNK EKLEME / SİLME / LİSTELEME (POST)
  if (req.method === 'POST') {
    res.setHeader('Cache-Control', 'no-store');
    const expectedPass = process.env.ADMIN_PASSWORD || 'bratsahn2026';
    const provided = (req.headers['x-admin-key'] || '').trim();
    if (!provided || provided !== expectedPass) {
      return res.status(401).json({ ok: false, error: 'Yetkisiz istek' });
    }
    try {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const action = String(body.action || 'add');
      const list = (await getJsonKey(CUSTOM_STREAMS_KEY, null)) || [];

      if (action === 'list') {
        return res.status(200).json({ ok: true, links: list });
      }
      if (action === 'delete') {
        const id = String(body.id || '');
        const next = list.filter(x => x.id !== id);
        await setJsonKey(CUSTOM_STREAMS_KEY, next, 3 * 86400);
        return res.status(200).json({ ok: true, links: next });
      }

      // action === 'add'
      const home = String(body.home || '').trim().slice(0, 60);
      const away = String(body.away || '').trim().slice(0, 60);
      const label = String(body.label || 'Özel Canlı Yayın').trim().slice(0, 40);
      const parsed = normalizeStreamUrl(body.url);
      if (!home || !away || !parsed) {
        return res.status(200).json({ ok: false, error: 'Ev sahibi, deplasman ve geçerli https:// link gerekli.' });
      }

      const entry = {
        id: 'cs_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        home,
        away,
        label,
        watchUrl: parsed.watchUrl,
        embedUrl: parsed.embedUrl,
        isYouTube: parsed.isYouTube,
        createdAt: Date.now()
      };
      // Aynı maçta eski link varsa yenisiyle değiştir
      const filtered = list.filter(x => !customLinkMatches(x, home, away));
      filtered.unshift(entry);
      if (filtered.length > 50) filtered.length = 50;
      await setJsonKey(CUSTOM_STREAMS_KEY, filtered, 3 * 86400);
      return res.status(200).json({ ok: true, entry, links: filtered });
    } catch (err) {
      return res.status(200).json({ ok: false, error: err.message || 'Link kayıt hatası' });
    }
  }

  try {
    const home = (req.query && req.query.home) || '';
    const away = (req.query && req.query.away) || '';
    const league = (req.query && req.query.league) || '';
    res.setHeader('Cache-Control', 's-maxage=30, stale-while-revalidate=60');

    if (!home || !away) {
      return res.status(200).json({ ok: false });
    }

    // 0. ÖNCELİK: Admin tarafından eklenmiş özel maç yayın linki (YouTube, Twitch, TV sitesi veya herhangi bir https:// link)
    const customList = (await getJsonKey(CUSTOM_STREAMS_KEY, null)) || [];
    const customHit = customList.find(item => customLinkMatches(item, home, away));
    if (customHit) {
      return res.status(200).json({
        ok: true,
        isCustom: true,
        isYouTube: Boolean(customHit.isYouTube),
        videoId: null,
        title: `${customHit.home} - ${customHit.away}`,
        channel: customHit.label || 'Özel Yayın',
        verified: true,
        embedUrl: customHit.embedUrl,
        watchUrl: customHit.watchUrl
      });
    }

    if (req.query && req.query.customOnly === '1') {
      return res.status(200).json({ ok: false });
    }

    const hay = `${home} ${away} ${league}`;
    const rssTargets = [];
    const matchedHandles = [];
    for (const entry of OFFICIAL_SOURCES) {
      if (entry.rx.test(hay)) {
        for (const r of (entry.rss || [])) {
          if (!rssTargets.some(x => x.channelId === r.channelId)) rssTargets.push(r);
        }
        for (const h of (entry.handles || [])) {
          if (!matchedHandles.includes(h)) matchedHandles.push(h);
        }
      }
    }

    // "Wellington P." / "Adelaide Utd" gibi kısaltmaları temizleyip ana takım kelimeleriyle ara
    const cleanSearch = [...tokens(home), ...tokens(away)].join(' ') || `${home} ${away}`;

    const [rssResults, handleResults, searchResults] = await Promise.all([
      Promise.all(rssTargets.map(r => fetchChannelRss(r.channelId, r.name))).then(arr => arr.flat()),
      Promise.all(matchedHandles.map(h => fetchChannelLiveStreams(h))).then(arr => arr.flat()),
      searchYouTubeLive(cleanSearch)
    ]);

    const combined = [...rssResults, ...handleResults, ...searchResults];
    const seen = new Set();
    const candidates = [];
    for (const v of combined) {
      if (seen.has(v.videoId)) continue;
      seen.add(v.videoId);
      if (!titleMatchesBothTeams(v.title, home, away)) continue;
      if (FAKE_STREAM_RX.test(v.title) || FAKE_STREAM_RX.test(v.channel)) continue;

      let rank = 0;
      if (v.officialHandle) rank += 250;
      if (v.verified) rank += 80;
      if (OFFICIAL_CHANNEL_RX.test(v.channel)) rank += 60;
      if (OFFICIAL_CHANNEL_RX.test(v.title)) rank += 20;
      candidates.push({ ...v, rank });
    }

    candidates.sort((a, b) => b.rank - a.rank);

    if (candidates.length === 0) {
      return res.status(200).json({ ok: false });
    }

    const best = candidates[0];
    return res.status(200).json({
      ok: true,
      videoId: best.videoId,
      title: best.title,
      channel: best.channel,
      verified: best.verified,
      embedUrl: `https://www.youtube.com/embed/${best.videoId}?autoplay=1&rel=0`,
      watchUrl: `https://www.youtube.com/watch?v=${best.videoId}`
    });
  } catch {
    return res.status(200).json({ ok: false });
  }
};
