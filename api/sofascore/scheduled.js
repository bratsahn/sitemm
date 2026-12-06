const { fetchMackolik, fetchEspnFallback, fetchIddaaLive, fetchFlashscoreFeed } = require('../../lib/providers');

module.exports = async function handler(req, res) {
  try {
    const date = (req.query && req.query.date) || '2026-12-05';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ ok: false, error: 'Geçersiz tarih formatı' });
    }

    res.setHeader('Cache-Control', 's-maxage=4, stale-while-revalidate=8');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const [mackolik, espn, iddaaLive, flashscore] = await Promise.all([
      fetchMackolik(date),
      fetchEspnFallback(date),
      fetchIddaaLive(),
      fetchFlashscoreFeed()
    ]);

    const sources = {
      mackolik: Boolean(mackolik.ok),
      espn: Boolean(espn.ok),
      flashscore: Boolean(flashscore.ok),
      iddaaLive: Boolean(iddaaLive.ok)
    };

    if (mackolik.ok) {
      const events = mackolik.data.events.map(ev => ({ ...ev, stats: { ...(ev.stats || {}) } }));
      const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','sportif','faaliyetler','spor','united','city','town','real','fk','nk','ik','bk','if']);
      const tokens = (s) => (s || '')
        .toLowerCase()
        .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
        .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9 ]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length >= 3 && !STOP.has(w));

      const fuzzyMatch = (a, b) => {
        const ta = tokens(a);
        const tb = tokens(b);
        if (ta.length === 0 || tb.length === 0) return false;
        return ta.some(wa => tb.some(wb => wa === wb || (wa.length >= 4 && wb.includes(wa)) || (wb.length >= 4 && wa.includes(wb))));
      };

      const espnEvents = (espn.ok && Array.isArray(espn.data?.events)) ? espn.data.events : [];
      const fsEvents = (flashscore.ok && Array.isArray(flashscore.events)) ? flashscore.events : [];

      for (const ev of events) {
        if (iddaaLive.ok && ev.iddaaCode && iddaaLive.map[ev.iddaaCode]) {
          ev.liveOdds = iddaaLive.map[ev.iddaaCode];
        }
        if (fsEvents.length > 0) {
          const fsMatch = fsEvents.find(x =>
            fuzzyMatch(ev.homeTeam?.name, x.home) &&
            fuzzyMatch(ev.awayTeam?.name, x.away)
          );
          if (fsMatch) {
            ev.fsId = fsMatch.fsId;
            ev.fsStage = fsMatch.stage || null;
            if (fsMatch.stage === '12') ev.periodId = 1;
            else if (fsMatch.stage === '13') ev.periodId = 2;
            if (fsMatch.isHT) ev.isHT = true;
            else if (fsMatch.stage === '13') ev.isHT = false;

            // Flashscore anlık skor & durum senkronizasyonu (Mackolik gecikmesini sıfırlar!)
            const fsStatus = fsMatch.status === '2' ? 'inprogress' : fsMatch.status === '3' ? 'finished' : 'notstarted';
            if (fsStatus === 'inprogress' && ev.status?.type === 'notstarted') {
              ev.status = { type: 'inprogress', description: fsMatch.isHT ? 'Devre Arası' : 'Oynanıyor' };
            } else if (fsStatus === 'finished' && ev.status?.type !== 'finished') {
              ev.status = { type: 'finished', description: 'Maç Sonu' };
            } else if (fsStatus === 'inprogress' && fsMatch.isHT) {
              ev.status = { type: 'inprogress', description: 'Devre Arası' };
            } else if (fsStatus === 'inprogress' && fsMatch.stage === '13' && ev.status?.description === 'Devre Arası') {
              ev.status = { type: 'inprogress', description: 'Oynanıyor' };
            }

            if (fsStatus !== 'notstarted' && fsMatch.homeScore !== null && fsMatch.awayScore !== null) {
              const mkH = ev.homeScore?.current ?? 0;
              const mkA = ev.awayScore?.current ?? 0;
              // Flashscore skoru daha öndeyse anında uygula (gol olduğu saniyede skora yansısın)
              if (ev.homeScore?.current === null || (fsMatch.homeScore + fsMatch.awayScore) > (mkH + mkA)) {
                ev.homeScore = { ...(ev.homeScore || {}), current: fsMatch.homeScore };
                ev.awayScore = { ...(ev.awayScore || {}), current: fsMatch.awayScore };
              }
            }
            if (!ev.liveMinute && fsMatch.minute) {
              ev.liveMinute = fsMatch.minute;
            }
          }
        }
        if (espnEvents.length > 0) {
          const espnMatch = espnEvents.find(x =>
            fuzzyMatch(ev.homeTeam?.name, x.homeTeam?.name) &&
            fuzzyMatch(ev.awayTeam?.name, x.awayTeam?.name)
          );
          if (espnMatch) {
            ev.espnId = espnMatch.espnId;
            ev.espnLeague = espnMatch.espnLeague;
            if (espnMatch.stats?.cornersHome !== null) ev.stats.cornersHome = espnMatch.stats.cornersHome;
            if (espnMatch.stats?.cornersAway !== null) ev.stats.cornersAway = espnMatch.stats.cornersAway;
          }
        }
      }
      return res.status(200).json({ ok: true, source: 'multi', sources, data: { events } });
    }

    if (espn.ok) {
      return res.status(200).json({ ...espn, sources });
    }

    return res.status(200).json({ ok: false, sources, error: mackolik.error || 'Canlı kaynaklara ulaşılamadı' });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Sunucu hatası' });
  }
};
