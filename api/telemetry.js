// Hafif Anonim Telemetri — Cihaz/Ziyaretçi, Bildirim İzni, Favori ve Gönderilen Bildirim Sayacı
const { getJsonKey, setJsonKey } = require('../lib/store');

function getIstanbulDateStr() {
  // Bülten günü 03:00 İstanbul'da (UTC 00:00) yenilenir
  return new Date().toISOString().slice(0, 10);
}

function getIstanbulTimeStr() {
  const tr = new Date(Date.now() + 3 * 60 * 60 * 1000);
  return `${String(tr.getUTCHours()).padStart(2, '0')}:${String(tr.getUTCMinutes()).padStart(2, '0')}:${String(tr.getUTCSeconds()).padStart(2, '0')}`;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const type = String(body.type || '').slice(0, 32);
    const deviceId = String(body.deviceId || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
    if (!deviceId) return res.status(200).json({ ok: false });

    const today = getIstanbulDateStr();
    const key = `iddaa_metrics_v1:${today}`;
    const state = (await getJsonKey(key, null)) || {
      date: today,
      devices: {},
      notifTotal: 0,
      notifByKind: { goal: 0, scorer: 0, start: 0, ht: 0, secondHalf: 0, ft: 0, other: 0 },
      recentNotifs: []
    };

    const now = Date.now();
    const prevDev = state.devices[deviceId] || { firstSeen: now };
    state.devices[deviceId] = {
      firstSeen: prevDev.firstSeen || now,
      lastSeen: now,
      isMobile: Boolean(body.isMobile),
      notifPerm: String(body.notifPerm || prevDev.notifPerm || 'default').slice(0, 16),
      favCount: Number.isFinite(Number(body.favCount)) ? Number(body.favCount) : (prevDev.favCount || 0)
    };

    // En fazla 500 cihaz tut (hafif kalması için)
    const devKeys = Object.keys(state.devices);
    if (devKeys.length > 500) {
      devKeys.sort((a, b) => (state.devices[a].lastSeen || 0) - (state.devices[b].lastSeen || 0));
      for (let i = 0; i < devKeys.length - 500; i++) delete state.devices[devKeys[i]];
    }

    if (type === 'notif_sent') {
      state.notifTotal = (state.notifTotal || 0) + 1;
      const title = String(body.title || '').slice(0, 80);
      const detail = String(body.detail || '').slice(0, 140);
      const low = title.toLowerCase();
      let kind = 'other';
      if (low.includes('golü atan')) kind = 'scorer';
      else if (low.includes('gol!')) kind = 'goal';
      else if (low.includes('maç başladı')) kind = 'start';
      else if (low.includes('devre arası')) kind = 'ht';
      else if (low.includes('ikinci yarı')) kind = 'secondHalf';
      else if (low.includes('maç bitti')) kind = 'ft';

      state.notifByKind = state.notifByKind || { goal: 0, scorer: 0, start: 0, ht: 0, secondHalf: 0, ft: 0, other: 0 };
      state.notifByKind[kind] = (state.notifByKind[kind] || 0) + 1;

      state.recentNotifs = Array.isArray(state.recentNotifs) ? state.recentNotifs : [];
      state.recentNotifs.unshift({
        time: getIstanbulTimeStr(),
        title,
        detail,
        device: body.isMobile ? 'Mobil' : 'Masaüstü',
        kind
      });
      if (state.recentNotifs.length > 30) state.recentNotifs.length = 30;
    }

    await setJsonKey(key, state, 604800);
    return res.status(200).json({ ok: true });
  } catch {
    return res.status(200).json({ ok: false });
  }
};
