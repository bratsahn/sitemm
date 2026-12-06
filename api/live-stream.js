// Resmi / Temiz YouTube Canlı Maç Yayını Bulucu (Sahte skorboard & oyun yayınlarını filtreler)
const HDR_YT = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept-Language': 'en-US,en;q=0.9,tr;q=0.8'
};

const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','spor','united','city','town','real','fk','nk','ik','bk','if','utd','athletic','atletico']);

const FAKE_STREAM_RX = /\b(scoreboard|live score|score\s*&|match tracker|tracker|play[\s-]*by[\s-]*play|efootball|ea\s*fc|fc\s*2[456]|fifa\s*2[456]|pes\s*202|simulation|sim\b|watch\s*along|watchalong|reaction|commentary only|radio|prediction|betting tips|highlights|özet)\b/i;

const OFFICIAL_CHANNEL_RX = /\b(a-leagues|aleagues|keepup|football australia|j\.?league|k\s*league|afc\s|fifa|uefa|conmebol|concacaf|dazn|onefootball|trt\s*spor|a\s*spor|tff|usl|mls|nwsl|espn|cbs sports|tnt sports|bein|nzf|new zealand football|bundesliga|serie a|laliga|ligue 1|eredivisie|liga portugal|fa cup|efl)\b/i;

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

async function searchYouTubeLive(query) {
  // sp=EgJAAQ%253D%253D => YouTube "Şu An Canlı (Live)" filtresi
  const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&sp=EgJAAQ%253D%253D`;
  const res = await fetch(url, { headers: HDR_YT });
  if (!res.ok) return [];
  const html = await res.text();
  const m = html.match(/var ytInitialData = (\{[\s\S]*?\});<\/script>/);
  if (!m) return [];

  let data;
  try {
    data = JSON.parse(m[1]);
  } catch {
    return [];
  }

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
      results.push({ videoId: vr.videoId, title, channel, verified });
    }
  }
  return results;
}

module.exports = async function handler(req, res) {
  try {
    const home = (req.query && req.query.home) || '';
    const away = (req.query && req.query.away) || '';
    const league = (req.query && req.query.league) || '';
    res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=120');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (!home || !away) {
      return res.status(200).json({ ok: false });
    }

    const q = `${home} ${away} ${league}`.trim();
    let list = await searchYouTubeLive(q);
    if (list.length === 0 && league) {
      list = await searchYouTubeLive(`${home} ${away}`);
    }

    const candidates = list
      .filter(v => titleMatchesBothTeams(v.title, home, away))
      .filter(v => !FAKE_STREAM_RX.test(v.title) && !FAKE_STREAM_RX.test(v.channel))
      .map(v => {
        let rank = 0;
        if (v.verified) rank += 50;
        if (OFFICIAL_CHANNEL_RX.test(v.channel) || OFFICIAL_CHANNEL_RX.test(v.title)) rank += 40;
        if (/full match|live stream|canlı yayın/i.test(v.title)) rank += 10;
        return { ...v, rank };
      })
      .sort((a, b) => b.rank - a.rank);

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
