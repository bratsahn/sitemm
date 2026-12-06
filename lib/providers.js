// Paylaşılan Canlı Veri Sağlayıcıları (Mackolik + ESPN + iddaa Canlı + Canlı İstatistik)
const ESPN_LEAGUES = [
  'eng.1', 'eng.2', 'fra.1', 'ita.1', 'esp.1', 'ger.1', 'ger.2',
  'por.1', 'tur.1', 'ned.1', 'bel.1', 'sco.1', 'aus.1',
  'gre.1', 'sui.1', 'aut.1', 'mex.1', 'bra.1', 'arg.1', 'col.1', 'usa.1',
  'uefa.champions', 'uefa.europa', 'uefa.europa.conf'
];

const HDR_MACKOLIK = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Accept': 'application/json, text/plain, */*',
  'Referer': 'https://www.mackolik.com/'
};

function formatMatchClock(periodId, elapsedMin, isHT, extraStage) {
  if (isHT) return { minute: 45, minuteDisplay: 'Devre arası' };
  if (extraStage === '42') return { minute: 105, minuteDisplay: 'Uzatma İY' };
  if (extraStage === '8' || extraStage === '50' || periodId === 5) return { minute: 120, minuteDisplay: 'Penaltılar' };
  if (elapsedMin === null || elapsedMin === undefined) return { minute: null, minuteDisplay: null };

  const el = Math.max(0, elapsedMin);
  if (periodId === 1) {
    if (el > 45) return { minute: 45, minuteDisplay: `45+${Math.min(18, el - 45)}'` };
    return { minute: Math.max(1, el), minuteDisplay: `${Math.max(1, el)}'` };
  }
  if (periodId === 2) {
    const m = 45 + el;
    if (m > 90) return { minute: 90, minuteDisplay: `90+${Math.min(20, m - 90)}'` };
    return { minute: Math.max(46, m), minuteDisplay: `${Math.max(46, m)}'` };
  }
  if (periodId === 3) {
    const m = 90 + el;
    if (m > 105) return { minute: 105, minuteDisplay: `Uzatma 105+${Math.min(10, m - 105)}'` };
    return { minute: Math.max(91, m), minuteDisplay: `Uzatma ${Math.max(91, m)}'` };
  }
  if (periodId === 4) {
    const m = 105 + el;
    if (m > 120) return { minute: 120, minuteDisplay: `Uzatma 120+${Math.min(10, m - 120)}'` };
    return { minute: Math.max(106, m), minuteDisplay: `Uzatma ${Math.max(106, m)}'` };
  }
  return { minute: Math.max(1, Math.min(120, el)), minuteDisplay: `${Math.max(1, Math.min(120, el))}'` };
}

function statusTr(st) {
  const s = String(st || '').toLowerCase();
  if (s === 'ht' || s === 'halftime') return 'Devre Arası';
  if (s === 'ft' || s === 'finished') return 'Maç Sonu';
  if (s === 'aet') return 'Uzatma Sonu';
  if (s === 'pen' || s === 'penalties') return 'Penaltılar';
  if (s === 'et' || s === 'extratime') return 'Uzatma';
  if (s === 'minutes' || s === 'live') return 'Oynanıyor';
  return 'Canlı';
}

async function fetchMackolik(dateStr) {
  try {
    const url = `https://www.mackolik.com/perform/p0/ajax/components/competition/livescores/json?sports[]=Soccer&matchDate=${dateStr}`;
    const res = await fetch(url, { headers: HDR_MACKOLIK });
    if (!res.ok) return { ok: false, status: res.status, error: `Mackolik HTTP ${res.status}` };
    const json = await res.json();
    const rawMatches = Object.values(json?.data?.matches || {});
    const events = rawMatches.map(m => {
      const stateMap = { pre: 'notstarted', live: 'inprogress', post: 'finished' };
      const statusType = stateMap[m.state] || 'notstarted';

      const stLow = String(m.status || '').toLowerCase();
      const subLow = String(m.substate || '').toLowerCase();
      const isHT = stLow === 'ht' || stLow === 'halftime' || subLow === 'ht' || subLow === 'halftime' || m.statusBoxContent === 'İY';
      const pId = m.periodId ? Number(m.periodId) : null;
      let minute = null;
      let minuteDisplay = null;
      if (statusType === 'inprogress') {
        const elapsed = m.periodStart ? Math.floor((Date.now() - Number(m.periodStart)) / 60000) : null;
        const clk = formatMatchClock(pId || 1, elapsed, isHT, null);
        minute = clk.minute;
        minuteDisplay = clk.minuteDisplay;
      }

      const hScore = m.score?.home !== null && m.score?.home !== undefined && m.score?.home !== '' ? Number(m.score.home) : null;
      const aScore = m.score?.away !== null && m.score?.away !== undefined && m.score?.away !== '' ? Number(m.score.away) : null;
      const htH = m.score?.ht?.home !== null && m.score?.ht?.home !== undefined ? Number(m.score.ht.home) : null;
      const htA = m.score?.ht?.away !== null && m.score?.ht?.away !== undefined ? Number(m.score.ht.away) : null;

      return {
        id: m.id,
        iddaaCode: m.iddaaCode ? Number(m.iddaaCode) : null,
        matchSlug: m.matchSlug || `${m.homeTeam?.slug || 'ev'}-vs-${m.awayTeam?.slug || 'dep'}`,
        source: 'mackolik',
        homeTeam: { name: m.homeTeam?.name || '' },
        awayTeam: { name: m.awayTeam?.name || '' },
        status: { type: statusType, description: isHT ? 'Devre Arası' : statusTr(m.status) },
        homeScore: { current: statusType === 'notstarted' ? null : (hScore ?? 0), period1: htH },
        awayScore: { current: statusType === 'notstarted' ? null : (aScore ?? 0), period1: htA },
        liveMinute: minute,
        minuteDisplay,
        periodId: pId,
        isHT,
        stats: { cornersHome: null, cornersAway: null, cardsHome: null, cardsAway: null }
      };
    });

    if (events.length === 0) return { ok: false, error: 'Mackolik maç listesi boş' };
    return { ok: true, source: 'mackolik', data: { events } };
  } catch (err) {
    return { ok: false, error: err.message || 'Mackolik bağlantı hatası' };
  }
}

let espnDayCache = { date: '', ts: 0, res: null };

async function fetchEspnFallback(dateStr) {
  // 5 dk önbellek — her 10 saniyede 24 ayrı ESPN isteği atıp CPU yakmayı engeller
  if (espnDayCache.date === dateStr && Date.now() - espnDayCache.ts < 300000 && espnDayCache.res) {
    return espnDayCache.res;
  }
  const compactDate = dateStr.replace(/-/g, '');
  const events = [];
  await Promise.all(ESPN_LEAGUES.map(async (slug) => {
    try {
      const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${compactDate}`;
      const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' } });
      if (!res.ok) return;
      const json = await res.json();
      for (const ev of (json.events || [])) {
        const comp = ev.competitions?.[0];
        if (!comp) continue;
        const home = comp.competitors?.find(c => c.homeAway === 'home');
        const away = comp.competitors?.find(c => c.homeAway === 'away');
        if (!home || !away) continue;

        const state = ev.status?.type?.state;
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
          espnId: String(ev.id),
          espnLeague: slug,
          source: 'espn',
          homeTeam: { name: home.team?.displayName || home.team?.name || '' },
          awayTeam: { name: away.team?.displayName || away.team?.name || '' },
          status: { type: statusType, description: statusTr(ev.status?.type?.shortDetail) },
          homeScore: { current: statusType === 'notstarted' ? null : Number(home.score ?? 0), period1: null },
          awayScore: { current: statusType === 'notstarted' ? null : Number(away.score ?? 0), period1: null },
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

  if (events.length === 0) return { ok: false, error: 'Yedek servis yanıt vermedi' };
  const result = { ok: true, source: 'espn', data: { events } };
  espnDayCache = { date: dateStr, ts: Date.now(), res: result };
  return result;
}

async function fetchIddaaLive() {
  try {
    const res = await fetch('https://sportsbookv2.iddaa.com/sportsbook/events?st=1&type=1&version=0', {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' }
    });
    if (!res.ok) return { ok: false, map: {} };
    const j = await res.json();
    const events = j?.data?.events || [];
    const map = {};
    for (const ev of events) {
      const lo = {};
      for (const m of (ev.m || [])) {
        const getVal = (name) => {
          const f = (m.o || []).find(x => String(x.n) === name);
          return f && Number(f.odd) > 1.01 ? Number(f.odd) : null;
        };
        if (m.st === 4) {
          if (getVal('1')) lo.MS_1 = getVal('1');
          if (getVal('0')) lo.MS_0 = getVal('0');
          if (getVal('2')) lo.MS_2 = getVal('2');
        }
        if (m.st === 14 && (m.sov === '1.5' || m.sov === '2.5' || m.sov === '3.5')) {
          const key = m.sov.replace('.', '');
          if (getVal('Alt')) lo[`OU_${key}_A`] = getVal('Alt');
          if (getVal('Üst')) lo[`OU_${key}_U`] = getVal('Üst');
        }
        if (m.st === 131) {
          if (getVal('Var')) lo.KG_VAR = getVal('Var');
          if (getVal('Yok')) lo.KG_YOK = getVal('Yok');
        }
      }
      if (Object.keys(lo).length > 0) map[Number(ev.i)] = lo;
    }
    return { ok: true, count: events.length, map };
  } catch {
    return { ok: false, map: {} };
  }
}

async function fetchMackolikMatchStats(matchId, matchSlug) {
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
        lastErr = `İstatistik geçici olarak kapalı (${res.status})`;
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

      return { ok: true, data: { stats, summary, source: 'Canlı İstatistik' } };
    } catch {
      lastErr = 'Bağlantı yenileniyor...';
    }
  }
  return { ok: false, error: lastErr };
}

const ESPN_STAT_TR = [
  ['possessionPct', 'Possession', 'Topla Oynama', true],
  ['totalShots', 'SHOTS', 'Toplam Şut', false],
  ['shotsOnTarget', 'ON GOAL', 'İsabetli Şut', false],
  ['blockedShots', 'Blocked Shots', 'Engellenen Şut', false],
  ['wonCorners', 'Corner Kicks', 'Korner', false],
  ['saves', 'Saves', 'Kurtarış', false],
  ['totalPasses', 'Passes', 'Toplam Pas', false],
  ['accuratePasses', 'Accurate Passes', 'İsabetli Pas', false],
  ['totalCrosses', 'Crosses', 'Toplam Orta', false],
  ['offsides', 'Offsides', 'Ofsayt', false],
  ['foulsCommitted', 'Fouls', 'Faul', false],
  ['yellowCards', 'Yellow Cards', 'Sarı Kart', false],
  ['redCards', 'Red Cards', 'Kırmızı Kart', false]
];

const POS_TR = { G: 'KL', GK: 'KL', D: 'DF', DF: 'DF', M: 'OS', MF: 'OS', F: 'FV', FW: 'FV' };

function parseEspnRosters(json) {
  const rosters = json?.rosters || [];
  if (rosters.length < 2) return null;
  const homeR = rosters.find(r => r.homeAway === 'home') || rosters[0];
  const awayR = rosters.find(r => r.homeAway === 'away') || rosters[1];

  const extractSide = (r) => {
    const list = Array.isArray(r?.roster) ? r.roster : [];
    const mapPlayer = (p) => ({
      name: p.athlete?.shortName || p.athlete?.displayName || '',
      jersey: p.jersey || '',
      pos: POS_TR[(p.position?.abbreviation || '').toUpperCase()] || (p.position?.abbreviation || ''),
      subbedOut: Boolean(p.subbedOut),
      subbedIn: Boolean(p.subbedIn)
    });
    const starters = list.filter(p => p.starter).map(mapPlayer).filter(p => p.name);
    const subs = list.filter(p => !p.starter).map(mapPlayer).filter(p => p.name);
    return {
      team: r?.team?.displayName || '',
      formation: r?.formation || '',
      starters,
      subs
    };
  };

  const home = extractSide(homeR);
  const away = extractSide(awayR);
  if (home.starters.length === 0 && away.starters.length === 0) return null;
  return { home, away };
}

async function fetchEspnLineups(espnId, espnLeague) {
  try {
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(espnLeague)}/summary?event=${encodeURIComponent(espnId)}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' } });
    if (!res.ok) return null;
    const json = await res.json();
    return parseEspnRosters(json);
  } catch {
    return null;
  }
}

async function fetchEspnMatchStats(espnId, espnLeague) {
  try {
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${encodeURIComponent(espnLeague)}/summary?event=${encodeURIComponent(espnId)}`;
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Accept': 'application/json' } });
    if (!res.ok) return { ok: false, error: `Canlı istatistik (${res.status})` };
    const json = await res.json();
    const teams = json?.boxscore?.teams || [];
    if (teams.length < 2) return { ok: false, error: 'İstatistik verisi henüz oluşmadı' };

    const homeTeam = teams.find(t => t.homeAway === 'home') || teams[0];
    const awayTeam = teams.find(t => t.homeAway === 'away') || teams[1];

    const findStat = (teamObj, key, labelAlt) => {
      const list = teamObj.statistics || [];
      const found = list.find(s => s.name === key || s.label === labelAlt);
      return found ? found.displayValue : null;
    };

    const stats = [];
    for (const [key, labelAlt, trLabel, isPct] of ESPN_STAT_TR) {
      const hv = findStat(homeTeam, key, labelAlt);
      const av = findStat(awayTeam, key, labelAlt);
      if (hv !== null && av !== null) {
        stats.push({
          label: trLabel,
          home: isPct ? `%${Math.round(Number(hv))}` : String(hv),
          away: isPct ? `%${Math.round(Number(av))}` : String(av)
        });
      }
    }

    const toNum = v => {
      const n = Number(v);
      return Number.isFinite(n) ? n : null;
    };
    const cH = toNum(findStat(homeTeam, 'wonCorners', 'Corner Kicks'));
    const cA = toNum(findStat(awayTeam, 'wonCorners', 'Corner Kicks'));
    const yH = toNum(findStat(homeTeam, 'yellowCards', 'Yellow Cards')) || 0;
    const yA = toNum(findStat(awayTeam, 'yellowCards', 'Yellow Cards')) || 0;
    const rH = toNum(findStat(homeTeam, 'redCards', 'Red Cards')) || 0;
    const rA = toNum(findStat(awayTeam, 'redCards', 'Red Cards')) || 0;

    // Goller, asistler ve kartlar (keyEvents)
    const homeId = String(homeTeam.team?.id || '');
    const keyEvents = [];
    for (const ke of (json?.keyEvents || [])) {
      const tText = String(ke.type?.text || '').toLowerCase();
      const isGoal = Boolean(ke.scoringPlay) || tText.includes('goal') || tText.includes('penalty - scored');
      const isYellow = tText.includes('yellow card');
      const isRed = tText.includes('red card');
      if (!isGoal && !isYellow && !isRed) continue;

      const participants = (ke.participants || [])
        .map(p => p.athlete?.displayName)
        .filter(Boolean);
      const player = participants[0] || '';
      let assist = isGoal && participants.length > 1 ? participants[1] : null;
      if (!assist && isGoal && typeof ke.text === 'string') {
        const mAssist = ke.text.match(/Assisted by ([^.]+)/i);
        if (mAssist) assist = mAssist[1].trim();
      }

      let kind = 'goal';
      let labelTr = 'Gol';
      if (isGoal) {
        if (tText.includes('own')) labelTr = 'Kendi kalesine';
        else if (tText.includes('penalty')) labelTr = 'Penaltı';
      } else if (isRed) {
        kind = 'red';
        labelTr = 'Kırmızı kart';
      } else if (isYellow) {
        kind = 'yellow';
        labelTr = 'Sarı kart';
      }

      keyEvents.push({
        minute: ke.clock?.displayValue || '',
        kind,
        label: labelTr,
        player,
        assist,
        team: ke.team?.displayName || '',
        side: String(ke.team?.id || '') === homeId ? 'home' : 'away'
      });
    }

    const lineups = parseEspnRosters(json);

    return {
      ok: true,
      data: {
        stats,
        events: keyEvents,
        lineups,
        summary: {
          cornersHome: cH,
          cornersAway: cA,
          cardsHome: yH + rH,
          cardsAway: yA + rA
        },
        source: 'Canlı İstatistik'
      }
    };
  } catch {
    return { ok: false, error: 'İstatistik bağlantısı yenileniyor...' };
  }
}

const HDR_FLASHSCORE = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'x-fsign': 'SW9D1eZo',
  'Referer': 'https://www.flashscore.com.tr/',
  'Origin': 'https://www.flashscore.com.tr'
};

const FS_STAT_TR = {
  'expected goals (xg)': 'Gol Beklentisi (xG)',
  'ball possession': 'Topla Oynama',
  'total shots': 'Toplam Şut',
  'goal attempts': 'Toplam Şut',
  'shots on target': 'İsabetli Şut',
  'shots on goal': 'İsabetli Şut',
  'shots off target': 'İsabetsiz Şut',
  'shots off goal': 'İsabetsiz Şut',
  'blocked shots': 'Engellenen Şut',
  'big chances': 'Büyük Şans',
  'corner kicks': 'Korner',
  'goalkeeper saves': 'Kurtarış',
  'offsides': 'Ofsayt',
  'fouls': 'Faul',
  'yellow cards': 'Sarı Kart',
  'red cards': 'Kırmızı Kart',
  'passes': 'Toplam Pas',
  'total passes': 'Toplam Pas',
  'accurate passes': 'İsabetli Pas',
  'completed passes': 'İsabetli Pas',
  'shots inside the box': 'Ceza Sahası İçi Şut',
  'shots outside the box': 'Ceza Sahası Dışı Şut',
  'dangerous attacks': 'Tehlikeli Atak',
  'attacks': 'Atak',
  'free kicks': 'Serbest Vuruş',
  'crosses': 'Orta',
  'hit the woodwork': 'Direkten Dönen'
};

let fsFeedCache = { ts: 0, events: [] };

async function fetchFlashscoreFeed() {
  try {
    // 5 sn önbellek — O(N+M) indeks sayesinde kotayı korurken canlı golleri anlık yakalar
    if (Date.now() - fsFeedCache.ts < 5000 && fsFeedCache.events.length > 0) {
      return { ok: true, events: fsFeedCache.events };
    }
    const res = await fetch('https://global.flashscore.ninja/2/x/feed/f_1_0_3_tr_1', {
      headers: HDR_FLASHSCORE
    });
    if (!res.ok) return { ok: false, events: [] };
    const text = await res.text();
    const parts = text.split('~AA÷');
    const events = [];
    for (let i = 1; i < parts.length; i++) {
      const blk = parts[i];
      const fsId = blk.slice(0, blk.indexOf('¬'));
      if (!fsId || fsId.length < 5) continue;
      const getField = (key) => {
        const idx = blk.indexOf(`¬${key}÷`);
        if (idx === -1) return '';
        const start = idx + key.length + 2;
        const end = blk.indexOf('¬', start);
        return end === -1 ? blk.slice(start) : blk.slice(start, end);
      };
      const home = getField('AE') || getField('CX');
      const away = getField('AF');
      if (!home || !away) continue;
      const ab = getField('AB'); // 1=pre, 2=live, 3=ft
      const ac = getField('AC'); // 12=1.yarı, 38=İY, 13=2.yarı, 6=Uz1, 42=UzİY, 7=Uz2, 8/50=Pen, 3=MS, 10=UzMS, 11=PenMS
      const agRaw = getField('AG');
      const ahRaw = getField('AH');
      const aoRaw = getField('AO');
      const homeScore = agRaw !== '' && /^\d+$/.test(agRaw) ? Number(agRaw) : null;
      const awayScore = ahRaw !== '' && /^\d+$/.test(ahRaw) ? Number(ahRaw) : null;
      let minute = null;
      let minuteDisplay = null;
      if (ab === '2') {
        const fsPeriod = ac === '12' ? 1 : ac === '13' ? 2 : ac === '6' ? 3 : ac === '7' ? 4 : (ac === '8' || ac === '50') ? 5 : 1;
        const elapsed = (aoRaw && /^\d+$/.test(aoRaw)) ? Math.floor((Date.now() / 1000 - Number(aoRaw)) / 60) : null;
        const clk = formatMatchClock(fsPeriod, elapsed, ac === '38', ac);
        minute = clk.minute;
        minuteDisplay = clk.minuteDisplay;
      }
      events.push({
        fsId,
        home,
        away,
        status: ab,
        stage: ac,
        isHT: ac === '38',
        isET: ac === '6' || ac === '7' || ac === '42' || ac === '8' || ac === '50',
        homeScore,
        awayScore,
        minute,
        minuteDisplay
      });
    }
    if (events.length > 0) {
      fsFeedCache = { ts: Date.now(), events };
    }
    return { ok: events.length > 0, events };
  } catch {
    return { ok: false, events: [] };
  }
}

async function fetchFlashscoreMatchStats(fsId) {
  try {
    const [stRes, evRes] = await Promise.all([
      fetch(`https://global.flashscore.ninja/2/x/feed/df_st_1_${encodeURIComponent(fsId)}`, { headers: HDR_FLASHSCORE }).then(r => r.ok ? r.text() : '').catch(() => ''),
      fetch(`https://global.flashscore.ninja/2/x/feed/df_sui_1_${encodeURIComponent(fsId)}`, { headers: HDR_FLASHSCORE }).then(r => r.ok ? r.text() : '').catch(() => '')
    ]);

    const stats = [];
    if (stRes && stRes.includes('~SE÷')) {
      const sections = stRes.split('~SE÷').slice(1);
      // İlk bölüm her zaman "Match" (Tüm Maç) istatistikleridir
      const matchSec = sections.find(s => /^Match¬/i.test(s) || /^Maç¬/i.test(s)) || sections[0];
      if (matchSec) {
        const rows = matchSec.split('~SD÷').slice(1);
        const seen = new Set();
        for (const row of rows) {
          const getF = (k) => {
            const m = row.match(new RegExp(`¬${k}÷([^¬~]+)`));
            return m ? m[1].trim() : null;
          };
          const rawLabel = getF('SG');
          const homeVal = getF('SH');
          const awayVal = getF('SI');
          if (!rawLabel || homeVal === null || awayVal === null) continue;
          const trLabel = FS_STAT_TR[rawLabel.toLowerCase()];
          if (!trLabel || seen.has(trLabel)) continue;
          seen.add(trLabel);
          stats.push({ label: trLabel, home: homeVal, away: awayVal });
        }
      }
    }

    // Goller, asistler ve kartlar (df_sui_1_{fsId})
    const keyEvents = [];
    if (evRes && evRes.includes('~III÷')) {
      const blocks = evRes.split('~III÷').slice(1);
      for (const blk of blocks) {
        const sideM = blk.match(/¬IA÷(\d)/);
        const minM = blk.match(/¬IB÷([^¬~]+)/);
        if (!minM) continue;
        const side = sideM && sideM[1] === '1' ? 'home' : 'away';
        const minute = minM[1].trim();

        // Alt olay tipleri (IK) ve oyuncular (IF)
        const types = [...blk.matchAll(/¬IK÷([^¬~]+)/g)].map(m => m[1].trim());
        const players = [...blk.matchAll(/¬IF÷([^¬~]+)/g)].map(m => m[1].trim());
        if (types.length === 0) continue;

        const mainType = types[0].toLowerCase();
        const isGoal = mainType.includes('goal') || mainType.includes('gol') || mainType.includes('penalty');
        const isMissedPen = types.some(t => /missed/i.test(t)) || (mainType.includes('penalty awarded') && !types.some(t => /goal|scored/i.test(t)));
        const isYellow = mainType.includes('yellow');
        const isRed = mainType.includes('red');
        if ((!isGoal || isMissedPen) && !isYellow && !isRed) continue;

        let kind = 'goal';
        let labelTr = 'Gol';
        if (isGoal) {
          if (mainType.includes('own')) labelTr = 'Kendi kalesine';
          else if (mainType.includes('penalty')) labelTr = 'Penaltı';
        } else if (isRed) {
          kind = 'red';
          labelTr = 'Kırmızı kart';
        } else if (isYellow) {
          kind = 'yellow';
          labelTr = 'Sarı kart';
        }

        const player = players[0] || '';
        const hasAssist = types.some(t => /assist/i.test(t));
        const assist = (isGoal && hasAssist && players.length > 1) ? players[1] : null;

        keyEvents.push({
          minute: minute.endsWith("'") ? minute : `${minute}'`,
          kind,
          label: labelTr,
          player,
          assist,
          team: side === 'home' ? 'Ev sahibi' : 'Deplasman',
          side
        });
      }
    }

    if (stats.length === 0 && keyEvents.length === 0) {
      return { ok: false, error: 'İstatistik verisi henüz oluşmadı' };
    }

    const toNum = v => {
      const n = Number(String(v || '').replace(/[^\d.]/g, ''));
      return Number.isFinite(n) ? n : null;
    };
    const cornerRow = stats.find(s => s.label === 'Korner');
    const yellowRow = stats.find(s => s.label === 'Sarı Kart');
    const redRow = stats.find(s => s.label === 'Kırmızı Kart');

    return {
      ok: true,
      data: {
        stats,
        events: keyEvents,
        summary: {
          cornersHome: cornerRow ? toNum(cornerRow.home) : null,
          cornersAway: cornerRow ? toNum(cornerRow.away) : null,
          cardsHome: (yellowRow || redRow) ? ((toNum(yellowRow?.home) || 0) + (toNum(redRow?.home) || 0)) : null,
          cardsAway: (yellowRow || redRow) ? ((toNum(yellowRow?.away) || 0) + (toNum(redRow?.away) || 0)) : null
        },
        source: 'Flashscore Canlı İstatistik'
      }
    };
  } catch {
    return { ok: false, error: 'İstatistik bağlantısı yenileniyor...' };
  }
}

module.exports = {
  fetchMackolik,
  fetchEspnFallback,
  fetchIddaaLive,
  fetchMackolikMatchStats,
  fetchEspnMatchStats,
  fetchEspnLineups,
  fetchFlashscoreFeed,
  fetchFlashscoreMatchStats
};
