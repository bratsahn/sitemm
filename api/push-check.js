// Sunucu Taraflı 7/24 Web Push Motoru — Uygulama Kapalıyken / Ekran Kilitliyken iPhone (APNs) & Android (FCM) Bildirimi Gönderir
const { getJsonKey, setJsonKey } = require('../lib/store');
const { fetchMackolik, fetchFlashscoreFeed, fetchFlashscoreMatchStats } = require('../lib/providers');

const SUBS_KEY = 'iddaa_push_subs_v1';

function getIstanbulDateStr() {
  // Bülten günü 03:00 İstanbul'da (UTC 00:00) yenilenir
  return new Date().toISOString().slice(0, 10);
}

function getIstanbulTimeStr() {
  const tr = new Date(Date.now() + 3 * 60 * 60 * 1000);
  return `${String(tr.getUTCHours()).padStart(2, '0')}:${String(tr.getUTCMinutes()).padStart(2, '0')}:${String(tr.getUTCSeconds()).padStart(2, '0')}`;
}

function norm(s) {
  return (s || '')
    .toLowerCase()
    .replace(/ı/g, 'i').replace(/İ/g, 'i').replace(/ğ/g, 'g').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set(['fc','sc','sk','fk','ac','cf','cd','rc','as','us','sv','tsg','vfb','rb','ws','st','afc','cfc','de','la','le','el','al','club','sport','spor','united','city','town','real','nk','ik','bk','if']);

function tokens(s) {
  return norm(s).split(' ').filter(w => w.length >= 3 && !STOP.has(w));
}

function teamMatch(apiName, aliases) {
  const nt = norm(apiName);
  const ta = tokens(apiName);
  for (const al of (aliases || [])) {
    const na = norm(al);
    if (!na) continue;
    if (nt === na || nt.includes(na) || na.includes(nt)) return true;
    const tb = tokens(al);
    if (ta.length && tb.length && ta.some(wa => tb.some(wb => wa === wb || (wa.length >= 4 && wb.includes(wa)) || (wb.length >= 4 && wa.includes(wb))))) {
      return true;
    }
  }
  return false;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const pub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const priv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  if (!pub || !priv) {
    return res.status(200).json({ ok: false, error: 'VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY eksik' });
  }
  const wpMod = await import('web-push');
  const webpush = wpMod.default || wpMod;
  webpush.setVapidDetails('mailto:admin@aitahminci.com', pub, priv);

  try {
    const subs = (await getJsonKey(SUBS_KEY, null)) || {};
    const activeDevices = Object.entries(subs).filter(([, d]) => d.subscription && Array.isArray(d.favorites) && d.favorites.length > 0);

    // Kimsenin favori maçı + push aboneliği yoksa 5ms içinde çık (0 CPU harca!)
    if (activeDevices.length === 0) {
      return res.status(200).json({ ok: true, checked: 0, sent: 0, note: 'Aktif push aboneliği yok' });
    }

    // Takip edilen benzersiz favori maçları topla
    const favMap = new Map(); // matchId -> { fav, devices: [{ deviceId, sub, isMobile }] }
    for (const [deviceId, dev] of activeDevices) {
      for (const fav of dev.favorites) {
        if (!favMap.has(fav.id)) {
          favMap.set(fav.id, { fav, devices: [] });
        }
        favMap.get(fav.id).devices.push({ deviceId, sub: dev.subscription, isMobile: dev.isMobile });
      }
    }

    const today = getIstanbulDateStr();
    const stateKey = `iddaa_push_state_v1:${today}`;
    const [prevStates, mkRes, fsRes] = await Promise.all([
      getJsonKey(stateKey, null),
      fetchMackolik(today),
      fetchFlashscoreFeed()
    ]);

    const states = prevStates || {};
    const mkEvents = mkRes.ok ? (mkRes.data?.events || []) : [];
    const fsEvents = fsRes.ok ? (fsRes.events || []) : [];

    const notificationsToSend = []; // { title, body, kind, tag, devices }
    let stateChanged = false;

    for (const [matchId, entry] of favMap.entries()) {
      const { fav, devices } = entry;
      const mk = mkEvents.find(ev => teamMatch(ev.homeTeam?.name, fav.aliasesHome) && teamMatch(ev.awayTeam?.name, fav.aliasesAway));
      const fs = fsEvents.find(ev => teamMatch(ev.home, fav.aliasesHome) && teamMatch(ev.away, fav.aliasesAway));
      if (!mk && !fs) continue;

      const fsStatus = fs ? (fs.status === '2' ? 'inprogress' : fs.status === '3' ? 'finished' : 'notstarted') : null;
      const status = fsStatus || mk?.status?.type || 'notstarted';
      const isHT = Boolean((fs && fs.isHT) || (mk && (mk.isHT || mk.status?.description === 'Devre Arası')));
      const periodId = fs?.stage === '13' ? 2 : (fs?.stage === '12' ? 1 : (mk?.periodId || null));
      const fsStage = fs?.stage || null;
      const minute = mk?.liveMinute ?? fs?.minute ?? null;

      let hNow = mk?.homeScore?.current ?? 0;
      let aNow = mk?.awayScore?.current ?? 0;
      if (fs && fsStatus !== 'notstarted' && fs.homeScore !== null && fs.awayScore !== null) {
        if (mk?.homeScore?.current === null || (fs.homeScore + fs.awayScore) > (hNow + aNow)) {
          hNow = fs.homeScore;
          aNow = fs.awayScore;
        }
      }

      const prev = states[matchId];
      if (!prev) {
        states[matchId] = {
          status,
          isHT,
          periodId,
          fsStage,
          minute,
          secondHalfSent: periodId === 2 || fsStage === '13' || (minute !== null && minute >= 46 && !isHT),
          homeScore: hNow,
          awayScore: aNow,
          notifiedScorers: []
        };
        stateChanged = true;
        continue;
      }

      let secondHalfSent = Boolean(prev.secondHalfSent);
      const notifiedScorers = Array.isArray(prev.notifiedScorers) ? [...prev.notifiedScorers] : [];

      // 1. Maç başladı
      if (prev.status === 'notstarted' && status === 'inprogress') {
        notificationsToSend.push({
          title: 'Maç başladı',
          body: `${fav.home} - ${fav.away} karşılaşması başladı.`,
          kind: 'start',
          tag: `start_${matchId}`,
          devices
        });
      }

      // 2. Gol oldu! (+ Flashscore'dan golü atanı anında çek)
      if (status !== 'notstarted' && (hNow > prev.homeScore || aNow > prev.awayScore)) {
        const scorerTeam = hNow > prev.homeScore ? fav.home : fav.away;
        const minText = minute ? `${minute}'` : (status === 'finished' ? 'MS' : 'Canlı');
        let goalBody = `${fav.home} ${hNow}-${aNow} ${fav.away} (${minText})`;

        if (fs?.fsId) {
          const det = await fetchFlashscoreMatchStats(fs.fsId);
          const goals = (det.ok && Array.isArray(det.data?.events)) ? det.data.events.filter(e => e.kind === 'goal' && e.player) : [];
          const lastG = goals[goals.length - 1];
          if (lastG) {
            const skey = `${lastG.minute}_${lastG.player}`;
            if (!notifiedScorers.includes(skey)) {
              notifiedScorers.push(skey);
              goalBody += ` · Gol: ${lastG.player}${lastG.assist ? ' (Asist: ' + lastG.assist + ')' : ''}`;
            }
          }
        }

        notificationsToSend.push({
          title: `GOL! ${scorerTeam}`,
          body: goalBody,
          kind: 'goal',
          tag: `goal_${matchId}_${hNow}_${aNow}`,
          devices
        });
      } else if (status === 'inprogress' && (hNow + aNow) > notifiedScorers.length && fs?.fsId) {
        // Önceki golde golü atan henüz düşmemişse, yeni düştüğünde "Golü atan" push'u at
        const det = await fetchFlashscoreMatchStats(fs.fsId);
        const goals = (det.ok && Array.isArray(det.data?.events)) ? det.data.events.filter(e => e.kind === 'goal' && e.player) : [];
        const lastG = goals[goals.length - 1];
        if (lastG) {
          const skey = `${lastG.minute}_${lastG.player}`;
          if (!notifiedScorers.includes(skey)) {
            notifiedScorers.push(skey);
            notificationsToSend.push({
              title: `Golü atan: ${lastG.player}`,
              body: `${fav.home} ${hNow}-${aNow} ${fav.away} (${lastG.minute})${lastG.assist ? ' · Asist: ' + lastG.assist : ''}`,
              kind: 'scorer',
              tag: `scorer_${matchId}_${skey}`,
              devices
            });
          }
        }
      }

      // 3. Devre arası
      if (!prev.isHT && isHT) {
        notificationsToSend.push({
          title: 'Devre arası',
          body: `${fav.home} ${hNow}-${aNow} ${fav.away} · İlk yarı sona erdi.`,
          kind: 'ht',
          tag: `ht_${matchId}`,
          devices
        });
      }

      // 4. İkinci yarı başladı
      const crossed2H =
        (prev.isHT && status === 'inprogress' && !isHT) ||
        (prev.periodId === 1 && periodId === 2) ||
        (prev.fsStage && prev.fsStage !== '13' && fsStage === '13') ||
        (prev.minute !== null && prev.minute <= 45 && minute !== null && minute >= 46 && minute <= 52 && !isHT);

      if (!secondHalfSent && status === 'inprogress' && crossed2H) {
        secondHalfSent = true;
        notificationsToSend.push({
          title: 'İkinci yarı başladı',
          body: `${fav.home} ${hNow}-${aNow} ${fav.away}`,
          kind: 'secondHalf',
          tag: `2h_${matchId}`,
          devices
        });
      }

      // 5. Maç bitti
      if (prev.status === 'inprogress' && status === 'finished') {
        notificationsToSend.push({
          title: 'Maç bitti',
          body: `Maç Sonu: ${fav.home} ${hNow}-${aNow} ${fav.away}`,
          kind: 'ft',
          tag: `ft_${matchId}`,
          devices
        });
      }

      states[matchId] = {
        status,
        isHT,
        periodId,
        fsStage,
        minute,
        secondHalfSent,
        homeScore: hNow,
        awayScore: aNow,
        notifiedScorers: notifiedScorers.slice(-15)
      };
      stateChanged = true;
    }

    if (stateChanged) {
      await setJsonKey(stateKey, states, 2 * 86400);
    }

    // Tüm push bildirimlerini APNs/FCM'ye paralel gönder + geçersiz abonelikleri temizle
    let sentCount = 0;
    let subsModified = false;
    const metricsKey = `iddaa_metrics_v1:${today}`;
    let metrics = null;

    if (notificationsToSend.length > 0) {
      metrics = (await getJsonKey(metricsKey, null)) || {
        date: today,
        devices: {},
        notifTotal: 0,
        notifByKind: { goal: 0, scorer: 0, start: 0, ht: 0, secondHalf: 0, ft: 0, other: 0 },
        recentNotifs: []
      };

      for (const n of notificationsToSend) {
        const payload = JSON.stringify({ title: n.title, body: n.body, tag: n.tag, url: '/' });
        await Promise.all(n.devices.map(async (d) => {
          try {
            await webpush.sendNotification(d.sub, payload);
            sentCount++;
            metrics.notifTotal = (metrics.notifTotal || 0) + 1;
            metrics.notifByKind[n.kind] = (metrics.notifByKind[n.kind] || 0) + 1;
            metrics.recentNotifs.unshift({
              time: getIstanbulTimeStr(),
              title: n.title,
              detail: n.body,
              device: d.isMobile ? 'Mobil (Push)' : 'Masaüstü (Push)',
              kind: n.kind
            });
          } catch (err) {
            if (err && (err.statusCode === 404 || err.statusCode === 410)) {
              delete subs[d.deviceId];
              subsModified = true;
            }
          }
        }));
      }

      if (metrics.recentNotifs.length > 30) metrics.recentNotifs.length = 30;
      await setJsonKey(metricsKey, metrics, 604800);
    }

    if (subsModified) {
      await setJsonKey(SUBS_KEY, subs, 30 * 86400);
    }

    return res.status(200).json({
      ok: true,
      checked: favMap.size,
      activeDevices: activeDevices.length,
      eventsDetected: notificationsToSend.length,
      sent: sentCount
    });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Push kontrol hatası' });
  }
};
