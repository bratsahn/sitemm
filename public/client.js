(function () {
  let MATCHES = [...(window.MATCHES_DATA || [])];
  const COMMENTS = { ...(window.MATCH_COMMENTS || {}) };
  let PRESET_COUPONS = [...(window.PRESET_COUPONS || [])];
  const Evaluator = window.BetEvaluator;

  const CURATED_DATE = window.CURATED_DATE_STR || '2026-12-06';

  function getIstanbulDateOffset(daysOffset = 0) {
    // Bülten günü 03:00 İstanbul'da (UTC 00:00) yenilenir; 23:00 Şampiyonlar Ligi maçları 00:00'da sıfırlanmaz!
    const now = new Date();
    const bettingDay = new Date(now.getTime() + (daysOffset * 86400000));
    return bettingDay.toISOString().slice(0, 10);
  }

  const TODAY_STR = getIstanbulDateOffset(0);
  const YESTERDAY_STR = getIstanbulDateOffset(-1);
  const IS_CURATED_DAY = TODAY_STR === CURATED_DATE;

  if (!IS_CURATED_DAY) {
    MATCHES = [];
    PRESET_COUPONS = [];
  }

  const LEAGUE_TR = {
    superlig: 'Trendyol Süper Lig',
    '1lig': 'Türkiye 1. Lig',
    pl: 'İngiltere Premier Lig',
    ligue1: 'Fransa Ligue 1',
    seriea: 'İtalya Serie A',
    laliga: 'İspanya La Liga',
    portugal: 'Portekiz Premier Lig'
  };

  // Uygulama Durumu (Tamamen Otomatik Canlı Akış)
  const state = {
    leagueFilter: 'all',
    statusFilter: 'all',
    search: '',
    activeCoupon: 'banko',
    stake: 100,
    customLegs: loadCustomLegs(),
    liveData: {},
    statsCache: {},
    expandedIds: new Set(),
    viewingStatsMatchId: null,
    matchedCount: 0
  };

  function loadCustomLegs() {
    try {
      const raw = localStorage.getItem('iddaa_custom_legs_20261205');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveCustomLegs() {
    try {
      localStorage.setItem('iddaa_custom_legs_20261205', JSON.stringify(state.customLegs));
    } catch {}
  }

  function normalize(str) {
    return (str || '')
      .toLowerCase()
      .replace(/ı/g, 'i')
      .replace(/İ/g, 'i')
      .replace(/ğ/g, 'g')
      .replace(/ü/g, 'u')
      .replace(/ş/g, 's')
      .replace(/ö/g, 'o')
      .replace(/ç/g, 'c')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9 ]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function teamMatches(apiName, aliases) {
    const n = normalize(apiName);
    return aliases.some(a => {
      const na = normalize(a);
      return n === na || n.includes(na) || na.includes(n);
    });
  }

  function getEffectiveLive(matchId) {
    return state.liveData[matchId] || { status: 'notstarted' };
  }

  // ==================== OTOMATİK CANLI VERİ AKIŞI (8 SN) ====================
  function setSyncUI(type, text) {
    const badge = document.getElementById('syncBadge');
    const txt = document.getElementById('syncText');
    badge.className = `sync-status sync-${type}`;
    txt.textContent = text;
  }

  function parseEventStatus(ev) {
    const type = ev?.status?.type || 'notstarted';
    const desc = ev?.status?.description || '';
    let minute = ev.liveMinute ?? null;
    if (minute === null && type === 'inprogress' && ev.time?.currentPeriodStartTimestamp) {
      const elapsed = Math.floor((Date.now() / 1000 - ev.time.currentPeriodStartTimestamp) / 60);
      const base = desc.toLowerCase().includes('2nd') ? 45 : 0;
      minute = Math.max(1, Math.min(120, base + elapsed));
    }
    return { status: type, statusDesc: desc, minute };
  }

  // Merkezi Redis veritabanı aktif olduğu için cihaza özel eski otomatik maç önbelleğini temizle
  // Böylece bilgisayar, telefon ve yeni giren herkes birebir aynı güncel listeyi görür
  try {
    localStorage.removeItem(`iddaa_locked_auto_v2_${TODAY_STR}`);
    localStorage.removeItem(`iddaa_locked_live_picks_${TODAY_STR}`);
  } catch {}

  function loadOddsHistory() {
    try {
      const raw = localStorage.getItem(`iddaa_odds_history_${TODAY_STR}`);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveOddsHistory(map) {
    try {
      localStorage.setItem(`iddaa_odds_history_${TODAY_STR}`, JSON.stringify(map));
    } catch {}
  }

  const oddsHistoryMap = loadOddsHistory();

  const ALL_LIVE_MARKETS = [
    ['MS_1', 'MS 1'],
    ['MS_0', 'MS 0'],
    ['MS_2', 'MS 2'],
    ['OU_15_U', '1.5 Üst'],
    ['OU_25_U', '2.5 Üst'],
    ['OU_25_A', '2.5 Alt'],
    ['OU_35_U', '3.5 Üst'],
    ['KG_VAR', 'KG Var'],
    ['KG_YOK', 'KG Yok']
  ];

  function recordLiveOddsHistory(matchObj, liveObj) {
    if (!liveObj || liveObj.status !== 'inprogress' || !liveObj.liveOdds) return false;
    const minStr = liveObj.statusDesc === 'Devre Arası'
      ? 'İY'
      : (liveObj.minute ? `${liveObj.minute}'` : 'Canlı');
    const scoreStr = `${liveObj.homeScore ?? 0}-${liveObj.awayScore ?? 0}`;
    const timeStr = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    let changed = false;

    // Her maçın TÜM temel canlı oranlarını takip et (sadece seçili tahminleri değil)
    for (const [rule] of ALL_LIVE_MARKETS) {
      const curOdd = liveObj.liveOdds[rule];
      if (!curOdd) continue;
      const key = `${matchObj.id}_${rule}`;
      if (!oddsHistoryMap[key]) oddsHistoryMap[key] = [];
      const arr = oddsHistoryMap[key];
      const last = arr[arr.length - 1];
      const pickMatch = (matchObj.picks || []).find(p => p.rule === rule);
      const prevOdd = last ? last.odd : (pickMatch ? pickMatch.odd : curOdd);

      if (!last || Math.abs(last.odd - curOdd) >= 0.01) {
        const delta = Number((curOdd - prevOdd).toFixed(2));
        arr.push({ min: minStr, time: timeStr, score: scoreStr, odd: Number(curOdd), delta });
        if (arr.length > 25) arr.shift();
        changed = true;
      }
    }
    return changed;
  }

  function archiveTodayMatches() {
    try {
      const compact = MATCHES.map(m => ({
        id: m.id,
        home: m.home,
        away: m.away,
        league: m.league,
        aliasesHome: m.aliasesHome,
        aliasesAway: m.aliasesAway,
        isLiveOnly: Boolean(m.isLiveOnly),
        picks: m.picks
      }));
      localStorage.setItem(`iddaa_day_archive_${TODAY_STR}`, JSON.stringify(compact));
    } catch {}
  }

  async function loadYesterdayReport() {
    const barEl = document.getElementById('yesterdayReport');
    const titleEl = document.getElementById('reportDateTitle');
    const metricsEl = document.getElementById('reportMetrics');
    const detailsEl = document.getElementById('reportDetails');
    if (!barEl || !metricsEl) return;

    const staticList = (window.STATIC_DAY_ARCHIVE && window.STATIC_DAY_ARCHIVE[YESTERDAY_STR]) || [];
    let storedList = [];
    try {
      const raw = localStorage.getItem(`iddaa_day_archive_${YESTERDAY_STR}`);
      if (raw) storedList = JSON.parse(raw);
    } catch {}

    // Sunucuda merkezi olarak kaydedilmiş dünün tüm tahminlerini de çek (telefon/PC fark etmez!)
    let serverList = [];
    try {
      const sRes = await fetch(`/api/auto-picks?date=${YESTERDAY_STR}&readonly=1`);
      const sJson = await sRes.json();
      if (sJson.ok && Array.isArray(sJson.matches)) serverList = sJson.matches;
    } catch {}

    const combined = [...staticList];
    for (const sm of [...serverList, ...storedList]) {
      if (!combined.some(x => x.id === sm.id || (teamMatches(sm.home, x.aliasesHome || [x.home]) && teamMatches(sm.away, x.aliasesAway || [x.away])))) {
        combined.push(sm);
      }
    }

    if (combined.length === 0) return;
    barEl.classList.remove('hidden');

    const yFormatted = new Date(YESTERDAY_STR + 'T12:00:00Z').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
    titleEl.textContent = `Dün raporu (${yFormatted})`;

    try {
      // Gece 00:00-03:00 arası başlayan maçlar takvim olarak ertesi günün Mackolik listesinde olabildiği için iki günü birleştir
      const [resY, resT] = await Promise.all([
        fetch(`/api/sofascore/scheduled?date=${YESTERDAY_STR}`).then(r => r.json()).catch(() => null),
        fetch(`/api/sofascore/scheduled?date=${TODAY_STR}`).then(r => r.json()).catch(() => null)
      ]);
      const events = [
        ...((resY && resY.ok && Array.isArray(resY.data?.events)) ? resY.data.events : []),
        ...((resT && resT.ok && Array.isArray(resT.data?.events)) ? resT.data.events : [])
      ];

      let mainTotal = 0, mainWon = 0;
      let allTotal = 0, allWon = 0;
      let liveTotal = 0, liveWon = 0;
      const rows = [];

      for (const m of combined) {
        const found = events.find(ev =>
          teamMatches(ev.homeTeam?.name, m.aliasesHome || [m.home]) &&
          teamMatches(ev.awayTeam?.name, m.aliasesAway || [m.away])
        );
        if (!found || found.status?.type !== 'finished') continue;

        const liveObj = {
          status: 'finished',
          homeScore: found.homeScore?.current ?? 0,
          awayScore: found.awayScore?.current ?? 0,
          htHome: found.homeScore?.period1 ?? null,
          htAway: found.awayScore?.period1 ?? null
        };

        const primary = (m.picks || []).find(p => p.primary) || (m.picks || [])[0];
        let primaryEval = null;

        for (const p of (m.picks || [])) {
          const ev = Evaluator.evaluate(p.rule, liveObj);
          if (ev.state !== 'WON' && ev.state !== 'LOST') continue;
          const isWon = ev.state === 'WON';
          allTotal++;
          if (isWon) allWon++;

          if (m.isLiveOnly || p.isLivePick) {
            liveTotal++;
            if (isWon) liveWon++;
          }
          if (primary && p.rule === primary.rule) {
            mainTotal++;
            if (isWon) mainWon++;
            primaryEval = ev;
          }
        }

        if (primary && primaryEval) {
          rows.push({
            teams: `${m.home} - ${m.away}`,
            score: `${liveObj.homeScore}-${liveObj.awayScore}`,
            pick: `${primary.label} (${Number(primary.odd).toFixed(2)})`,
            state: primaryEval.state,
            label: primaryEval.state === 'WON' ? 'Tuttu' : 'Yattı'
          });
        }
      }

      const pct = (w, t) => (t > 0 ? Math.round((w / t) * 100) : 0);
      const pctCls = (w, t) => (t > 0 && (w / t) >= 0.5 ? 'pct-good' : 'pct-bad');

      const parts = [];
      if (mainTotal > 0) {
        parts.push(`<span class="report-metric">Ana tahmin: <strong>${mainWon}/${mainTotal}</strong> <strong class="${pctCls(mainWon, mainTotal)}">(%${pct(mainWon, mainTotal)})</strong></span>`);
      }
      if (allTotal > 0) {
        parts.push(`<span class="report-metric">Tüm bahisler: <strong>${allWon}/${allTotal}</strong> <strong class="${pctCls(allWon, allTotal)}">(%${pct(allWon, allTotal)})</strong></span>`);
      }
      if (liveTotal > 0) {
        parts.push(`<span class="report-metric">Canlı tahmin: <strong>${liveWon}/${liveTotal}</strong> <strong class="${pctCls(liveWon, liveTotal)}">(%${pct(liveWon, liveTotal)})</strong></span>`);
      }

      metricsEl.innerHTML = parts.length > 0 ? parts.join('') : 'Sonuçlar eşleştiriliyor...';

      if (detailsEl && rows.length > 0) {
        detailsEl.innerHTML = rows.map(r => `
          <div class="report-row">
            <div class="report-row-left">
              <span class="report-row-teams">${r.teams}</span>
              <span class="report-row-pick">${r.pick}</span>
            </div>
            <div class="report-row-right">
              <span class="mono">${r.score}</span>
              <span class="status-text ${r.state === 'WON' ? 'status-won' : 'status-lost'}">${r.label}</span>
            </div>
          </div>
        `).join('');
      }
    } catch {
      metricsEl.textContent = 'Dün raporu şu an yüklenemedi.';
    }
  }

  async function syncAutoPicks() {
    try {
      const res = await fetch(`/api/auto-picks?date=${TODAY_STR}`);
      const json = await res.json();
      if (!json.ok || !Array.isArray(json.matches)) return;

      let added = 0;
      for (const am of json.matches) {
        if (am.isLiveOnly) {
          // Canlı tahminler ayrı bir kart olarak SADECE Canlı sekmesinde (ve Tümü'nde) görünür;
          // Seçili Bülten'deki maç öncesi karta asla karışmaz!
          const liveExists = MATCHES.some(x => x.isLiveOnly && (x.id === am.id || (teamMatches(am.home, x.aliasesHome) && teamMatches(am.away, x.aliasesAway))));
          if (!liveExists) {
            MATCHES.unshift(am);
            if (am.comment) COMMENTS[am.id] = am.comment;
            added++;
          }
          continue;
        }

        // Maç öncesi Seçili Bülten maçları
        const preExists = MATCHES.some(x => !x.isLiveOnly && ((teamMatches(am.home, x.aliasesHome) && teamMatches(am.away, x.aliasesAway)) || x.id === am.id));
        if (!preExists) {
          MATCHES.push(am);
          if (am.comment) COMMENTS[am.id] = am.comment;
          added++;
        }
      }
      archiveTodayMatches();

      // Yeni güne geçildiğinde günün otomatik Banko / Yüksek Oran / Karışık kuponlarını yükle
      if (!IS_CURATED_DAY && Array.isArray(json.autoCoupons) && json.autoCoupons.length > 0 && PRESET_COUPONS.length === 0) {
        PRESET_COUPONS = json.autoCoupons;
      }

      const preCount = MATCHES.filter(m => !m.isLiveOnly).length;
      const liveOnlyCount = MATCHES.filter(m => m.isLiveOnly).length;
      const tabAll = document.getElementById('tabAll');
      const tabLive = document.getElementById('tabLive');
      const tabAuto = document.getElementById('tabAuto');
      if (tabAll) tabAll.textContent = `Tümü (${MATCHES.length})`;
      if (tabLive) tabLive.textContent = `Canlı (${liveOnlyCount})`;
      if (tabAuto) tabAuto.textContent = `Seçili Bülten (${preCount})`;

      const sub = document.getElementById('headerSubtitle');
      if (sub) {
        const dFormatted = new Date(TODAY_STR + 'T12:00:00Z').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
        sub.textContent = `${dFormatted} · ${MATCHES.length} Maç · Otomatik Bülten & Canlı Takip`;
      }

      if (added > 0) {
        renderAll();
        syncLiveScores();
      }
    } catch {}
  }

  async function syncLiveScores() {
    try {
      const schedRes = await fetch(`/api/sofascore/scheduled?date=${TODAY_STR}`)
        .then(r => r.json())
        .catch(() => ({ ok: false }));

      const events = (schedRes.ok && Array.isArray(schedRes.data?.events)) ? schedRes.data.events : [];

      if (events.length === 0) {
        setSyncUI('warn', 'Canlı akış yeniden bağlanıyor...');
        return;
      }

      let matched = 0;
      let historyChanged = false;
      for (const m of MATCHES) {
        const found = events.find(ev =>
          teamMatches(ev.homeTeam?.name, m.aliasesHome) &&
          teamMatches(ev.awayTeam?.name, m.aliasesAway)
        );
        if (found) {
          matched++;
          const st = parseEventStatus(found);
          const prev = state.liveData[m.id] || {};
          state.liveData[m.id] = {
            apiId: found.id,
            matchSlug: found.matchSlug || prev.matchSlug || null,
            fsId: found.fsId || prev.fsId || null,
            espnId: found.espnId || prev.espnId || null,
            espnLeague: found.espnLeague || prev.espnLeague || null,
            source: found.source || 'mackolik',
            status: st.status,
            statusDesc: st.statusDesc,
            minute: st.minute,
            minuteDisplay: found.minuteDisplay || null,
            periodId: found.periodId ?? prev.periodId ?? null,
            fsStage: found.fsStage ?? prev.fsStage ?? null,
            isHT: Boolean(found.isHT || st.statusDesc === 'Devre Arası' || found.fsStage === '38'),
            homeScore: found.homeScore?.current ?? null,
            awayScore: found.awayScore?.current ?? null,
            htHome: found.homeScore?.period1 ?? null,
            htAway: found.awayScore?.period1 ?? null,
            cornersHome: found.stats?.cornersHome ?? prev.cornersHome ?? null,
            cornersAway: found.stats?.cornersAway ?? prev.cornersAway ?? null,
            cardsHome: found.stats?.cardsHome ?? prev.cardsHome ?? null,
            cardsAway: found.stats?.cardsAway ?? prev.cardsAway ?? null,
            liveOdds: found.liveOdds || prev.liveOdds || null
          };
          if (recordLiveOddsHistory(m, state.liveData[m.id])) {
            historyChanged = true;
          }
          checkFavoriteMatchEvents(m, state.liveData[m.id]);
        }
      }
      if (historyChanged) saveOddsHistory(oddsHistoryMap);

      state.matchedCount = matched;
      const now = new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setSyncUI('ok', `Canlı · ${now}`);
      renderAll();

      // Eğer bir maçın istatistik penceresi açıksa onu da otomatik güncelle
      if (state.viewingStatsMatchId) {
        fetchMatchStats(state.viewingStatsMatchId, true);
      }
    } catch {
      setSyncUI('warn', 'Bağlantı yenileniyor...');
    }
  }

  // ==================== FAVORİ YILDIZLAMA & BİLDİRİM MOTORU ====================
  // Günlük anahtar kullan ki önceki günün biten maçları ertesi gün "Favorilerim (3)" hayalet sayısı bırakmasın
  const FAV_IDS_KEY = `iddaa_favorites_${TODAY_STR}`;
  const FAV_CUSTOM_KEY = `iddaa_favorite_custom_${TODAY_STR}`;
  const NOTIF_PROMPTED_KEY = 'iddaa_notif_prompted_v1';
  try {
    localStorage.removeItem('iddaa_favorites_v1');
    localStorage.removeItem('iddaa_favorite_custom_v1');
  } catch {}

  let swRegistration = null;
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').then(reg => {
      swRegistration = reg;
      // İzin zaten verilmişse arka plan Web Push aboneliğini otomatik yenile ve favorileri eşitle
      if ('Notification' in window && Notification.permission === 'granted') {
        ensureWebPushSubscribed(false);
      }
    }).catch(() => {});
  }

  function urlBase64ToUint8Array(base64String) {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = atob(base64);
    const out = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; i++) out[i] = rawData.charCodeAt(i);
    return out;
  }

  function buildFavoriteSyncPayload() {
    const list = [];
    for (const id of favoriteIds) {
      const m = MATCHES.find(x => x.id === id) || favCustomMatches[id] || onDemandMatches.get(id);
      if (m) {
        list.push({
          id: m.id,
          home: m.home,
          away: m.away,
          aliasesHome: m.aliasesHome || [m.home.toLowerCase()],
          aliasesAway: m.aliasesAway || [m.away.toLowerCase()]
        });
      }
    }
    return list;
  }

  async function ensureWebPushSubscribed(syncEvenWithoutSub = true) {
    try {
      let sub = null;
      if ('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && Notification.permission === 'granted') {
        const reg = swRegistration || await navigator.serviceWorker.ready;
        swRegistration = reg;
        sub = await reg.pushManager.getSubscription();
        if (!sub) {
          const keyRes = await fetch('/api/push-subscribe');
          const keyJson = await keyRes.json();
          if (keyJson.ok && keyJson.publicKey) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(keyJson.publicKey)
            });
          }
        }
      }
      if (sub || syncEvenWithoutSub) {
        await fetch('/api/push-subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            deviceId: DEVICE_ID,
            subscription: sub ? sub.toJSON() : null,
            favorites: buildFavoriteSyncPayload(),
            isMobile: IS_MOBILE_DEVICE
          })
        });
      }
      return Boolean(sub);
    } catch {
      return false;
    }
  }

  function loadFavIds() {
    try {
      const raw = localStorage.getItem(FAV_IDS_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr.map(Number) : []);
    } catch {
      return new Set();
    }
  }

  function saveFavIds() {
    try {
      localStorage.setItem(FAV_IDS_KEY, JSON.stringify([...favoriteIds]));
    } catch {}
  }

  function loadFavCustomMatches() {
    try {
      const raw = localStorage.getItem(FAV_CUSTOM_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  function saveFavCustomMatches() {
    try {
      localStorage.setItem(FAV_CUSTOM_KEY, JSON.stringify(favCustomMatches));
    } catch {}
  }

  const favoriteIds = loadFavIds();
  const favCustomMatches = loadFavCustomMatches();
  const favPrevSnapshot = {};      // matchId -> { status, statusDesc, homeScore, awayScore }
  const notifiedScorerKeys = new Set(); // `${matchId}_${minute}_${player}`
  let pendingFavMatchId = null;

  // Daha önce tüm bültenden aranıp favorilenen maçları MATCHES listesine geri yükle
  for (const [idStr, cm] of Object.entries(favCustomMatches)) {
    const idNum = Number(idStr);
    if (favoriteIds.has(idNum) && cm && !MATCHES.some(x => x.id === idNum)) {
      MATCHES.push(cm);
      if (cm.comment) COMMENTS[cm.id] = cm.comment;
    }
  }

  function showToast(title, body, isGoal = false) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const item = document.createElement('div');
    item.className = `toast-item${isGoal ? ' is-goal' : ''}`;
    item.innerHTML = `<div class="toast-title">${title}</div><div class="toast-body">${body}</div>`;
    stack.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      item.style.transition = 'opacity 0.25s';
      setTimeout(() => item.remove(), 260);
    }, 6000);
  }

  // Kısa, temiz gol/olay bildirim sesi (Web Audio — kullanıcı ilk dokunduğunda kilidi açılır)
  let audioCtx = null;
  function playAlertChime(isGoal = false) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const freqs = isGoal ? [880, 1174.66] : [659.25];
      freqs.forEach((f, idx) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.13);
        gain.gain.setValueAtTime(0.001, now + idx * 0.13);
        gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.13 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.13 + 0.22);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.13);
        osc.stop(now + idx * 0.13 + 0.24);
      });
    } catch {}
  }

  // ==================== ANONİM TELEMETRİ (ADMİN PANELİ İÇİN) ====================
  function getOrCreateDeviceId() {
    try {
      let id = localStorage.getItem('iddaa_dev_id_v1');
      if (!id) {
        id = 'dev_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        localStorage.setItem('iddaa_dev_id_v1', id);
      }
      return id;
    } catch {
      return 'dev_anon';
    }
  }

  const DEVICE_ID = getOrCreateDeviceId();
  const IS_MOBILE_DEVICE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || window.innerWidth <= 768;

  function pingTelemetry(type, extra = {}) {
    try {
      const notifPerm = ('Notification' in window) ? Notification.permission : 'unsupported';
      fetch('/api/telemetry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type,
          deviceId: DEVICE_ID,
          isMobile: IS_MOBILE_DEVICE,
          notifPerm,
          favCount: favoriteIds.size,
          ...extra
        })
      }).catch(() => {});
    } catch {}
  }

  function sendMatchNotification(title, body, isGoal = false) {
    showToast(title, body, isGoal);
    playAlertChime(isGoal);
    pingTelemetry('notif_sent', { title, detail: body });
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try {
      const opts = {
        body,
        tag: `iddaa_${title}_${Date.now()}`,
        renotify: true,
        silent: false
      };
      if (swRegistration && typeof swRegistration.showNotification === 'function') {
        swRegistration.showNotification(title, opts).catch(() => {
          try { new Notification(title, opts); } catch {}
        });
      } else {
        new Notification(title, opts);
      }
    } catch {}
  }

  function updateModalStarBtn(matchId) {
    const btn = document.getElementById('statsModalStar');
    if (!btn) return;
    const isFav = favoriteIds.has(matchId);
    btn.classList.toggle('is-fav', isFav);
    btn.textContent = isFav ? '★' : '☆';
    btn.title = isFav ? 'Favorilerden çıkar' : 'Favorilere ekle';
  }

  function commitFavorite(matchId) {
    let m = MATCHES.find(x => x.id === matchId);
    if (!m) {
      const od = onDemandMatches.get(matchId);
      if (od) {
        m = {
          ...od,
          aliasesHome: [od.home.toLowerCase()],
          aliasesAway: [od.away.toLowerCase()],
          picks: od.picks && od.picks.length ? od.picks : [{ label: 'Takip', odd: 1.0, rule: 'CUSTOM', primary: true }]
        };
        MATCHES.push(m);
        if (m.comment) COMMENTS[m.id] = m.comment;
        favCustomMatches[m.id] = m;
        saveFavCustomMatches();
      }
    }
    favoriteIds.add(matchId);
    saveFavIds();

    // Mevcut canlı durumu başlangıç (baseline) olarak kaydet ki eski olaylar tekrar bildirim atmasın
    const cur = getEffectiveLive(matchId);
    const curIsHT = Boolean(cur.isHT || cur.statusDesc === 'Devre Arası' || cur.fsStage === '38');
    favPrevSnapshot[matchId] = {
      status: cur.status,
      statusDesc: cur.statusDesc || '',
      isHT: curIsHT,
      periodId: cur.periodId ?? null,
      fsStage: cur.fsStage ?? null,
      minute: cur.minute ?? null,
      secondHalfSent: cur.periodId === 2 || cur.fsStage === '13' || (cur.minute !== null && cur.minute >= 46 && !curIsHT),
      homeScore: cur.homeScore ?? 0,
      awayScore: cur.awayScore ?? 0
    };

    if (m) {
      showToast('Favorilere eklendi', `${m.home} - ${m.away} · Maç olayları bu cihaza bildirilecek.`);
    }
    if (state.viewingStatsMatchId === matchId) updateModalStarBtn(matchId);
    pingTelemetry('fav_update');
    ensureWebPushSubscribed(true);
    renderAll();
  }

  function removeFavorite(matchId) {
    favoriteIds.delete(matchId);
    saveFavIds();
    delete favPrevSnapshot[matchId];
    if (favCustomMatches[matchId]) {
      delete favCustomMatches[matchId];
      saveFavCustomMatches();
    }
    if (state.viewingStatsMatchId === matchId) updateModalStarBtn(matchId);
    pingTelemetry('fav_update');
    ensureWebPushSubscribed(true);
    renderAll();
  }

  function openNotifPrompt(matchId) {
    pendingFavMatchId = matchId;
    document.getElementById('notifPromptModal')?.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeNotifPrompt() {
    document.getElementById('notifPromptModal')?.classList.add('hidden');
    if (!state.viewingStatsMatchId) document.body.style.overflow = '';
    pendingFavMatchId = null;
  }

  function handleStarClick(matchId) {
    if (favoriteIds.has(matchId)) {
      removeFavorite(matchId);
      return;
    }
    const alreadyPrompted = localStorage.getItem(NOTIF_PROMPTED_KEY) === '1';
    const canAsk = ('Notification' in window) && Notification.permission === 'default';
    if (!alreadyPrompted && canAsk) {
      openNotifPrompt(matchId);
      return;
    }
    commitFavorite(matchId);
  }

  async function pollGoalScorerForFavorite(m, liveObj, attempt = 0) {
    if (!favoriteIds.has(m.id)) return;
    const live = state.liveData[m.id] || liveObj;
    if (!live || (!live.fsId && !live.espnId && !live.apiId)) return;

    try {
      const params = new URLSearchParams();
      if (live.fsId) params.set('fsId', live.fsId);
      if (live.apiId) params.set('id', live.apiId);
      if (live.matchSlug) params.set('slug', live.matchSlug);
      if (live.espnId) params.set('espnId', live.espnId);
      if (live.espnLeague) params.set('espnLeague', live.espnLeague);
      const res = await fetch(`/api/match-stats?${params.toString()}`);
      const json = await res.json();
      const events = (json.ok && Array.isArray(json.data?.events)) ? json.data.events : [];
      const goalEvents = events.filter(ev => ev.kind === 'goal' && ev.player);

      let foundNewScorer = false;
      const latestGoal = goalEvents[goalEvents.length - 1];
      if (latestGoal) {
        const key = `${m.id}_${latestGoal.minute}_${latestGoal.player}`;
        if (!notifiedScorerKeys.has(key)) {
          notifiedScorerKeys.add(key);
          foundNewScorer = true;
          const assistPart = latestGoal.assist ? ` · Asist: ${latestGoal.assist}` : '';
          sendMatchNotification(
            `Golü atan: ${latestGoal.player}`,
            `${m.home} ${live.homeScore ?? 0}-${live.awayScore ?? 0} ${m.away} (${latestGoal.minute})${assistPart}`,
            true
          );
        }
      }

      // Golü atan bilgisi 8-30 sn geç düşebildiği için en fazla 3 kez tekrar kontrol et
      if (!foundNewScorer && attempt < 3) {
        const delays = [8000, 14000, 20000];
        setTimeout(() => pollGoalScorerForFavorite(m, live, attempt + 1), delays[attempt] || 15000);
      }
    } catch {}
  }

  function checkFavoriteMatchEvents(m, curLive) {
    if (!favoriteIds.has(m.id) || !curLive) return;
    const prev = favPrevSnapshot[m.id];
    const hNow = curLive.homeScore ?? 0;
    const aNow = curLive.awayScore ?? 0;
    const descNow = curLive.statusDesc || '';
    const isHTNow = Boolean(curLive.isHT || descNow === 'Devre Arası' || curLive.fsStage === '38');
    const periodNow = curLive.periodId ?? null;
    const stageNow = curLive.fsStage ?? null;
    const minNow = curLive.minute ?? null;

    // İlk eşleşmede sadece mevcut durumu kaydet (sayfa açılışında sahte bildirim atma)
    if (!prev) {
      favPrevSnapshot[m.id] = {
        status: curLive.status,
        statusDesc: descNow,
        isHT: isHTNow,
        periodId: periodNow,
        fsStage: stageNow,
        minute: minNow,
        secondHalfSent: periodNow === 2 || stageNow === '13' || (minNow !== null && minNow >= 46 && !isHTNow),
        homeScore: hNow,
        awayScore: aNow
      };
      return;
    }

    let secondHalfSent = Boolean(prev.secondHalfSent);

    // 1. Maç başladı
    if (prev.status === 'notstarted' && curLive.status === 'inprogress') {
      sendMatchNotification('Maç başladı', `${m.home} - ${m.away} karşılaşması başladı.`);
    }

    // 2. Gol oldu! (Hem canlıda hem de 90+'da bitişle aynı anda düşen gollerde çalışır)
    if (curLive.status !== 'notstarted' && (hNow > prev.homeScore || aNow > prev.awayScore)) {
      const scorerTeam = hNow > prev.homeScore ? m.home : m.away;
      const minText = minNow ? `${minNow}'` : (curLive.status === 'finished' ? 'MS' : 'Canlı');
      sendMatchNotification(
        `GOL! ${scorerTeam}`,
        `${m.home} ${hNow}-${aNow} ${m.away} (${minText})`,
        true
      );
      pollGoalScorerForFavorite(m, curLive, 0);
    }

    // 3. Devre arasına girdi (Mackolik İY veya Flashscore stage=38)
    if (!prev.isHT && isHTNow) {
      sendMatchNotification('Devre arası', `${m.home} ${hNow}-${aNow} ${m.away} · İlk yarı sona erdi.`);
    }

    // 4. İkinci yarı başladı (Devre arası çıkışı, periodId 1->2, Flashscore stage->13 veya dk 45->46+)
    const crossedToSecondHalf =
      (prev.isHT && curLive.status === 'inprogress' && !isHTNow) ||
      (prev.periodId === 1 && periodNow === 2) ||
      (prev.fsStage && prev.fsStage !== '13' && stageNow === '13') ||
      (prev.minute !== null && prev.minute <= 45 && minNow !== null && minNow >= 46 && minNow <= 52 && !isHTNow);

    if (!secondHalfSent && curLive.status === 'inprogress' && crossedToSecondHalf) {
      secondHalfSent = true;
      sendMatchNotification('İkinci yarı başladı', `${m.home} ${hNow}-${aNow} ${m.away}`);
    }

    // 5. Maç bitti
    if (prev.status === 'inprogress' && curLive.status === 'finished') {
      sendMatchNotification('Maç bitti', `Maç Sonu: ${m.home} ${hNow}-${aNow} ${m.away}`);
    }

    favPrevSnapshot[m.id] = {
      status: curLive.status,
      statusDesc: descNow,
      isHT: isHTNow,
      periodId: periodNow,
      fsStage: stageNow,
      minute: minNow,
      secondHalfSent,
      homeScore: hNow,
      awayScore: aNow
    };
  }

  // ==================== CANLI MAÇ İSTATİSTİKLERİ PENCERESİ ====================
  function parseStatNumeric(val) {
    const n = Number(String(val || '').replace(/[^\d.]/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  const onDemandMatches = new Map(); // id -> match object from global search
  let searchTimer = null;

  async function runGlobalBulletinSearch(rawQuery) {
    const box = document.getElementById('globalSearchBox');
    if (!box) return;
    const q = rawQuery.trim();
    if (q.length < 3) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    box.classList.remove('hidden');
    box.innerHTML = `<div class="gs-header"><span>Tüm bültende aranıyor...</span></div>`;

    try {
      const res = await fetch(`/api/search-bulletin?q=${encodeURIComponent(q)}&date=${TODAY_STR}`);
      const json = await res.json();
      const results = (json.ok && Array.isArray(json.results)) ? json.results : [];

      if (results.length === 0) {
        box.innerHTML = `<div class="gs-header"><span>Tüm bültende "${q}" için maç bulunamadı.</span></div>`;
        return;
      }

      for (const r of results) {
        onDemandMatches.set(r.id, {
          id: r.id,
          home: r.home,
          away: r.away,
          league: r.league,
          leagueKey: 'dunya',
          time: r.time,
          standings: r.standings,
          injuries: r.comment,
          comment: r.comment,
          picks: r.picks || [],
          odds: r.odds || {}
        });
        state.liveData[r.id] = {
          apiId: r.apiId,
          matchSlug: r.matchSlug,
          fsId: r.fsId || null,
          espnId: r.espnId,
          espnLeague: r.espnLeague,
          source: 'mackolik',
          status: r.status,
          statusDesc: r.statusDesc,
          minute: r.minute,
          homeScore: r.homeScore,
          awayScore: r.awayScore,
          htHome: r.htHome,
          htAway: r.htAway
        };
      }

      box.innerHTML = `
        <div class="gs-header">
          <span>Tüm bültenden anlık analiz (${results.length} maç)</span>
          <span style="color:var(--text-3);font-weight:400;">Analiz için maça tıkla</span>
        </div>
        <div class="gs-list">
          ${results.map(r => {
            const p0 = (r.picks && r.picks[0]) ? `${r.picks[0].label} · ${Number(r.picks[0].odd).toFixed(2)}` : 'Analiz hazır';
            const scoreStr = r.status === 'notstarted'
              ? r.time
              : `${r.homeScore ?? 0}-${r.awayScore ?? 0} (${r.status === 'finished' ? 'MS' : (r.minute ? r.minute + "'" : 'Canlı')})`;
            return `
              <div class="gs-item" data-open-ondemand="${r.id}">
                <div class="gs-left">
                  <span class="gs-teams">${r.home} - ${r.away}</span>
                  <span class="gs-meta">${r.league} · ${scoreStr}</span>
                </div>
                <div class="gs-right">
                  <span class="gs-pick">${p0}</span>
                  <span class="gs-meta">Yorum ve istatistik &rarr;</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
    } catch {
      box.innerHTML = `<div class="gs-header"><span>Bülten araması geçici olarak yanıt vermedi.</span></div>`;
    }
  }

  function formatLiveMinuteLabel(live) {
    if (!live) return '';
    if (live.status === 'finished') {
      if (live.statusDesc === 'Uzatma Sonu') return 'Uzatma sonu';
      if (live.statusDesc === 'Penaltılar Sonu') return 'Penaltılar';
      return 'Maç sonu';
    }
    if (live.status === 'inprogress') {
      if (live.minuteDisplay) return live.minuteDisplay;
      if (live.statusDesc === 'Devre Arası') return 'Devre arası';
      if (live.statusDesc === 'Uzatma İY') return 'Uzatma İY';
      if (live.statusDesc === 'Penaltılar') return 'Penaltılar';
      return live.minute ? `${live.minute}'` : 'Canlı';
    }
    return '';
  }

  function shortSurname(fullName) {
    const parts = String(fullName || '').trim().split(/\s+/);
    if (parts.length <= 1) return parts[0] || '';
    // "L. Messi" veya "V. Junior" gibi formatlarda soyadı al
    const last = parts[parts.length - 1];
    return last.length <= 12 ? last : last.slice(0, 11) + '.';
  }

  function splitIntoFormationRows(side) {
    const starters = Array.isArray(side?.starters) ? side.starters : [];
    if (starters.length === 0) return [];

    // Kaleciyi başa al
    const gkIdx = starters.findIndex(p => p.pos === 'KL');
    const ordered = [...starters];
    if (gkIdx > 0) {
      const [gk] = ordered.splice(gkIdx, 1);
      ordered.unshift(gk);
    }

    const nums = String(side?.formation || '')
      .split('-')
      .map(n => Number(n.trim()))
      .filter(n => Number.isFinite(n) && n > 0);

    const sum = nums.reduce((a, b) => a + b, 0);
    if (nums.length >= 2 && sum === ordered.length - 1) {
      const rows = [[ordered[0]]];
      let cursor = 1;
      for (const count of nums) {
        rows.push(ordered.slice(cursor, cursor + count));
        cursor += count;
      }
      return rows;
    }

    // Diziliş yoksa mevkiye göre grupla (KL -> DF -> OS -> FV)
    const gk = ordered.slice(0, 1);
    const rest = ordered.slice(1);
    const defs = rest.filter(p => p.pos === 'DF');
    const mids = rest.filter(p => p.pos === 'OS');
    const fwds = rest.filter(p => p.pos === 'FV');
    const other = rest.filter(p => p.pos !== 'DF' && p.pos !== 'OS' && p.pos !== 'FV');
    const rows = [gk];
    if (defs.length) rows.push(defs);
    if (mids.length || other.length) rows.push([...mids, ...other]);
    if (fwds.length) rows.push(fwds);
    return rows.filter(r => r.length > 0);
  }

  function renderPitchHalf(side, isAway) {
    let rows = splitIntoFormationRows(side);
    if (isAway) rows = [...rows].reverse();
    return `
      <div class="pitch-half ${isAway ? 'is-away' : 'is-home'}">
        ${rows.map(row => `
          <div class="pitch-row">
            ${row.map(p => `
              <div class="pitch-player" title="${p.name} (#${p.jersey || '-'})">
                <span class="pitch-badge ${isAway ? 'is-away' : 'is-home'} mono">
                  ${p.jersey || '·'}
                  ${p.subbedOut ? '<i class="pitch-sub-dot" title="Oyundan çıktı"></i>' : ''}
                </span>
                <span class="pitch-name">${shortSurname(p.name)}</span>
              </div>
            `).join('')}
          </div>
        `).join('')}
      </div>
    `;
  }

  let lineupViewMode = 'pitch'; // 'pitch' | 'list'

  function renderLineupsSection(lineups) {
    const box = document.getElementById('statsLineupsBox');
    if (!box) return;
    if (!lineups || (!lineups.home?.starters?.length && !lineups.away?.starters?.length)) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const home = lineups.home || {};
    const away = lineups.away || {};

    const renderTeamCol = (side) => {
      const startersHtml = (side.starters || []).map(p => {
        const subMark = p.subbedOut ? '<span class="lu-sub-out" title="Oyundan çıktı">↓</span>' : '';
        return `
          <div class="lu-player">
            <span class="lu-num mono">${p.jersey || '·'}</span>
            <span class="lu-name">${p.name}${subMark}</span>
            <span class="lu-pos">${p.pos}</span>
          </div>
        `;
      }).join('');

      const subsHtml = (side.subs || []).length > 0
        ? `
          <details class="lu-subs-details">
            <summary>Yedekler (${side.subs.length})</summary>
            <div class="lu-subs-list">
              ${side.subs.map(p => {
                const subMark = p.subbedIn ? '<span class="lu-sub-in" title="Oyuna girdi">↑</span>' : '';
                return `<div class="lu-player is-sub"><span class="lu-num mono">${p.jersey || '·'}</span><span class="lu-name">${p.name}${subMark}</span><span class="lu-pos">${p.pos}</span></div>`;
              }).join('')}
            </div>
          </details>
        `
        : '';

      return `
        <div class="lu-col">
          <div class="lu-team-head">
            <span class="lu-team-name">${side.team}</span>
            ${side.formation ? `<span class="lu-form mono">${side.formation}</span>` : ''}
          </div>
          <div class="lu-list">${startersHtml}</div>
          ${subsHtml}
        </div>
      `;
    };

    const pitchHtml = `
      <div class="pitch-legend">
        <span class="pitch-leg-team"><span class="pitch-dot is-home"></span>${home.team || 'Ev sahibi'} ${home.formation ? `<strong class="mono">${home.formation}</strong>` : ''}</span>
        <span class="pitch-leg-team away">${away.formation ? `<strong class="mono">${away.formation}</strong>` : ''} ${away.team || 'Deplasman'}<span class="pitch-dot is-away"></span></span>
      </div>
      <div class="pitch-board">
        <svg class="pitch-svg" viewBox="0 0 360 540" preserveAspectRatio="none" aria-hidden="true">
          <rect x="8" y="8" width="344" height="524" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
          <line x1="8" y1="270" x2="352" y2="270" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
          <circle cx="180" cy="270" r="42" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
          <circle cx="180" cy="270" r="2.5" fill="rgba(255,255,255,0.35)"/>
          <rect x="84" y="8" width="192" height="72" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
          <rect x="132" y="8" width="96" height="26" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
          <rect x="84" y="460" width="192" height="72" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
          <rect x="132" y="506" width="96" height="26" fill="none" stroke="rgba(255,255,255,0.22)" stroke-width="1.5"/>
        </svg>
        <div class="pitch-players-layer">
          ${renderPitchHalf(home, false)}
          ${renderPitchHalf(away, true)}
        </div>
      </div>
    `;

    const listHtml = `
      <div class="lu-grid">
        ${renderTeamCol(home)}
        ${renderTeamCol(away)}
      </div>
    `;

    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="lu-head-bar">
        <span class="events-title" style="margin-bottom:0;">İlk 11 ve dizilişler</span>
        <div class="lu-toggle">
          <button type="button" class="lu-tbtn ${lineupViewMode === 'pitch' ? 'active' : ''}" data-lu-mode="pitch">Saha</button>
          <button type="button" class="lu-tbtn ${lineupViewMode === 'list' ? 'active' : ''}" data-lu-mode="list">Liste</button>
        </div>
      </div>
      ${lineupViewMode === 'pitch' ? pitchHtml : listHtml}
    `;

    box.querySelectorAll('[data-lu-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        lineupViewMode = btn.dataset.luMode;
        renderLineupsSection(lineups);
      });
    });
  }

  function renderStatsModalBody(matchId, loading, errorMsg) {
    const m = MATCHES.find(x => x.id === matchId) || onDemandMatches.get(matchId);
    if (!m) return;
    const live = getEffectiveLive(matchId);
    const leagueName = LEAGUE_TR[m.leagueKey] || m.league;

    document.getElementById('statsModalTitle').textContent = `${m.home} - ${m.away}`;
    const minStr = live.status === 'inprogress'
      ? `CANLI · ${formatLiveMinuteLabel(live)}`
      : live.status === 'finished' ? formatLiveMinuteLabel(live).toUpperCase() : `${m.time} (Başlamadı)`;
    document.getElementById('statsModalSub').textContent = `${leagueName} · ${minStr} · Otomatik 5 sn`;

    const hScore = live.status === 'notstarted' ? '—' : (live.homeScore ?? 0);
    const aScore = live.status === 'notstarted' ? '—' : (live.awayScore ?? 0);
    const htStr = (live.htHome !== null && live.htHome !== undefined && live.status !== 'notstarted')
      ? `<span class="modal-sub">İlk Yarı: ${live.htHome} - ${live.htAway}</span>` : '';

    document.getElementById('statsScoreBanner').innerHTML = `
      <div class="stats-team">${m.home}</div>
      <div class="stats-center">
        <div class="stats-big-score">${hScore} - ${aScore}</div>
        <span class="minute-pill ${live.status === 'inprogress' ? 'is-live' : live.status === 'finished' ? 'is-ft' : ''}">${minStr}</span>
        ${htStr}
      </div>
      <div class="stats-team away">${m.away}</div>
    `;

    const commentText = COMMENTS[m.id] || m.comment || m.injuries;
    document.getElementById('statsCommentBox').innerHTML = `
      <strong>Maç yorumu</strong>
      ${commentText}
    `;

    // Modal içinde tahminleri de göster (özellikle tüm bültenden aranan maçlar için!)
    const modalPicksEl = document.getElementById('statsModalPicks');
    if (modalPicksEl) {
      if (m.picks && m.picks.length > 0) {
        modalPicksEl.classList.remove('hidden');
        modalPicksEl.innerHTML = m.picks.map(p => {
          const ev = Evaluator.evaluate(p.rule, live);
          const statusLabel = ev.label === 'TUTTU' ? 'Tuttu' : ev.label === 'YATTI' ? 'Yattı' : ev.label;
          const curLiveOdd = (live.status === 'inprogress' && live.liveOdds && live.liveOdds[p.rule])
            ? Number(live.liveOdds[p.rule])
            : null;
          const effectiveOdd = curLiveOdd || Number(p.odd) || 0;
          const canAdd = effectiveOdd > 1.01;
          const liveOddHtml = curLiveOdd
            ? `<span class="live-odd-mini" title="Anlık canlı oran">Canlı ${curLiveOdd.toFixed(2)}</span>`
            : '';
          return `
            <div class="pick-row ${p.primary ? 'is-primary' : ''}" ${canAdd ? `data-add-match="${m.id}" data-add-label="${p.label}" data-add-odd="${effectiveOdd}" data-add-rule="${p.rule}" title="Kuponuma ekle"` : ''}>
              <div class="pick-left">
                ${p.primary ? '<span class="pick-tag">Ana</span>' : ''}
                <span class="pick-label">${p.label}</span>
              </div>
              <div class="pick-right">
                ${Number(p.odd) > 0 ? `<span class="odd-val">${Number(p.odd).toFixed(2)}</span>` : `<span class="odd-val" style="color:var(--text-3)">Askıda</span>`}
                ${liveOddHtml}
                <span class="status-text ${statusClass(ev.state)}">${statusLabel}</span>
              </div>
            </div>
          `;
        }).join('');
      } else {
        modalPicksEl.classList.add('hidden');
        modalPicksEl.innerHTML = '';
      }
    }

    document.getElementById('statsInfoBox').innerHTML = `
      <div><strong>Puan Durumu:</strong> ${m.standings}</div>
      <div style="margin-top:4px;"><strong>Sakat / Cezalı ve Notlar:</strong> ${m.injuries}</div>
    `;

    const contentEl = document.getElementById('statsContent');
    const eventsEl = document.getElementById('statsEventsBox');
    const ohBox = document.getElementById('statsOddsHistoryBox');
    const cached = state.statsCache[matchId];

    // İlk 11 açıklandıysa maç başlamadan önce de (ve canlıda/maç sonunda) göster!
    renderLineupsSection(cached?.lineups || null);

    // Başlamamış maçta veya yükleme/hata durumunda önceki maçtan kalan olay/oran geçmişini kesinlikle temizle
    if (live.status === 'notstarted') {
      if (eventsEl) { eventsEl.classList.add('hidden'); eventsEl.innerHTML = ''; }
      if (ohBox) { ohBox.classList.add('hidden'); ohBox.innerHTML = ''; }
      contentEl.innerHTML = `<div class="empty-state">Maç henüz başlamadığı için canlı istatistik oluşmadı.</div>`;
      return;
    }

    if (loading) {
      if (eventsEl) { eventsEl.classList.add('hidden'); eventsEl.innerHTML = ''; }
      if (ohBox) { ohBox.classList.add('hidden'); ohBox.innerHTML = ''; }
      contentEl.innerHTML = `<div class="empty-state">Canlı maç istatistikleri yükleniyor...</div>`;
      return;
    }
    if (errorMsg) {
      if (eventsEl) { eventsEl.classList.add('hidden'); eventsEl.innerHTML = ''; }
      if (ohBox) { ohBox.classList.add('hidden'); ohBox.innerHTML = ''; }
      contentEl.innerHTML = `<div class="empty-state">${errorMsg}</div>`;
      return;
    }

    if (eventsEl) {
      if (cached && Array.isArray(cached.events) && cached.events.length > 0) {
        eventsEl.classList.remove('hidden');
        eventsEl.innerHTML = `<div class="events-title">Goller ve kartlar</div>` + cached.events.map(ev => {
          const markClass = ev.kind === 'goal' ? 'is-goal' : ev.kind === 'red' ? 'is-red' : 'is-yellow';
          const assistHtml = ev.assist ? `<span class="event-assist">Asist: ${ev.assist}</span>` : '';
          return `
            <div class="event-row">
              <span class="event-min">${ev.minute}</span>
              <span class="event-mark ${markClass}"></span>
              <div class="event-text">
                <strong>${ev.player || ev.label}</strong>
                <span class="event-meta">${ev.label} · ${ev.team}</span>
                ${assistHtml}
              </div>
            </div>
          `;
        }).join('');
      } else {
        eventsEl.classList.add('hidden');
        eventsEl.innerHTML = '';
      }
    }

    if (ohBox) {
      const marketEntries = ALL_LIVE_MARKETS.map(([rule, label]) => {
        const arr = oddsHistoryMap[`${m.id}_${rule}`] || [];
        if (arr.length === 0) return null;
        const pickObj = (m.picks || []).find(p => p.rule === rule);
        const initText = pickObj ? `İlk oran: ${pickObj.odd.toFixed(2)}` : `İlk takip: ${arr[0].odd.toFixed(2)}`;
        const chips = arr.map(pt => {
          const arrow = pt.delta < 0 ? `<span class="oh-down">↓</span>` : pt.delta > 0 ? `<span class="oh-up">↑</span>` : '';
          return `<span class="oh-chip">${pt.min} (${pt.score}) <strong>${pt.odd.toFixed(2)}</strong>${arrow}</span>`;
        }).join('');
        return `
          <div class="oh-pick-group">
            <div class="oh-pick-head">
              <span>${label}${pickObj ? ' · Tahmin' : ''}</span>
              <span class="oh-init">${initText}</span>
            </div>
            <div class="oh-list">${chips}</div>
          </div>
        `;
      }).filter(Boolean);

      if (marketEntries.length > 0) {
        ohBox.classList.remove('hidden');
        ohBox.innerHTML = `<div class="events-title">Canlı oran geçmişi</div>` + marketEntries.join('');
      } else {
        ohBox.classList.add('hidden');
        ohBox.innerHTML = '';
      }
    }

    if (!cached || !cached.stats || cached.stats.length === 0) {
      contentEl.innerHTML = `<div class="empty-state">${live.status === 'notstarted' ? 'Maç henüz başlamadığı için canlı istatistik oluşmadı.' : 'Bu maç için canlı istatistik verisi bekleniyor...'}</div>`;
      return;
    }

    contentEl.innerHTML = cached.stats.map(row => {
      const hNum = parseStatNumeric(row.home);
      const aNum = parseStatNumeric(row.away);
      const sum = hNum + aNum;
      const hPct = sum > 0 ? Math.round((hNum / sum) * 100) : 50;
      const aPct = sum > 0 ? Math.round((aNum / sum) * 100) : 50;
      return `
        <div class="stat-row">
          <div class="stat-labels">
            <span class="stat-val">${row.home}</span>
            <span class="stat-name">${row.label}</span>
            <span class="stat-val away">${row.away}</span>
          </div>
          <div class="stat-bar-track">
            <div class="stat-bar-left"><div class="stat-fill-home" style="width:${hPct}%"></div></div>
            <div class="stat-bar-right"><div class="stat-fill-away" style="width:${aPct}%"></div></div>
          </div>
        </div>
      `;
    }).join('');
  }

  const intlOddsCache = {};

  function renderIntlOddsBox(matchId) {
    const box = document.getElementById('statsIntlOddsBox');
    if (!box) return;
    const m = MATCHES.find(x => x.id === matchId) || onDemandMatches.get(matchId);
    const data = intlOddsCache[matchId];

    const iddaaMs = m?.odds?.ms || null;
    const hasIddaa = iddaaMs && (iddaaMs['1'] || iddaaMs['0'] || iddaaMs['2']);
    const hasNesine = Boolean(data?.nesine && (data.nesine.o1 || data.nesine.o0 || data.nesine.o2));

    if (!hasIddaa && !hasNesine) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    const rows = [];
    if (hasIddaa) {
      rows.push(`
        <div class="intl-row is-tr">
          <span class="intl-book">İddaa</span>
          <span class="intl-odd mono">${iddaaMs['1'] ? Number(iddaaMs['1']).toFixed(2) : '—'}</span>
          <span class="intl-odd mono">${iddaaMs['0'] ? Number(iddaaMs['0']).toFixed(2) : '—'}</span>
          <span class="intl-odd mono">${iddaaMs['2'] ? Number(iddaaMs['2']).toFixed(2) : '—'}</span>
        </div>
      `);
    }
    if (hasNesine) {
      rows.push(`
        <div class="intl-row">
          <span class="intl-book">Nesine</span>
          <span class="intl-odd mono">${data.nesine.o1 ? data.nesine.o1.toFixed(2) : '—'}</span>
          <span class="intl-odd mono">${data.nesine.o0 ? data.nesine.o0.toFixed(2) : '—'}</span>
          <span class="intl-odd mono">${data.nesine.o2 ? data.nesine.o2.toFixed(2) : '—'}</span>
        </div>
      `);
    }

    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="intl-head">
        <span class="events-title" style="margin-bottom:0;">Bülten oranları</span>
      </div>
      <div class="intl-table">
        <div class="intl-row is-header">
          <span>Kaynak</span>
          <span>MS 1</span>
          <span>MS 0</span>
          <span>MS 2</span>
        </div>
        ${rows.join('')}
      </div>
    `;
  }

  async function fetchIntlOdds(matchId) {
    const m = MATCHES.find(x => x.id === matchId) || onDemandMatches.get(matchId);
    if (!m) return;
    if (intlOddsCache[matchId]) {
      renderIntlOddsBox(matchId);
      return;
    }
    try {
      const url = `/api/intl-odds?home=${encodeURIComponent(m.home)}&away=${encodeURIComponent(m.away)}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.ok) {
        intlOddsCache[matchId] = json;
        if (state.viewingStatsMatchId === matchId) {
          renderIntlOddsBox(matchId);
        }
      }
    } catch {}
  }

  async function fetchMatchStats(matchId, silent = false) {
    const live = state.liveData[matchId];
    if (!live || (!live.fsId && !live.apiId && !live.espnId)) {
      if (state.viewingStatsMatchId === matchId) renderStatsModalBody(matchId, false, null);
      return;
    }

    // Maç başlamadıysa sadece ESPN İlk 11'i (açıklandıysa) kontrol et
    if (live.status === 'notstarted') {
      if (state.viewingStatsMatchId === matchId) renderStatsModalBody(matchId, false, null);
      if (live.espnId && live.espnLeague && !state.statsCache[matchId]?.lineups) {
        try {
          const r = await fetch(`/api/match-stats?espnId=${encodeURIComponent(live.espnId)}&espnLeague=${encodeURIComponent(live.espnLeague)}&lineupsOnly=1`);
          const j = await r.json();
          if (j.ok && j.data?.lineups) {
            state.statsCache[matchId] = { ...(state.statsCache[matchId] || {}), lineups: j.data.lineups };
            if (state.viewingStatsMatchId === matchId) renderStatsModalBody(matchId, false, null);
          }
        } catch {}
      }
      return;
    }

    if (!silent && !state.statsCache[matchId]) {
      renderStatsModalBody(matchId, true, null);
    }

    try {
      const params = new URLSearchParams();
      if (live.fsId) params.set('fsId', live.fsId);
      if (live.apiId) params.set('id', live.apiId);
      if (live.matchSlug) params.set('slug', live.matchSlug);
      if (live.espnId) params.set('espnId', live.espnId);
      if (live.espnLeague) params.set('espnLeague', live.espnLeague);
      const url = `/api/match-stats?${params.toString()}`;
      const res = await fetch(url);
      const json = await res.json();
      if (json.ok && json.data) {
        state.statsCache[matchId] = json.data;
        if (state.liveData[matchId]) {
          let updatedScore = false;
          // Olaylarda skordan daha fazla gol varsa skoru anında eşitle (gol görünüp skorun geri kalmasını sıfırlar!)
          if (Array.isArray(json.data.events) && json.data.events.length > 0) {
            const evHomeGoals = json.data.events.filter(ev => ev.kind === 'goal' && ev.side === 'home').length;
            const evAwayGoals = json.data.events.filter(ev => ev.kind === 'goal' && ev.side === 'away').length;
            const curH = state.liveData[matchId].homeScore ?? 0;
            const curA = state.liveData[matchId].awayScore ?? 0;
            if (evHomeGoals > curH || evAwayGoals > curA) {
              state.liveData[matchId].homeScore = Math.max(curH, evHomeGoals);
              state.liveData[matchId].awayScore = Math.max(curA, evAwayGoals);
              updatedScore = true;
              const matchObj = MATCHES.find(x => x.id === matchId);
              if (matchObj) checkFavoriteMatchEvents(matchObj, state.liveData[matchId]);
            }
          }
          if (json.data.summary) {
            const s = json.data.summary;
            if (s.cornersHome !== null) state.liveData[matchId].cornersHome = s.cornersHome;
            if (s.cornersAway !== null) state.liveData[matchId].cornersAway = s.cornersAway;
            if (s.cardsHome !== null) state.liveData[matchId].cardsHome = s.cardsHome;
            if (s.cardsAway !== null) state.liveData[matchId].cardsAway = s.cardsAway;
            updatedScore = true;
          }
          if (updatedScore) renderAll();
        }
        if (state.viewingStatsMatchId === matchId) {
          renderStatsModalBody(matchId, false, null);
        }
      } else if (!silent && state.viewingStatsMatchId === matchId) {
        renderStatsModalBody(matchId, false, 'İstatistik verisi güncelleniyor...');
      }
    } catch {
      if (!silent && state.viewingStatsMatchId === matchId) {
        renderStatsModalBody(matchId, false, 'İstatistik bağlantısı yenileniyor...');
      }
    }
  }

  const liveStreamCache = {};

  function renderLiveStreamBox(matchId, expanded = false, explicitRequested = false) {
    const box = document.getElementById('statsStreamBox');
    if (!box) return;
    const live = getEffectiveLive(matchId);
    const data = liveStreamCache[matchId];
    const allowShow = live.status === 'inprogress' || Boolean(data && data.ok && data.isCustom);
    if (!allowShow) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }

    if (data === undefined) {
      if (explicitRequested && live.status === 'inprogress') {
        box.classList.remove('hidden');
        box.innerHTML = `<div class="stream-bar"><span class="stream-channel" style="color:var(--text-3);">Canlı yayın bağlantısı aranıyor...</span></div>`;
      } else {
        box.classList.add('hidden');
        box.innerHTML = '';
      }
      return;
    }

    if (!data || !data.ok) {
      if (explicitRequested && live.status === 'inprogress') {
        box.classList.remove('hidden');
        box.innerHTML = `<div class="stream-bar"><span class="stream-channel" style="color:var(--text-3);">Bu maç için canlı yayın bağlantısı bulunamadı.</span></div>`;
      } else {
        box.classList.add('hidden');
        box.innerHTML = '';
      }
      return;
    }

    const badgeText = data.isCustom ? ' · Özel yayın' : (data.verified ? ' · Resmi yayın' : '');
    const extLinkLabel = data.isYouTube === false ? 'Yayını yeni sekmede aç' : "YouTube'da aç";

    box.classList.remove('hidden');
    if (expanded) {
      box.innerHTML = `
        <div class="stream-bar">
          <div class="stream-info">
            <span class="live-dot"></span>
            <span class="stream-channel">${data.channel}${badgeText}</span>
          </div>
          <div class="stream-actions">
            <a href="${data.watchUrl}" target="_blank" rel="noopener noreferrer" class="intl-link">${extLinkLabel} &rarr;</a>
            <button type="button" class="btn-link" id="btnCloseStream">Yayını kapat</button>
          </div>
        </div>
        <div class="stream-embed-wrap">
          <iframe
            src="${data.embedUrl}"
            title="${data.title}"
            frameborder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowfullscreen>
          </iframe>
        </div>
      `;
      document.getElementById('btnCloseStream')?.addEventListener('click', () => {
        renderLiveStreamBox(matchId, false, false);
      });
    } else {
      box.innerHTML = `
        <div class="stream-bar">
          <div class="stream-info">
            <span class="live-dot"></span>
            <span class="stream-channel">${data.channel}${badgeText}</span>
          </div>
          <div class="stream-actions">
            ${data.isYouTube === false ? `<a href="${data.watchUrl}" target="_blank" rel="noopener noreferrer" class="intl-link">Yeni sekmede aç &rarr;</a>` : ''}
            <button type="button" class="btn btn-primary stream-play-btn" id="btnPlayStream">Maçı izle</button>
          </div>
        </div>
      `;
      document.getElementById('btnPlayStream')?.addEventListener('click', () => {
        renderLiveStreamBox(matchId, true, true);
      });
    }
  }

  async function fetchLiveStream(matchId, autoExpand = false) {
    const m = MATCHES.find(x => x.id === matchId) || onDemandMatches.get(matchId);
    const live = getEffectiveLive(matchId);
    if (!m || live.status === 'finished') return;
    if (liveStreamCache[matchId] !== undefined) {
      renderLiveStreamBox(matchId, autoExpand, autoExpand);
      return;
    }
    if (autoExpand && live.status === 'inprogress') renderLiveStreamBox(matchId, true, true);
    try {
      const leagueName = LEAGUE_TR[m.leagueKey] || m.league || '';
      const customOnlyParam = live.status !== 'inprogress' ? '&customOnly=1' : '';
      const url = `/api/live-stream?home=${encodeURIComponent(m.home)}&away=${encodeURIComponent(m.away)}&league=${encodeURIComponent(leagueName)}${customOnlyParam}`;
      const res = await fetch(url);
      const json = await res.json();
      // Maç başlamadan özel link bulunmadıysa önbelleğe alma ki maç başlayınca tekrar baksın
      if (live.status === 'inprogress' || json.ok) {
        liveStreamCache[matchId] = json;
      }
      if (state.viewingStatsMatchId === matchId) {
        renderLiveStreamBox(matchId, autoExpand, autoExpand);
      }
    } catch {
      if (live.status === 'inprogress') liveStreamCache[matchId] = { ok: false };
      if (state.viewingStatsMatchId === matchId && autoExpand) {
        renderLiveStreamBox(matchId, false, true);
      }
    }
  }

  function openStatsModal(matchId, autoPlayStream = false) {
    state.viewingStatsMatchId = matchId;
    // Önceki maçtan kalan tüm dinamik kutuları anında temizle
    ['statsStreamBox', 'statsEventsBox', 'statsLineupsBox', 'statsOddsHistoryBox', 'statsIntlOddsBox'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
    });
    document.getElementById('statsModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    if (state.statsCache[matchId]) {
      renderStatsModalBody(matchId, false, null);
    } else {
      renderStatsModalBody(matchId, true, null);
    }
    renderIntlOddsBox(matchId);
    renderLiveStreamBox(matchId, autoPlayStream, autoPlayStream);
    updateModalStarBtn(matchId);
    fetchMatchStats(matchId, false);
    fetchIntlOdds(matchId);
    fetchLiveStream(matchId, autoPlayStream);
  }

  function closeStatsModal() {
    document.getElementById('statsModal').classList.add('hidden');
    document.body.style.overflow = '';
    // Açık YouTube iframe varsa sesi kesmek için kutuyu temizle
    const sb = document.getElementById('statsStreamBox');
    if (sb) { sb.classList.add('hidden'); sb.innerHTML = ''; }
    state.viewingStatsMatchId = null;
  }

  // ==================== KURAL EŞLEŞTİRME & KUPON ====================
  function inferRule(group, key) {
    if (group === 'ms') return `MS_${key}`;
    if (group === 'cs') return `CS_${key.replace('-', '')}`;
    if (group === 'ou') {
      if (key === '1.5Ü') return 'OU_15_U';
      if (key === '2.5Ü') return 'OU_25_U';
      if (key === '2.5A') return 'OU_25_A';
      if (key === '3.5Ü') return 'OU_35_U';
    }
    if (group === 'kg') return key === 'Var' ? 'KG_VAR' : 'KG_YOK';
    if (group === 'iy') {
      if (key === '0.5Ü') return 'IY_05_U';
      if (key === '1.5Ü') return 'IY_15_U';
      return `IY_${key}`;
    }
    if (group === 'handikap') {
      if (key === 'H(0:1) 1') return 'H_01_1';
      if (key === 'H(0:2) 1') return 'H_02_1';
      if (key === 'H(1:0) 2') return 'H_10_2';
      if (key === 'H(2:0) 2') return 'H_20_2';
      if (key === 'H(0:1) 2') return 'H_01_2';
    }
    if (group === 'combo') {
      const map = {
        '1&1.5Ü': 'MS1_15U', '2&1.5Ü': 'MS2_15U',
        '1&2.5Ü': 'MS1_25U', '2&2.5Ü': 'MS2_25U',
        '1&KGYok': 'MS1_KGYOK', '2&KGYok': 'MS2_KGYOK',
        '1&KGVar': 'MS1_KGVAR', '2&KGVar': 'MS2_KGVAR'
      };
      return map[key] || 'CUSTOM';
    }
    if (group === 'teamGoals') {
      const map = {
        'Ev 0.5Ü': 'EV_05_U', 'Ev 1.5Ü': 'EV_15_U',
        'Dep 0.5Ü': 'DEP_05_U', 'Dep 0.5A': 'DEP_05_A', 'Dep 1.5Ü': 'DEP_15_U'
      };
      return map[key] || 'CUSTOM';
    }
    if (group === 'iyms') {
      if (key === '1/1') return 'IYMS_11';
      if (key === '2/2') return 'IYMS_22';
    }
    if (group === 'korner') {
      if (key === '8.5Ü') return 'KORNER_85_U';
      if (key === '8.5A') return 'KORNER_85_A';
      if (key === '9.5Ü') return 'KORNER_95_U';
    }
    if (group === 'kart') {
      if (key === '4.5Ü') return 'KART_45_U';
      if (key === 'EnÇok:1') return 'EN_COK_KART_1';
      if (key === 'EnÇok:2') return 'EN_COK_KART_2';
    }
    return 'CUSTOM';
  }

  function addToCustomCoupon(matchId, label, odd, rule) {
    // Maç canlı oynanıyorsa ve bu tercihin anlık canlı oranı açıksa kupona canlı oranla ekle
    const live = getEffectiveLive(matchId);
    const liveOdd = (live && live.status === 'inprogress' && live.liveOdds && live.liveOdds[rule] && Number(live.liveOdds[rule]) > 1.01)
      ? Number(live.liveOdds[rule])
      : null;
    const finalOdd = liveOdd || Number(odd) || 0;
    if (finalOdd <= 1.01) return;
    // Tüm bültenden aranan bir maçsa kuponda takımların görünmesi için MATCHES'e kaydet
    if (!MATCHES.some(x => x.id === matchId)) {
      const od = onDemandMatches.get(matchId);
      if (od) {
        MATCHES.push({
          ...od,
          aliasesHome: [od.home.toLowerCase()],
          aliasesAway: [od.away.toLowerCase()]
        });
      }
    }
    state.customLegs = state.customLegs.filter(l => l.matchId !== matchId);
    state.customLegs.push({ matchId, label, odd: finalOdd, rule });
    saveCustomLegs();
    state.activeCoupon = 'custom';
    renderCoupon();
    const m = MATCHES.find(x => x.id === matchId) || onDemandMatches.get(matchId);
    if (m) showToast('Kuponuma eklendi', `${m.home} - ${m.away} · ${label} (${finalOdd.toFixed(2)}${liveOdd ? ' · Canlı' : ''})`);
  }

  // ==================== TAHMİN BUILDER (SADECE MAÇ SEÇ -> AĞIR ANALİZLİ KOMBİNE) ====================
  const tbState = {
    allMatches: [],
    loaded: false,
    loadedAt: 0,
    selectedCodes: new Set(),
    riskMode: 'balanced',
    betStyle: 'legal',
    liveOnly: false,
    search: '',
    lastResult: null
  };

  function closeTahminBuilder() {
    document.getElementById('tahminBuilderModal')?.classList.add('hidden');
    if (!state.viewingStatsMatchId) document.body.style.overflow = '';
  }

  function renderBuilderSelectionUI() {
    const chipsEl = document.getElementById('tbSelectedChips');
    const listEl = document.getElementById('tbMatchList');
    const countEl = document.getElementById('tbSelCountText');
    const runBtn = document.getElementById('btnRunBuilder');
    if (!listEl) return;

    const selectedObjs = tbState.allMatches.filter(m => tbState.selectedCodes.has(m.iddaaCode));
    if (countEl) countEl.textContent = `${selectedObjs.length} maç seçildi (maks. 12)`;
    if (runBtn) runBtn.disabled = selectedObjs.length === 0;

    if (chipsEl) {
      if (selectedObjs.length > 0) {
        chipsEl.classList.remove('hidden');
        chipsEl.innerHTML = `
          <div class="tb-chips-head">
            <span>Seçilen maçlar (${selectedObjs.length})</span>
            <button type="button" class="btn-link" id="btnTbClearSel" style="padding:3px 8px;font-size:11.5px;">Temizle</button>
          </div>
          <div class="tb-chips-list">
            ${selectedObjs.map(m => `
              <button type="button" class="tb-chip" data-tb-toggle="${m.iddaaCode}">
                ${m.home} - ${m.away} <span>&times;</span>
              </button>
            `).join('')}
          </div>
        `;
        document.getElementById('btnTbClearSel')?.addEventListener('click', () => {
          tbState.selectedCodes.clear();
          renderBuilderSelectionUI();
        });
      } else {
        chipsEl.classList.add('hidden');
        chipsEl.innerHTML = '';
      }
    }

    const liveBtn = document.getElementById('tbLiveBtn');
    const liveTotal = tbState.allMatches.filter(m => m.isLive).length;
    if (liveBtn) liveBtn.textContent = `Canlı (${liveTotal})`;

    const q = normalize(tbState.search);
    const filtered = tbState.allMatches.filter(m => {
      if (tbState.liveOnly && !m.isLive) return false;
      if (!q) return true;
      return normalize(`${m.home} ${m.away} ${m.league} ${m.country}`).includes(q);
    }).slice(0, 80);

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="empty-state">Aramana uygun maç bulunamadı.</div>`;
      return;
    }

    listEl.innerHTML = filtered.map(m => {
      const isSel = tbState.selectedCodes.has(m.iddaaCode);
      const timeBadge = m.isLive
        ? `<span class="minute-text is-live"><span class="live-dot"></span>Canlı ${m.liveScore ? `${m.liveScore.home}-${m.liveScore.away}` : ''}</span>`
        : `<span class="minute-text">${m.time}</span>`;
      return `
        <div class="tb-match-row ${isSel ? 'is-selected' : ''}" data-tb-toggle="${m.iddaaCode}">
          <div class="tb-row-left">
            <span class="tb-check">${isSel ? '✓' : '+'}</span>
            <div class="tb-row-info">
              <div class="tb-row-teams">${m.home} - ${m.away}</div>
              <div class="tb-row-meta">${m.country ? `${m.country} · ` : ''}${m.league}</div>
            </div>
          </div>
          <div class="tb-row-right">${timeBadge}</div>
        </div>
      `;
    }).join('');
  }

  async function openTahminBuilder() {
    const modal = document.getElementById('tahminBuilderModal');
    const pickerView = document.getElementById('tbPickerView');
    const resultView = document.getElementById('tbResultView');
    if (!modal) return;

    closeCouponDrawer();
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    pickerView?.classList.remove('hidden');
    resultView?.classList.add('hidden');

    if (!tbState.loaded || Date.now() - tbState.loadedAt > 20000) {
      const listEl = document.getElementById('tbMatchList');
      if (!tbState.loaded && listEl) listEl.innerHTML = `<div class="empty-state">Günün tüm bülteni ve canlı maçlar yükleniyor...</div>`;
      try {
        const res = await fetch(`/api/tahmin-builder?date=${TODAY_STR}`);
        const json = await res.json();
        if (json.ok && Array.isArray(json.matches)) {
          tbState.allMatches = json.matches;
          tbState.loaded = true;
          tbState.loadedAt = Date.now();
        }
      } catch {}
    }
    renderBuilderSelectionUI();
  }

  async function runTahminBuilder() {
    const selectedObjs = tbState.allMatches.filter(m => tbState.selectedCodes.has(m.iddaaCode)).slice(0, 12);
    if (selectedObjs.length === 0) return;

    const pickerView = document.getElementById('tbPickerView');
    const resultView = document.getElementById('tbResultView');
    pickerView?.classList.add('hidden');
    resultView?.classList.remove('hidden');
    resultView.innerHTML = `<div class="empty-state">Seçtiğin ${selectedObjs.length} maç için lig durumu, puan ihtiyacı, son 5 maç formu, oyuncu istatistikleri ve tüm oran piyasaları analiz ediliyor...</div>`;

    try {
      const res = await fetch('/api/tahmin-builder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matches: selectedObjs, riskMode: tbState.riskMode, betStyle: tbState.betStyle })
      });
      const json = await res.json();
      if (!json.ok || !Array.isArray(json.items)) {
        resultView.innerHTML = `<div class="empty-state">${json.error || 'Kombine üretilemedi.'}</div><button type="button" class="btn-link" id="btnTbBackErr" style="width:100%;margin-top:8px;">Maç seçimine dön</button>`;
        document.getElementById('btnTbBackErr')?.addEventListener('click', () => {
          resultView.classList.add('hidden');
          pickerView?.classList.remove('hidden');
        });
        return;
      }

      tbState.lastResult = json;
      const toneClass = json.comboScore >= 70 ? 'is-safe' : json.comboScore >= 52 ? 'is-mid' : 'is-high';

      const isMulti = json.betStyle === 'multi';
      const oddPrefix = isMulti ? '~' : '';

      resultView.innerHTML = `
        <div class="ca-summary">
          <div class="ca-summary-top">
            <div>
              <div class="ca-verdict ${toneClass}">${json.items.length} Maçlık ${json.modeLabel} · ${isMulti ? 'Aynı Maç Kombine' : 'Yasal Bülten'}</div>
              <div class="ca-sub-metrics">${isMulti ? 'Tahmini toplam oran' : 'Toplam oran'} <strong class="mono">${oddPrefix}${json.totalOdd.toFixed(2)}</strong> · 100 TL kazanç <strong class="mono">${oddPrefix}${json.payout100.toFixed(2)} TL</strong></div>
            </div>
            <div class="ca-score-pill ${toneClass} mono">${json.comboScore}/100</div>
          </div>
          <p class="ca-summary-text">${json.summary}</p>
          <div class="tb-res-actions">
            <button type="button" class="btn btn-primary" id="btnTbApplyAll">Tümünü Kuponuma Aktar</button>
            <button type="button" class="btn-link" id="btnTbBack">Maçları değiştir</button>
          </div>
        </div>
        <div class="ca-legs-list">
          ${json.items.map(it => {
            const legsChips = (it.isMultiCombo && Array.isArray(it.pick.legs))
              ? `<div class="tb-multi-chips">${it.pick.legs.map(lg => `<span class="tb-mchip">${lg}</span>`).join('<span class="tb-mplus">+</span>')}</div>`
              : '';
            const extraComboHint = (!it.isMultiCombo && it.sameMatchCombo)
              ? `<div class="tb-alt-line">Aynı maç kombine fikri: <strong>${it.sameMatchCombo.label}</strong> (<span class="mono">~${Number(it.sameMatchCombo.estimatedOdd).toFixed(2)}</span>)</div>`
              : '';
            return `
              <div class="ca-leg-card">
                <div class="ca-leg-head">
                  <span class="ca-leg-match">${it.home} - ${it.away}</span>
                  <span class="ca-risk-badge is-safe">Güven ${it.pick.confidence}/100</span>
                </div>
                <div class="tb-leg-league">${it.league} · ${it.time}</div>
                <div class="tb-pick-banner">
                  <div>
                    <span class="tb-pick-kicker">${it.isMultiCombo ? 'Aynı maç kombine (2–3 tercih)' : 'Önerilen yasal tahmin'}</span>
                    <strong class="tb-pick-main">${it.pick.label}</strong>
                    ${legsChips}
                  </div>
                  <span class="tb-pick-odd mono">${Number(it.pick.odd) > 1.01 ? `${it.pick.isEstimated ? '~' : ''}${Number(it.pick.odd).toFixed(2)}` : 'Askıda'}</span>
                </div>
                ${it.alternative ? `<div class="tb-alt-line">${it.isMultiCombo ? 'Yasal tek tercih:' : 'Alternatif:'} <strong>${it.alternative.label}</strong> (<span class="mono">${Number(it.alternative.odd).toFixed(2)}</span>) · Beklenen gol: <span class="mono">${it.expectedGoals}</span></div>` : ''}
                ${extraComboHint}
                <div class="tb-deep-grid">
                  <div class="tb-deep-row"><strong>Neden bu tahmin:</strong> ${it.analysis.why}</div>
                  <div class="tb-deep-row"><strong>Lig & Puan İhtiyacı:</strong> ${it.analysis.leagueInfo}</div>
                  <div class="tb-deep-row"><strong>Son Maç Formu:</strong> ${it.analysis.formInfo}</div>
                  <div class="tb-deep-row"><strong>Oyuncu & Kadro:</strong> ${it.analysis.playerInfo}</div>
                  ${it.analysis.liveInfo ? `<div class="tb-deep-row is-live-row"><strong>Canlı Akış:</strong> ${it.analysis.liveInfo}</div>` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

      document.getElementById('btnTbBack')?.addEventListener('click', () => {
        resultView.classList.add('hidden');
        pickerView?.classList.remove('hidden');
      });

      document.getElementById('btnTbApplyAll')?.addEventListener('click', () => {
        for (const it of json.items) {
          if (!MATCHES.some(x => x.id === it.matchId)) {
            MATCHES.push({
              id: it.matchId,
              home: it.home,
              away: it.away,
              league: it.league,
              leagueKey: 'dunya',
              time: it.time,
              aliasesHome: [it.home.toLowerCase()],
              aliasesAway: [it.away.toLowerCase()],
              standings: it.analysis.leagueInfo,
              injuries: it.analysis.playerInfo,
              comment: it.analysis.why,
              odds: {},
              picks: [{ label: it.pick.label, odd: it.pick.odd, rule: it.pick.rule, primary: true }]
            });
          }
          state.customLegs = state.customLegs.filter(l => l.matchId !== it.matchId);
          state.customLegs.push({
            matchId: it.matchId,
            label: it.pick.label,
            odd: Number(it.pick.odd),
            rule: it.pick.rule
          });
        }
        saveCustomLegs();
        state.activeCoupon = 'custom';
        renderCoupon();
        syncLiveScores();
        closeTahminBuilder();
        showToast('Kombine Kuponuma aktarıldı', `${json.items.length} maç · Toplam oran ${json.totalOdd.toFixed(2)}`);
      });
    } catch {
      resultView.innerHTML = `<div class="empty-state">Tahmin Builder geçici olarak yanıt vermedi.</div>`;
    }
  }

  // ==================== EKRAN ÇİZİMİ ====================
  function statusClass(evalState) {
    switch (evalState) {
      case 'WON': return 'status-won';
      case 'WINNING': return 'status-winning';
      case 'LOST': return 'status-lost';
      case 'LOSING': return 'status-losing';
      default: return 'status-pending';
    }
  }

  function renderKPIs() {
    let won = 0, winning = 0, lost = 0, evaluated = 0;
    for (const m of MATCHES) {
      const primary = m.picks.find(p => p.primary) || m.picks[0];
      const live = getEffectiveLive(m.id);
      const res = Evaluator.evaluate(primary.rule, live);
      if (res.state === 'WON') { won++; evaluated++; }
      else if (res.state === 'WINNING') { winning++; evaluated++; }
      else if (res.state === 'LOST' || res.state === 'LOSING') { lost++; evaluated++; }
    }

    document.getElementById('kpiTotal').textContent = MATCHES.length;
    document.getElementById('kpiWon').textContent = won;
    document.getElementById('kpiWinning').textContent = winning;
    document.getElementById('kpiLost').textContent = lost;
    document.getElementById('kpiRate').textContent = evaluated > 0
      ? `%${Math.round(((won + winning) / evaluated) * 100)}`
      : '—';
    document.getElementById('kpiMatched').textContent = `${state.matchedCount} / ${MATCHES.length}`;
    const tabLive = document.getElementById('tabLive');
    const tabAuto = document.getElementById('tabAuto');
    const tabAll = document.getElementById('tabAll');
    if (tabAll) tabAll.textContent = `Tümü (${MATCHES.length})`;
    if (tabLive) {
      const liveOnlyCount = MATCHES.filter(m => m.isLiveOnly).length;
      tabLive.textContent = `Canlı (${liveOnlyCount})`;
    }
    if (tabAuto) {
      const preCount = MATCHES.filter(m => !m.isLiveOnly).length;
      tabAuto.textContent = `Seçili Bülten (${preCount})`;
    }
    const tabFav = document.getElementById('tabFav');
    if (tabFav) {
      const visibleFavCount = MATCHES.filter(m => favoriteIds.has(m.id)).length;
      tabFav.textContent = `★ Favorilerim (${visibleFavCount})`;
    }
  }

  function renderMarketsDrawer(m) {
    const groups = [
      ['ms', 'Maç Sonucu'],
      ['cs', 'Çifte Şans'],
      ['ou', 'Gol Alt / Üst'],
      ['kg', 'Karşılıklı Gol'],
      ['iy', 'İlk Yarı'],
      ['handikap', 'Handikap'],
      ['combo', 'MS + Üst / KG'],
      ['teamGoals', 'Takım Golleri'],
      ['iyms', 'İY / MS'],
      ['korner', 'Korner'],
      ['kart', 'Kart']
    ];

    const boxes = groups
      .filter(([key]) => m.odds[key] && Object.keys(m.odds[key]).length > 0)
      .map(([key, title]) => {
        const chips = Object.entries(m.odds[key])
          .filter(([, val]) => val !== null && val !== undefined)
          .map(([k, val]) => {
            const rule = inferRule(key, k);
            const fullLabel = `${title === 'Maç Sonucu' ? 'MS ' : ''}${k}`;
            return `<button class="odd-chip" data-add-match="${m.id}" data-add-label="${fullLabel}" data-add-odd="${val}" data-add-rule="${rule}">
              ${k} <span>${val.toFixed(2)}</span>
            </button>`;
          }).join('');
        return `<div class="market-box">
          <div class="market-title">${title}</div>
          <div class="market-pills">${chips}</div>
        </div>`;
      }).join('');

    return `
      <div class="info-notes">
        <div><strong>Puan Durumu:</strong> ${m.standings}</div>
        <div style="margin-top:4px;"><strong>Sakat / Cezalı ve Notlar:</strong> ${m.injuries}</div>
      </div>
      <div class="markets-grid">${boxes}</div>
    `;
  }

  function renderMatches() {
    const container = document.getElementById('matchesContainer');
    const q = normalize(state.search);

    const filtered = MATCHES.filter(m => {
      const live = getEffectiveLive(m.id);
      if (state.leagueFilter === 'favorites') {
        if (!favoriteIds.has(m.id)) return false;
      } else if (state.leagueFilter === 'canli_only') {
        if (!m.isLiveOnly) return false;
      } else if (state.leagueFilter === 'auto') {
        if (m.isLiveOnly) return false;
      } else if (state.leagueFilter !== 'all') {
        if (m.isLiveOnly || m.leagueKey !== state.leagueFilter) return false;
      }
      const leagueName = LEAGUE_TR[m.leagueKey] || m.league;
      if (q) {
        const hay = normalize(`${m.home} ${m.away} ${leagueName}`);
        if (!hay.includes(q)) return false;
      }
      const primary = m.picks.find(p => p.primary) || m.picks[0];
      const evalRes = Evaluator.evaluate(primary.rule, live);

      if (state.statusFilter === 'live' && live.status !== 'inprogress') return false;
      if (state.statusFilter === 'won' && evalRes.state !== 'WON' && evalRes.state !== 'WINNING') return false;
      if (state.statusFilter === 'lost' && evalRes.state !== 'LOST' && evalRes.state !== 'LOSING') return false;
      if (state.statusFilter === 'trap' && !m.trap) return false;
      return true;
    });

    let favBannerHtml = '';
    if (state.leagueFilter === 'favorites') {
      const perm = ('Notification' in window) ? Notification.permission : 'unsupported';
      if (perm === 'granted') {
        favBannerHtml = `
          <div class="fav-status-bar">
            <span class="fav-status-text"><span class="live-dot"></span>Bildirimler bu cihazda aktif</span>
          </div>
        `;
      } else if (perm === 'denied') {
        favBannerHtml = `
          <div class="fav-status-bar">
            <span class="fav-status-text">Tarayıcı bildirim izni engelli (site ayarlarından açılabilir) · Ekran içi uyarılar aktif</span>
          </div>
        `;
      } else if (perm === 'default') {
        favBannerHtml = `
          <div class="fav-status-bar">
            <span class="fav-status-text">Telefon bildirimleri henüz kapalı</span>
            <button type="button" class="btn btn-primary stream-play-btn" data-enable-notif="1">Bildirimleri aç</button>
          </div>
        `;
      }
    }

    if (filtered.length === 0) {
      const emptyMsg = state.leagueFilter === 'favorites'
        ? 'Henüz favori maçın yok. Maç kartlarındaki ☆ yıldız simgesine dokunarak favorilere ekleyebilirsin.'
        : 'Seçilen filtrelere uygun maç bulunamadı.';
      container.innerHTML = `${favBannerHtml}<div class="empty-state">${emptyMsg}</div>`;
      return;
    }

    // Canlı maçlar en üstte, sonra başlama saatine göre (13:30 -> 23:30), bitenler en altta
    const statusOrder = (st) => (st === 'inprogress' ? 0 : st === 'notstarted' ? 1 : 2);
    const timeToMin = (t) => {
      if (!t || t === 'CANLI') return 0;
      const p = String(t).split(':');
      if (p.length !== 2) return 9999;
      return (Number(p[0]) || 0) * 60 + (Number(p[1]) || 0);
    };

    filtered.sort((a, b) => {
      const la = getEffectiveLive(a.id);
      const lb = getEffectiveLive(b.id);
      const oa = statusOrder(la.status);
      const ob = statusOrder(lb.status);
      if (oa !== ob) return oa - ob;
      return timeToMin(a.time) - timeToMin(b.time);
    });

    container.innerHTML = favBannerHtml + filtered.map(m => {
      const live = getEffectiveLive(m.id);
      const primary = m.picks.find(p => p.primary) || m.picks[0];
      const primaryEval = Evaluator.evaluate(primary.rule, live);
      const leagueName = LEAGUE_TR[m.leagueKey] || m.league;
      const featuredText = m.featured === 'CANLI TEST' ? 'CANLI MAÇ' : m.featured;

      let cardAccent = '';
      if (primaryEval.state === 'WON') cardAccent = 'card-won';
      else if (primaryEval.state === 'WINNING') cardAccent = 'card-winning';
      else if (primaryEval.state === 'LOST' || primaryEval.state === 'LOSING') cardAccent = 'card-lost';
      if (m.trap) cardAccent += ' card-trap';

      let minuteHtml = `<span class="minute-text">${m.time}</span>`;
      if (live.status === 'inprogress') {
        const minLabel = formatLiveMinuteLabel(live);
        minuteHtml = `<span class="minute-text is-live"><span class="live-dot"></span>${minLabel}</span>`;
      } else if (live.status === 'finished') {
        minuteHtml = `<span class="minute-text is-ft">${formatLiveMinuteLabel(live)}</span>`;
      }

      const hScore = live.status === 'notstarted' ? '—' : (live.homeScore ?? 0);
      const aScore = live.status === 'notstarted' ? '—' : (live.awayScore ?? 0);

      const substats = [];
      if (live.htHome !== null && live.htHome !== undefined && live.status !== 'notstarted') {
        substats.push(`İY ${live.htHome}-${live.htAway}`);
      }
      if (live.cornersHome !== null && live.cornersHome !== undefined) {
        substats.push(`Korner ${live.cornersHome}-${live.cornersAway}`);
      }
      if (live.cardsHome !== null && live.cardsHome !== undefined) {
        substats.push(`Kart ${live.cardsHome}-${live.cardsAway}`);
      }

      const picksHtml = m.picks.map(p => {
        const ev = Evaluator.evaluate(p.rule, live);
        const curLiveOdd = (live.status === 'inprogress' && live.liveOdds && live.liveOdds[p.rule])
          ? live.liveOdds[p.rule]
          : null;
        const liveOddHtml = curLiveOdd
          ? `<span class="live-odd-mini" title="Anlık canlı oran">Canlı ${curLiveOdd.toFixed(2)}</span>`
          : '';
        const statusLabel = ev.label === 'TUTTU' ? 'Tuttu' : ev.label === 'YATTI' ? 'Yattı' : ev.label;
        return `
          <div class="pick-row ${p.primary ? 'is-primary' : ''}" data-add-match="${m.id}" data-add-label="${p.label}" data-add-odd="${p.odd}" data-add-rule="${p.rule}" title="Kupona ekle">
            <div class="pick-left">
              ${p.primary ? '<span class="pick-tag">Ana</span>' : p.isLivePick ? '<span class="pick-tag" style="color:var(--accent)">Canlı</span>' : ''}
              <span class="pick-label">${p.label}</span>
            </div>
            <div class="pick-right">
              <span class="odd-val">${p.odd.toFixed(2)}</span>
              ${liveOddHtml}
              <span class="status-text ${statusClass(ev.state)}">${statusLabel}</span>
            </div>
          </div>
        `;
      }).join('');

      const isOpen = state.expandedIds.has(m.id);
      const comment = COMMENTS[m.id] || m.injuries;
      const noteText = m.trap ? 'Dikkat' : '';

      const liveCardCls = live.status === 'inprogress' ? ' is-live-card' : '';

      return `
        <article class="match-card${liveCardCls}">
          <div class="match-head">
            <div class="match-meta">
              <span class="league-tag">${leagueName}</span>
              ${noteText ? `<span class="meta-note">· ${noteText}</span>` : ''}
            </div>
            <div class="match-live-info">
              ${minuteHtml}
              <button type="button" class="star-btn ${favoriteIds.has(m.id) ? 'is-fav' : ''}" data-toggle-fav="${m.id}" aria-label="${favoriteIds.has(m.id) ? 'Favorilerden çıkar' : 'Favorilere ekle'}" title="${favoriteIds.has(m.id) ? 'Favorilerden çıkar' : 'Favorilere ekle'}">${favoriteIds.has(m.id) ? '★' : '☆'}</button>
            </div>
          </div>

          <div class="match-body">
            <div class="scoreboard" data-open-stats="${m.id}" title="Canlı istatistikleri aç">
              <div class="team-row">
                <span class="team-name">${m.home}</span>
                <span class="team-score">${hScore}</span>
              </div>
              <div class="team-row">
                <span class="team-name">${m.away}</span>
                <span class="team-score">${aScore}</span>
              </div>
              ${substats.length ? `<div class="live-substats">${substats.map(s => `<span>${s}</span>`).join('')}</div>` : ''}
            </div>
            <div class="picks-grid">${picksHtml}</div>
          </div>

          <div class="match-comment">
            <span class="match-comment-label">Yorum:</span>${comment}
          </div>

          <div class="match-foot">
            <span class="foot-standings">${m.standings}</span>
            <div class="foot-actions">
              ${live.status === 'inprogress' ? `<button class="btn-link btn-watch" data-watch-match="${m.id}">Maçı izle</button>` : ''}
              <button class="btn-link" data-open-stats="${m.id}">İstatistikler</button>
              <button class="btn-link" data-toggle-details="${m.id}">${isOpen ? 'Oranları gizle' : 'Tüm oranlar'}</button>
            </div>
          </div>

          <div class="details-drawer ${isOpen ? 'open' : ''}">
            ${renderMarketsDrawer(m)}
          </div>
        </article>
      `;
    }).join('');
  }

  function renderCoupon() {
    document.getElementById('customCount').textContent = state.customLegs.length;
    document.querySelectorAll('.coupon-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.coupon === state.activeCoupon);
    });

    const clearBtn = document.getElementById('btnClearCustom');
    clearBtn.classList.toggle('hidden', state.activeCoupon !== 'custom' || state.customLegs.length === 0);

    let legs = [];
    if (state.activeCoupon === 'custom') {
      legs = state.customLegs;
    } else {
      const preset = PRESET_COUPONS.find(c => c.id === state.activeCoupon);
      legs = preset ? preset.legs : [];
    }

    const legsEl = document.getElementById('couponLegs');
    const badgeEl = document.getElementById('couponStatusBadge');

    if (legs.length === 0) {
      legsEl.innerHTML = `<div class="empty-state">Kendi kuponunu oluşturmak için herhangi bir maçtaki tahmine veya orana tıkla.</div>`;
      badgeEl.className = 'status-text status-pending';
      badgeEl.textContent = 'Boş';
      document.getElementById('couponTotalOdd').textContent = '1.00';
      document.getElementById('couponPayout').textContent = '0.00 TL';
      return;
    }

    let totalOdd = 1;
    let anyLost = false, anyLosing = false, allWon = true, anyStarted = false;

    legsEl.innerHTML = legs.map(leg => {
      const m = MATCHES.find(x => x.id === leg.matchId);
      const live = getEffectiveLive(leg.matchId);
      const ev = Evaluator.evaluate(leg.rule, live);
      totalOdd *= Number(leg.odd);

      if (ev.state === 'LOST') { anyLost = true; allWon = false; anyStarted = true; }
      else if (ev.state === 'LOSING') { anyLosing = true; allWon = false; anyStarted = true; }
      else if (ev.state === 'WINNING') { allWon = false; anyStarted = true; }
      else if (ev.state === 'PENDING') { allWon = false; }
      else if (ev.state === 'WON') { anyStarted = true; }

      const scoreText = live.status === 'notstarted'
        ? m.time
        : `${live.homeScore ?? 0}-${live.awayScore ?? 0} (${live.status === 'finished' ? 'MS' : (live.minute ? live.minute + "'" : 'Canlı')})`;
      const statusLabel = ev.label === 'TUTTU' ? 'Tuttu' : ev.label === 'YATTI' ? 'Yattı' : ev.label;

      return `
        <div class="coupon-leg">
          <div class="leg-top">
            <span>${m ? `${m.home} - ${m.away}` : 'Maç'}</span>
            <div style="display:flex;align-items:center;gap:4px;">
              <span class="leg-score">${scoreText}</span>
              ${state.activeCoupon === 'custom' ? `<button class="leg-remove" data-remove-leg="${leg.matchId}">&times;</button>` : ''}
            </div>
          </div>
          <div class="leg-bottom">
            <span><strong>${leg.label}</strong> · <span class="mono">${Number(leg.odd).toFixed(2)}</span></span>
            <span class="status-text ${statusClass(ev.state)}">${statusLabel}</span>
          </div>
        </div>
      `;
    }).join('');

    if (anyLost) {
      badgeEl.className = 'status-text status-lost';
      badgeEl.textContent = 'Yattı';
    } else if (allWon) {
      badgeEl.className = 'status-text status-won';
      badgeEl.textContent = 'Tuttu';
    } else if (anyLosing) {
      badgeEl.className = 'status-text status-losing';
      badgeEl.textContent = 'Geride';
    } else if (anyStarted) {
      badgeEl.className = 'status-text status-winning';
      badgeEl.textContent = 'Tutuyor';
    } else {
      badgeEl.className = 'status-text status-pending';
      badgeEl.textContent = 'Bekliyor';
    }

    const stake = Number(state.stake) || 0;
    document.getElementById('couponTotalOdd').textContent = totalOdd.toFixed(2);
    document.getElementById('couponPayout').textContent = `${(totalOdd * stake).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} TL`;

    // Mobil alt sabit kupon çubuğunu güncelle
    const mcbTitle = document.getElementById('mcbTitle');
    const mcbOdd = document.getElementById('mcbOdd');
    const mcbStatus = document.getElementById('mcbStatus');
    if (mcbTitle && mcbOdd && mcbStatus) {
      const presetObj = PRESET_COUPONS.find(c => c.id === state.activeCoupon);
      mcbTitle.textContent = state.activeCoupon === 'custom'
        ? `Kuponum (${legs.length} Maç)`
        : (presetObj ? presetObj.name : 'Canlı Kupon');
      mcbOdd.textContent = totalOdd.toFixed(2);
      mcbStatus.textContent = badgeEl.textContent;
    }
  }

  function renderAll() {
    renderKPIs();
    renderMatches();
    renderCoupon();
  }

  // ==================== OLAY DİNLEYİCİLER ====================
  document.getElementById('leagueTabs').addEventListener('click', e => {
    const tab = e.target.closest('.tab');
    if (!tab) return;
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    state.leagueFilter = tab.dataset.league;
    renderMatches();
  });

  document.getElementById('searchInput').addEventListener('input', e => {
    state.search = e.target.value;
    renderMatches();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => runGlobalBulletinSearch(state.search), 350);
  });

  document.getElementById('globalSearchBox')?.addEventListener('click', e => {
    const item = e.target.closest('[data-open-ondemand]');
    if (!item) return;
    openStatsModal(Number(item.dataset.openOndemand));
  });

  document.getElementById('statusFilter').addEventListener('change', e => {
    state.statusFilter = e.target.value;
    renderMatches();
  });

  document.getElementById('couponSelector').addEventListener('click', e => {
    const btn = e.target.closest('.coupon-tab');
    if (!btn) return;
    state.activeCoupon = btn.dataset.coupon;
    renderCoupon();
  });

  document.getElementById('stakeInput').addEventListener('input', e => {
    state.stake = Number(e.target.value) || 0;
    renderCoupon();
  });

  document.getElementById('btnClearCustom').addEventListener('click', () => {
    state.customLegs = [];
    saveCustomLegs();
    renderCoupon();
  });

  document.getElementById('btnOpenBuilder')?.addEventListener('click', openTahminBuilder);
  document.getElementById('tbClose')?.addEventListener('click', closeTahminBuilder);
  document.getElementById('tbBackdrop')?.addEventListener('click', closeTahminBuilder);
  document.getElementById('btnRunBuilder')?.addEventListener('click', runTahminBuilder);

  document.getElementById('tbSearchInput')?.addEventListener('input', e => {
    tbState.search = e.target.value;
    renderBuilderSelectionUI();
  });

  document.getElementById('tbLiveFilter')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-tb-live]');
    if (!btn) return;
    tbState.liveOnly = btn.dataset.tbLive === 'live';
    document.querySelectorAll('#tbLiveFilter .tb-mode-btn').forEach(b => b.classList.toggle('active', b === btn));
    renderBuilderSelectionUI();
  });

  document.getElementById('tbBetStyles')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-tb-style]');
    if (!btn) return;
    tbState.betStyle = btn.dataset.tbStyle;
    document.querySelectorAll('#tbBetStyles .tb-mode-btn').forEach(b => b.classList.toggle('active', b === btn));
  });

  document.getElementById('tbRiskModes')?.addEventListener('click', e => {
    const btn = e.target.closest('[data-tb-mode]');
    if (!btn) return;
    tbState.riskMode = btn.dataset.tbMode;
    document.querySelectorAll('#tbRiskModes .tb-mode-btn').forEach(b => b.classList.toggle('active', b === btn));
  });

  document.getElementById('tbModalBody')?.addEventListener('click', e => {
    const row = e.target.closest('[data-tb-toggle]');
    if (!row) return;
    const code = Number(row.dataset.tbToggle);
    if (tbState.selectedCodes.has(code)) {
      tbState.selectedCodes.delete(code);
    } else if (tbState.selectedCodes.size < 12) {
      tbState.selectedCodes.add(code);
    }
    renderBuilderSelectionUI();
  });

  // Maç detay penceresindeki tahminlere (tüm bültenden aranan maçlar dahil) tıklayınca Kuponuma ekle
  document.getElementById('statsModalPicks')?.addEventListener('click', e => {
    const addEl = e.target.closest('[data-add-match]');
    if (!addEl) return;
    addToCustomCoupon(
      Number(addEl.dataset.addMatch),
      addEl.dataset.addLabel,
      Number(addEl.dataset.addOdd),
      addEl.dataset.addRule
    );
  });

  document.getElementById('matchesContainer').addEventListener('click', e => {
    const testNotifBtn = e.target.closest('[data-test-notif]');
    if (testNotifBtn) {
      ensureWebPushSubscribed(true).then(async (hasSub) => {
        if (hasSub) {
          const r = await fetch('/api/push-subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'test', deviceId: DEVICE_ID })
          }).then(x => x.json()).catch(() => ({ ok: false }));
          if (r.ok && r.sent) {
            showToast('Sunucu Push gönderildi', 'Telefonuna gerçek arka plan (APNs/FCM) bildirimi yollandı.', true);
            return;
          }
        }
        sendMatchNotification('Bildirim testi başarılı', 'Favori maçlarının gol, devre arası ve maç sonu bildirimleri anlık düşecek.', true);
      });
      return;
    }

    const enableNotifBtn = e.target.closest('[data-enable-notif]');
    if (enableNotifBtn) {
      localStorage.setItem(NOTIF_PROMPTED_KEY, '1');
      if ('Notification' in window) {
        Notification.requestPermission().then(async (perm) => {
          if (perm === 'granted') {
            await ensureWebPushSubscribed(true);
            sendMatchNotification('Bildirimler açıldı', 'Uygulama kapalıyken bile favori maçlarının olayları bu cihaza gelecek.', true);
          }
          renderMatches();
        }).catch(() => {});
      }
      return;
    }

    const favBtn = e.target.closest('[data-toggle-fav]');
    if (favBtn) {
      e.stopPropagation();
      handleStarClick(Number(favBtn.dataset.toggleFav));
      return;
    }

    const watchBtn = e.target.closest('[data-watch-match]');
    if (watchBtn) {
      openStatsModal(Number(watchBtn.dataset.watchMatch), true);
      return;
    }

    const statsBtn = e.target.closest('[data-open-stats]');
    if (statsBtn) {
      openStatsModal(Number(statsBtn.dataset.openStats));
      return;
    }

    const toggleBtn = e.target.closest('[data-toggle-details]');
    if (toggleBtn) {
      const id = Number(toggleBtn.dataset.toggleDetails);
      if (state.expandedIds.has(id)) state.expandedIds.delete(id);
      else state.expandedIds.add(id);
      renderMatches();
      return;
    }

    const addEl = e.target.closest('[data-add-match]');
    if (addEl) {
      addToCustomCoupon(
        Number(addEl.dataset.addMatch),
        addEl.dataset.addLabel,
        Number(addEl.dataset.addOdd),
        addEl.dataset.addRule
      );
    }
  });

  document.getElementById('couponLegs').addEventListener('click', e => {
    const rm = e.target.closest('[data-remove-leg]');
    if (!rm) return;
    const id = Number(rm.dataset.removeLeg);
    state.customLegs = state.customLegs.filter(l => l.matchId !== id);
    saveCustomLegs();
    renderCoupon();
  });

  document.getElementById('statsModalClose').addEventListener('click', closeStatsModal);
  document.getElementById('statsBackdrop').addEventListener('click', closeStatsModal);
  document.getElementById('statsModalStar')?.addEventListener('click', () => {
    if (state.viewingStatsMatchId) handleStarClick(state.viewingStatsMatchId);
  });

  // Bildirim İzni Modalı Butonları
  document.getElementById('btnAllowNotif')?.addEventListener('click', async () => {
    const targetId = pendingFavMatchId;
    localStorage.setItem(NOTIF_PROMPTED_KEY, '1');
    try {
      if ('Notification' in window) {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          await ensureWebPushSubscribed(true);
          sendMatchNotification('Bildirimler açıldı', 'Uygulama kapalıyken bile favori maçlarının tüm olayları bu cihaza gelecek.');
        }
      }
    } catch {}
    closeNotifPrompt();
    if (targetId) commitFavorite(targetId);
  });

  document.getElementById('btnSkipNotif')?.addEventListener('click', () => {
    const targetId = pendingFavMatchId;
    localStorage.setItem(NOTIF_PROMPTED_KEY, '1');
    closeNotifPrompt();
    if (targetId) commitFavorite(targetId);
  });

  document.getElementById('notifPromptClose')?.addEventListener('click', closeNotifPrompt);
  document.getElementById('notifPromptBackdrop')?.addEventListener('click', closeNotifPrompt);

  // Mobil Alt Kupon Çekmecesi aç/kapa
  const couponDrawer = document.getElementById('couponDrawer');
  const couponBackdrop = document.getElementById('couponBackdrop');
  function openCouponDrawer() {
    couponDrawer?.classList.add('open');
    couponBackdrop?.classList.add('open');
    document.body.style.overflow = 'hidden';
  }
  function closeCouponDrawer() {
    couponDrawer?.classList.remove('open');
    couponBackdrop?.classList.remove('open');
    document.body.style.overflow = '';
  }
  document.getElementById('btnOpenCoupon')?.addEventListener('click', openCouponDrawer);
  document.getElementById('btnCloseCoupon')?.addEventListener('click', closeCouponDrawer);
  couponBackdrop?.addEventListener('click', closeCouponDrawer);

  document.getElementById('btnToggleReport')?.addEventListener('click', () => {
    const det = document.getElementById('reportDetails');
    const btn = document.getElementById('btnToggleReport');
    if (!det || !btn) return;
    const isHidden = det.classList.toggle('hidden');
    btn.textContent = isHidden ? 'Detay' : 'Gizle';
  });

  // Başlat — Dün raporu + Sürekli canlı+bülten tarama (2 dk) + Canlı skor & bildirim takibi (5 sn; favori maç varsa arka planda 10 sn)
  renderAll();
  archiveTodayMatches();
  loadYesterdayReport();
  syncAutoPicks();
  syncLiveScores();
  pingTelemetry('visit');
  setInterval(() => { if (!document.hidden) pingTelemetry('heartbeat'); }, 180000);
  let bgTick = 0;
  setInterval(() => {
    if (!document.hidden) {
      syncLiveScores();
    } else if (favoriteIds.size > 0) {
      bgTick++;
      if (bgTick % 2 === 0) syncLiveScores();
    }
  }, 5000);
  setInterval(() => { if (!document.hidden) syncAutoPicks(); }, 120000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) syncLiveScores();
  });
})();
