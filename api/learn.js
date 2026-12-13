// Kendi Kendini Eğiten Model Tetikleyici (Cron veya /admin panelinden çalıştırılır)
const { trainModelFromHistory, getLearnedModel } = require('../lib/learner');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  try {
    const force = req.query && req.query.force === '1';
    const model = force ? await trainModelFromHistory() : await getLearnedModel(true);
    return res.status(200).json({ ok: true, model });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Eğitim hatası' });
  }
};
