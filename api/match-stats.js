const { fetchMackolikMatchStats } = require('../lib/providers');

module.exports = async function handler(req, res) {
  try {
    const id = req.query && req.query.id;
    const slug = (req.query && req.query.slug) || 'mac';

    if (!id || !/^[a-z0-9_-]+$/i.test(id)) {
      return res.status(400).json({ ok: false, error: 'Geçersiz maç kimliği' });
    }

    res.setHeader('Cache-Control', 's-maxage=8, stale-while-revalidate=15');
    res.setHeader('Access-Control-Allow-Origin', '*');

    const result = await fetchMackolikMatchStats(id, slug);
    return res.status(200).json(result);
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'İstatistik hatası' });
  }
};
