// Admin Panel İstatistik API'si (Şifre korumalı — ADMIN_PASSWORD env veya varsayılan şifre)
const { isPersistentConfigured, getDayStore, getJsonKey } = require('../lib/store');
const { getLearnedModel, trainModelFromHistory } = require('../lib/learner');

function getIstanbulDateStr(offsetDays = 0) {
  // Bülten günü 03:00 İstanbul'da (UTC 00:00) yenilenir
  const d = new Date(Date.now() + offsetDays * 86400000);
  return d.toISOString().slice(0, 10);
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-admin-key');
  if (req.method === 'OPTIONS') return res.status(200).end();

  const expectedPass = process.env.ADMIN_PASSWORD || 'bratsahn2026';
  const provided = (req.headers['x-admin-key'] || (req.query && req.query.key) || '').trim();
  if (!provided || provided !== expectedPass) {
    return res.status(401).json({ ok: false, error: 'Şifre hatalı' });
  }

  try {
    const today = getIstanbulDateStr(0);
    const forceTrain = req.query && req.query.train === '1';
    const [metrics, dayStore, learnedModel, customStreams] = await Promise.all([
      getJsonKey(`iddaa_metrics_v1:${today}`, null),
      getDayStore(today),
      forceTrain ? trainModelFromHistory() : getLearnedModel(false),
      getJsonKey('iddaa_custom_streams_v1', [])
    ]);

    const m = metrics || {
      date: today,
      devices: {},
      notifTotal: 0,
      notifByKind: { goal: 0, scorer: 0, start: 0, ht: 0, secondHalf: 0, ft: 0, other: 0 },
      recentNotifs: []
    };

    const now = Date.now();
    const devs = Object.values(m.devices || {});
    const totalDevicesToday = devs.length;
    const activeOnline5m = devs.filter(d => now - (d.lastSeen || 0) <= 5 * 60 * 1000).length;
    const notifGrantedDevices = devs.filter(d => d.notifPerm === 'granted');
    const notifMobile = notifGrantedDevices.filter(d => d.isMobile).length;
    const notifDesktop = notifGrantedDevices.filter(d => !d.isMobile).length;
    const mobileDevices = devs.filter(d => d.isMobile).length;
    const desktopDevices = devs.filter(d => !d.isMobile).length;
    const totalFavorites = devs.reduce((sum, d) => sum + (Number(d.favCount) || 0), 0);
    const devicesWithFavs = devs.filter(d => (Number(d.favCount) || 0) > 0).length;

    const matches = dayStore?.matches || [];
    const liveMatchesCount = matches.filter(x => x.isLiveOnly).length;
    const preMatchesCount = matches.filter(x => !x.isLiveOnly).length;

    // Son 7 günün özet tablosu
    const weekDays = [];
    for (let i = 0; i < 7; i++) {
      const dStr = getIstanbulDateStr(-i);
      if (i === 0) {
        weekDays.push({
          date: dStr,
          devices: totalDevicesToday,
          notifDevices: notifGrantedDevices.length,
          notifSent: m.notifTotal || 0,
          matchesSaved: matches.length
        });
      } else {
        const [dm, ds] = await Promise.all([
          getJsonKey(`iddaa_metrics_v1:${dStr}`, null),
          getDayStore(dStr)
        ]);
        const dDevs = Object.values(dm?.devices || {});
        if (dDevs.length > 0 || (ds?.matches?.length || 0) > 0) {
          weekDays.push({
            date: dStr,
            devices: dDevs.length,
            notifDevices: dDevs.filter(x => x.notifPerm === 'granted').length,
            notifSent: dm?.notifTotal || 0,
            matchesSaved: ds?.matches?.length || 0
          });
        }
      }
    }

    return res.status(200).json({
      ok: true,
      date: today,
      persistent: isPersistentConfigured(),
      summary: {
        activeOnline5m,
        totalDevicesToday,
        mobileDevices,
        desktopDevices,
        notifDevicesTotal: notifGrantedDevices.length,
        notifMobile,
        notifDesktop,
        totalFavorites,
        devicesWithFavs,
        notifTotal: m.notifTotal || 0,
        notifByKind: m.notifByKind || {}
      },
      database: {
        totalSavedMatches: matches.length,
        liveMatchesCount,
        preMatchesCount,
        couponsCount: (dayStore?.autoCoupons || []).length,
        lastScanAt: dayStore?.updatedAt || null
      },
      recentNotifs: m.recentNotifs || [],
      weekDays,
      learnedModel: learnedModel || null,
      customStreams: Array.isArray(customStreams) ? customStreams : [],
      todayMatches: matches.slice(0, 60).map(x => ({ home: x.home, away: x.away, league: x.league, time: x.time }))
    });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'İstatistik okuma hatası' });
  }
};
