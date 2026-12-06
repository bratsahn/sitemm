// Paylaşılan Günlük Kalıcı Depo (Upstash Redis / Vercel KV REST API + Bellek Yedeği)
// Yeni güne (İstanbul UTC+3) geçildiğinde anahtar otomatik değişir (picks:YYYY-MM-DD),
// önceki günün kayıtları 7 gün boyunca "Dün raporu" için saklanır.

const memStore = globalThis.__iddaaDailyStore || (globalThis.__iddaaDailyStore = new Map());

function getRedisConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || '';
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || '';
  if (url && token) return { url: url.replace(/\/$/, ''), token };
  return null;
}

function isPersistentConfigured() {
  return Boolean(getRedisConfig());
}

async function getDayStore(dateStr) {
  const key = `iddaa_day_v1:${dateStr}`;
  const cfg = getRedisConfig();
  if (cfg) {
    try {
      const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${cfg.token}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (json && typeof json.result === 'string' && json.result) {
          const parsed = JSON.parse(json.result);
          if (parsed && Array.isArray(parsed.matches)) {
            memStore.set(key, parsed);
            return parsed;
          }
        }
      }
    } catch {}
  }
  return memStore.get(key) || { date: dateStr, matches: [], autoCoupons: [], updatedAt: 0 };
}

async function saveDayStore(dateStr, payload) {
  const key = `iddaa_day_v1:${dateStr}`;
  const data = {
    date: dateStr,
    matches: Array.isArray(payload.matches) ? payload.matches : [],
    autoCoupons: Array.isArray(payload.autoCoupons) ? payload.autoCoupons : [],
    updatedAt: Date.now()
  };
  memStore.set(key, data);

  const cfg = getRedisConfig();
  if (cfg) {
    try {
      // 7 gün TTL (604800 sn) — dün raporu ve geçmiş için
      await fetch(`${cfg.url}/set/${encodeURIComponent(key)}?EX=604800`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

async function getJsonKey(key, fallback = null) {
  const cfg = getRedisConfig();
  if (cfg) {
    try {
      const res = await fetch(`${cfg.url}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${cfg.token}` }
      });
      if (res.ok) {
        const json = await res.json();
        if (json && typeof json.result === 'string' && json.result) {
          const parsed = JSON.parse(json.result);
          memStore.set(key, parsed);
          return parsed;
        }
      }
    } catch {}
  }
  return memStore.has(key) ? memStore.get(key) : fallback;
}

async function setJsonKey(key, data, ttlSec = 604800) {
  memStore.set(key, data);
  const cfg = getRedisConfig();
  if (cfg) {
    try {
      await fetch(`${cfg.url}/set/${encodeURIComponent(key)}?EX=${ttlSec}`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(data)
      });
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

module.exports = {
  isPersistentConfigured,
  getDayStore,
  saveDayStore,
  getJsonKey,
  setJsonKey
};
