// Gerçek Web Push (iOS Safari PWA / APNs & Android Chrome / FCM) Abonelik ve Test API'si
const { getJsonKey, setJsonKey } = require('../lib/store');

const SUBS_KEY = 'iddaa_push_subs_v1';

async function getWebPush() {
  const pub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const priv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  if (!pub || !priv) return null;
  const mod = await import('web-push');
  const wp = mod.default || mod;
  wp.setVapidDetails('mailto:admin@aitahminci.com', pub, priv);
  return { wp, pub, priv };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const vapid = await getWebPush();

  if (req.method === 'GET') {
    return res.status(200).json({
      ok: Boolean(vapid),
      configured: Boolean(vapid),
      publicKey: vapid ? vapid.pub : null
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const deviceId = String(body.deviceId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    if (!deviceId) return res.status(400).json({ ok: false, error: 'deviceId gerekli' });

    const subs = (await getJsonKey(SUBS_KEY, null)) || {};

    // Test push gönderimi (sunucudan doğrudan telefona APNs/FCM push)
    if (body.action === 'test') {
      if (!vapid) return res.status(200).json({ ok: false, error: 'VAPID anahtarları henüz ayarlanmadı' });
      const entry = subs[deviceId];
      if (!entry || !entry.subscription) {
        return res.status(200).json({ ok: false, error: 'Bu cihazda push aboneliği henüz oluşmadı' });
      }
      await vapid.wp.sendNotification(
        entry.subscription,
        JSON.stringify({
          title: 'Sunucu Push Testi Başarılı',
          body: 'Uygulama kapalıyken bile favori maçlarının gol ve devre arası bildirimleri bu telefona düşecek.',
          tag: 'iddaa_test_' + Date.now(),
          url: '/'
        })
      );
      return res.status(200).json({ ok: true, sent: true });
    }

    // Abonelik + favori maç listesini Redis'e kaydet
    const prev = subs[deviceId] || {};
    const subscription = body.subscription || prev.subscription || null;
    const favorites = Array.isArray(body.favorites)
      ? body.favorites.slice(0, 40).map(f => ({
          id: Number(f.id),
          home: String(f.home || '').slice(0, 60),
          away: String(f.away || '').slice(0, 60),
          aliasesHome: Array.isArray(f.aliasesHome) ? f.aliasesHome.slice(0, 4) : [String(f.home || '').toLowerCase()],
          aliasesAway: Array.isArray(f.aliasesAway) ? f.aliasesAway.slice(0, 4) : [String(f.away || '').toLowerCase()]
        }))
      : (prev.favorites || []);

    if (!subscription && favorites.length === 0) {
      return res.status(200).json({ ok: true, saved: false });
    }

    subs[deviceId] = {
      subscription,
      favorites,
      isMobile: Boolean(body.isMobile),
      updatedAt: Date.now()
    };

    // En fazla 300 abonelik tut (eski/pasif olanları temizle)
    const keys = Object.keys(subs);
    if (keys.length > 300) {
      keys.sort((a, b) => (subs[a].updatedAt || 0) - (subs[b].updatedAt || 0));
      for (let i = 0; i < keys.length - 300; i++) delete subs[keys[i]];
    }

    await setJsonKey(SUBS_KEY, subs, 30 * 86400); // 30 gün sakla
    return res.status(200).json({ ok: true, saved: true, favCount: favorites.length, hasSub: Boolean(subscription) });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Push kayıt hatası' });
  }
};
