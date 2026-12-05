const { fetchMackolik, fetchEspnFallback, fetchIddaaLive } = require('../../lib/providers');

module.exports = async function handler(req, res) {
  try {
    const date = (req.query && req.query.date) || '2026-12-05';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ ok: false, error: 'Geçersiz tarih formatı' });
    }

    res.setHeader('Cache-Control', 's-maxage=8, stale-while-revalidate=15');
    res.setHeader('Access-Control-Allow-Origin', '*');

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
      const events = mackolik.data.events.map(ev => ({ ...ev, stats: { ...(ev.stats || {}) } }));
      if (espn.ok && Array.isArray(espn.data?.events)) {
        const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','sportif','faaliyetler','spor','united','city','town','real']);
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

        for (const ev of events) {
          if (iddaaLive.ok && ev.iddaaCode && iddaaLive.map[ev.iddaaCode]) {
            ev.liveOdds = iddaaLive.map[ev.iddaaCode];
          }
          const espnMatch = espn.data.events.find(x =>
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
