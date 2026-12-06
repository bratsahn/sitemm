const { fetchFlashscoreMatchStats, fetchEspnMatchStats, fetchMackolikMatchStats } = require('../lib/providers');

module.exports = async function handler(req, res) {
  try {
    const id = req.query && req.query.id;
    const slug = (req.query && req.query.slug) || 'mac';
    const fsId = req.query && req.query.fsId;
    const espnId = req.query && req.query.espnId;
    const espnLeague = req.query && req.query.espnLeague;

    res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=20');
    res.setHeader('Access-Control-Allow-Origin', '*');

    // 1. Öncelik: Flashscore Canlı İstatistik (Dünyadaki TÜM ligler + xG + Büyük Şans + Gol/Asist/Kart)
    if (fsId && /^[a-zA-Z0-9_-]{5,16}$/.test(fsId)) {
      const fsRes = await fetchFlashscoreMatchStats(fsId);
      if (fsRes.ok && (fsRes.data?.stats?.length > 0 || fsRes.data?.events?.length > 0)) {
        return res.status(200).json(fsRes);
      }
    }

    // 2. Öncelik: ESPN Canlı İstatistik (Büyük ligler için yedek)
    if (espnId && espnLeague && /^[a-z0-9._-]+$/i.test(espnLeague) && /^\d+$/.test(espnId)) {
      const espnRes = await fetchEspnMatchStats(espnId, espnLeague);
      if (espnRes.ok && espnRes.data?.stats?.length > 0) {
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
