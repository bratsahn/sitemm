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
