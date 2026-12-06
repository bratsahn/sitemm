const { fetchFlashscoreMatchStats, fetchEspnMatchStats, fetchEspnLineups, fetchMackolikMatchStats } = require('../lib/providers');

module.exports = async function handler(req, res) {
  try {
    const id = req.query && req.query.id;
    const slug = (req.query && req.query.slug) || 'mac';
    const fsId = req.query && req.query.fsId;
    const espnId = req.query && req.query.espnId;
    const espnLeague = req.query && req.query.espnLeague;
    const lineupsOnly = req.query && req.query.lineupsOnly === '1';

    res.setHeader('Cache-Control', 's-maxage=5, stale-while-revalidate=10');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const hasValidEspn = Boolean(espnId && espnLeague && /^[a-z0-9._-]+$/i.test(espnLeague) && /^\d+$/.test(espnId));

    // Maç başlamadan önce (ilk 11 açıklandıysa) sadece kadroları getir
    if (lineupsOnly) {
      if (hasValidEspn) {
        const lineups = await fetchEspnLineups(espnId, espnLeague);
        if (lineups) {
          return res.status(200).json({ ok: true, data: { stats: [], events: [], lineups, source: 'İlk 11' } });
        }
      }
      return res.status(200).json({ ok: false, error: 'İlk 11 henüz açıklanmadı.' });
    }

    // 1. Öncelik: Flashscore Canlı İstatistik (Dünyadaki TÜM ligler + xG + Gol/Asist/Kart)
    // ESPN ID varsa paralel olarak İlk 11 (lineups) bilgisini de çekip ekle!
    if (fsId && /^[a-zA-Z0-9_-]{5,16}$/.test(fsId)) {
      const [fsRes, espnLineups] = await Promise.all([
        fetchFlashscoreMatchStats(fsId),
        hasValidEspn ? fetchEspnLineups(espnId, espnLeague) : Promise.resolve(null)
      ]);
      if (fsRes.ok && (fsRes.data?.stats?.length > 0 || fsRes.data?.events?.length > 0)) {
        if (espnLineups) fsRes.data.lineups = espnLineups;
        return res.status(200).json(fsRes);
      }
      if (espnLineups && !hasValidEspn) {
        return res.status(200).json({ ok: true, data: { stats: [], events: [], lineups: espnLineups, source: 'İlk 11' } });
      }
    }

    // 2. Öncelik: ESPN Canlı İstatistik + İlk 11
    if (hasValidEspn) {
      const espnRes = await fetchEspnMatchStats(espnId, espnLeague);
      if (espnRes.ok && (espnRes.data?.stats?.length > 0 || espnRes.data?.lineups)) {
        return res.status(200).json(espnRes);
      }
    }

    // 3. Yedek: Mackolik İstatistik
    if (id && /^[a-z0-9_-]+$/i.test(id)) {
      const mkRes = await fetchMackolikMatchStats(id, slug);
      if (mkRes.ok && mkRes.data?.stats?.length > 0) {
        return res.status(200).json(mkRes);
      }
      return res.status(200).json(mkRes);
    }

    return res.status(200).json({ ok: false, error: 'Bu maç için canlı istatistik henüz açılmadı.' });
  } catch (err) {
    return res.status(200).json({ ok: false, error: 'İstatistik verisi güncelleniyor...' });
  }
};
