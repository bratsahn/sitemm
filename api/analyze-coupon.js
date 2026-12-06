// Kupon Yorumlatma ve Akıllı Değişiklik Öneri Motoru (Gerçek Oran + Olasılık + Puan Durumu + Risk Analizi)
function impliedProb(odd) {
  const o = Number(odd);
  if (!Number.isFinite(o) || o <= 1.01) return 0;
  return Math.round((1 / o) * 100);
}

function findSaferAlternative(leg) {
  const odds = leg.odds || {};
  const rule = String(leg.rule || '');
  const curOdd = Number(leg.odd) || 0;
  const alts = [];

  const pushAlt = (label, odd, altRule, reason) => {
    const o = Number(odd);
    if (!o || o <= 1.05 || altRule === rule) return;
    alts.push({ label, odd: o, rule: altRule, reason });
  };

  // MS 1 çok riskliyse -> ÇŞ 1-0 veya 1.5 Üst / KG Var öner
  if (rule === 'MS_1') {
    if (odds.cs?.['1-0']) pushAlt('ÇŞ 1-0', odds.cs['1-0'], 'CS_10', 'Beraberlik ihtimalini de kapatıp riski ciddi düşürür');
    if (odds.teamGoals?.['Ev 0.5Ü']) pushAlt('Ev 0.5 Üst', odds.teamGoals['Ev 0.5Ü'], 'EV_05_U', 'Ev sahibinin gol bulması galibiyetten daha güvenli');
    if (odds.ou?.['1.5Ü']) pushAlt('1.5 Üst', odds.ou['1.5Ü'], 'OU_15_U', 'Taraf riskine girmeden gol barajına geçmek daha sağlam');
  } else if (rule === 'MS_2') {
    if (odds.cs?.['0-2']) pushAlt('ÇŞ 0-2', odds.cs['0-2'], 'CS_02', 'Deplasman beraberliğinde kuponun yanmasını önler');
    if (odds.teamGoals?.['Dep 0.5Ü']) pushAlt('Dep 0.5 Üst', odds.teamGoals['Dep 0.5Ü'], 'DEP_05_U', 'Deplasman taraf bahsine göre daha güvenli gol seçeneği');
    if (odds.ou?.['1.5Ü']) pushAlt('1.5 Üst', odds.ou['1.5Ü'], 'OU_15_U', 'Deplasman sürprizine karşı daha dengeli');
  } else if (rule === 'MS_0') {
    if (odds.ou?.['2.5A']) pushAlt('2.5 Alt', odds.ou['2.5A'], 'OU_25_A', 'Beraberlik beklenen maçta 2.5 Alt (1-0/0-1 dahil) çok daha güvenli');
    if (odds.cs?.['1-0']) pushAlt('ÇŞ 1-0', odds.cs['1-0'], 'CS_10', 'Düz beraberlik yerine çifte şans riski azaltır');
  } else if (rule === 'OU_25_U' || rule === 'OU_35_U') {
    if (odds.ou?.['1.5Ü'] && rule === 'OU_25_U') pushAlt('1.5 Üst', odds.ou['1.5Ü'], 'OU_15_U', '2 golde kilitlenirse kuponu kurtarır');
    if (odds.ou?.['2.5Ü'] && rule === 'OU_35_U') pushAlt('2.5 Üst', odds.ou['2.5Ü'], 'OU_25_U', '3.5 Üst yerine 2.5 Üst çok daha yüksek tutma oranına sahip');
    if (odds.kg?.['Var'] && odds.kg['Var'] < curOdd) pushAlt('KG Var', odds.kg['Var'], 'KG_VAR', '1-1 skorda bile kazandırır');
  } else if (rule === 'OU_25_A') {
    if (odds.ou?.['3.5A']) pushAlt('3.5 Alt', odds.ou['3.5A'], 'OU_35_A', 'Ekstra 1 gol emniyeti verir');
    if (odds.kg?.['Yok'] && odds.kg['Yok'] < curOdd) pushAlt('KG Yok', odds.kg['Yok'], 'KG_YOK', 'Tek taraflı skorlarda da kazandırır');
  } else if (rule === 'KG_VAR') {
    if (odds.ou?.['1.5Ü']) pushAlt('1.5 Üst', odds.ou['1.5Ü'], 'OU_15_U', '2-0 veya 0-2 biterse de kazandırır');
    if (odds.ou?.['2.5Ü'] && odds.ou['2.5Ü'] < curOdd) pushAlt('2.5 Üst', odds.ou['2.5Ü'], 'OU_25_U', 'Oran/olasılık dengesi daha iyi');
  } else if (rule.startsWith('MS1_') || rule.startsWith('MS2_') || rule.startsWith('H_') || rule.startsWith('IYMS_')) {
    const isHome = rule.includes('1');
    const msOdd = isHome ? odds.ms?.['1'] : odds.ms?.['2'];
    if (msOdd) pushAlt(isHome ? 'MS 1' : 'MS 2', msOdd, isHome ? 'MS_1' : 'MS_2', 'Kombo/handikap riskini kaldırıp düz galibiyete geçer');
    if (odds.ou?.['1.5Ü']) pushAlt('1.5 Üst', odds.ou['1.5Ü'], 'OU_15_U', 'Sadece gol beklentisine odaklanıp riski düşürür');
  }

  // En mantıklı daha güvenli alternatifi seç (oranı 1.18–1.75 bandında olanı öne al)
  alts.sort((a, b) => Math.abs(a.odd - 1.42) - Math.abs(b.odd - 1.42));
  return alts[0] || null;
}

function analyzeSingleLeg(leg) {
  const odd = Number(leg.odd) || 1;
  const prob = impliedProb(odd);
  const rule = String(leg.rule || '');
  const odds = leg.odds || {};
  const m1 = Number(odds.ms?.['1']) || null;
  const m2 = Number(odds.ms?.['2']) || null;
  const u25 = Number(odds.ou?.['2.5Ü']) || null;
  const a25 = Number(odds.ou?.['2.5A']) || null;

  let score = Math.min(92, Math.max(18, Math.round(prob * 1.08)));
  const notes = [];
  let risk = 'Dengeli';
  let riskCode = 'mid'; // safe | mid | high | trap

  // Oran bandı temel değerlendirme
  if (odd <= 1.42) {
    risk = 'Güvenli';
    riskCode = 'safe';
    notes.push(`${leg.label} (${odd.toFixed(2)}) oran yapısı itibarıyla yüksek olasılıklı (~%${prob}) sağlam bir tercih.`);
  } else if (odd <= 1.85) {
    risk = 'Dengeli';
    riskCode = 'mid';
    notes.push(`${leg.label} (${odd.toFixed(2)}) değer/risk dengesi iyi bir seçim (~%${prob} olasılık).`);
  } else if (odd <= 2.40) {
    risk = 'Riskli';
    riskCode = 'high';
    score -= 8;
    notes.push(`${leg.label} (${odd.toFixed(2)}) orta-yüksek riskli (~%${prob}); kuponda tek başına kırılma noktası olabilir.`);
  } else {
    risk = 'Yüksek risk';
    riskCode = 'trap';
    score -= 16;
    notes.push(`${leg.label} (${odd.toFixed(2)}) sürpriz seviyesinde (~%${prob} olasılık); banko kupon için fazla agresif.`);
  }

  // Çapraz piyasa çelişki / destek kontrolleri
  if (rule === 'MS_1' && m1 && m2 && Math.abs(m1 - m2) < 0.55) {
    score -= 10;
    risk = 'Riskli';
    riskCode = 'high';
    notes.push(`Ev (${m1.toFixed(2)}) ile deplasman (${m2.toFixed(2)}) oranları birbirine çok yakın; taraf bahsi ortada.`);
  } else if (rule === 'MS_2' && m1 && m2 && Math.abs(m1 - m2) < 0.55) {
    score -= 10;
    risk = 'Riskli';
    riskCode = 'high';
    notes.push(`Deplasmanda yakın oranlı (${m2.toFixed(2)} vs ${m1.toFixed(2)}) dengeli maç; beraberlik tehlikesi yüksek.`);
  } else if (rule === 'MS_0') {
    score -= 12;
    risk = 'Yüksek risk';
    riskCode = 'trap';
    notes.push('Düz beraberlik (MS 0) futbolda en kırılgan tercihtir; tek gol bütün kuponu yakabilir.');
  }

  if (rule === 'OU_25_U' && a25 && a25 < u25) {
    score -= 10;
    notes.push(`Piyasa bu maçta 2.5 Alt'ı (${a25.toFixed(2)}) daha favori görüyor; 2.5 Üst ters akım tercihi.`);
  } else if (rule === 'OU_25_A' && u25 && u25 < a25) {
    score -= 10;
    notes.push(`Piyasa gollü maç (2.5 Üst: ${u25.toFixed(2)}) bekliyor; 2.5 Alt erken golde zora girebilir.`);
  }

  if (leg.trap) {
    score -= 10;
    notes.push('Bu karşılaşma bültende "Dikkat" maçı olarak işaretli; sürpriz potansiyeli yüksek.');
  }

  // Canlı maç durumu kontrolü
  if (leg.live && leg.live.status === 'inprogress') {
    const h = leg.live.homeScore ?? 0;
    const a = leg.live.awayScore ?? 0;
    const min = leg.live.minute || 0;
    notes.push(`Maç şu an canlı (${h}-${a}${min ? `, ${min}'` : ''}).`);
    if (rule === 'MS_1' && h < a && min >= 45) {
      score = Math.min(score, 25);
      risk = 'Yüksek risk';
      riskCode = 'trap';
      notes.push('Ev sahibi geride ve süre daralıyor; bu ayak kuponu tehlikeye atıyor.');
    } else if (rule === 'MS_2' && a < h && min >= 45) {
      score = Math.min(score, 25);
      risk = 'Yüksek risk';
      riskCode = 'trap';
      notes.push('Deplasman ekibi geride; geri dönüş zor görünüyor.');
    } else if (rule === 'OU_25_U' && (h + a) === 0 && min >= 55) {
      score = Math.min(score, 28);
      risk = 'Yüksek risk';
      riskCode = 'trap';
      notes.push('55. dakikaya 0-0 girildi; kalan sürede 3 gol çıkması oldukça zor.');
    }
  }

  score = Math.max(10, Math.min(95, score));

  // Riskli veya zayıf ayaklara somut değişiklik önerisi üret
  const alternative = (riskCode === 'high' || riskCode === 'trap' || score < 58)
    ? findSaferAlternative(leg)
    : null;

  let actionText = 'Bu ayak kuponda kalabilir.';
  if (alternative) {
    actionText = `Öneri: "${leg.label}" yerine "${alternative.label}" (${alternative.odd.toFixed(2)}) ile değiştir — ${alternative.reason}.`;
  } else if (riskCode === 'trap') {
    actionText = 'Öneri: Bu maçı kupondan çıkarman veya ayrı bir sürpriz kupona alman daha mantıklı.';
  } else if (riskCode === 'high') {
    actionText = 'Öneri: Oran iyi ama riskli; tutarı düşük tut veya daha güvenli bir maçla değiştir.';
  }

  return {
    matchId: leg.matchId,
    matchTitle: `${leg.home} - ${leg.away}`,
    label: leg.label,
    odd,
    rule,
    prob,
    score,
    risk,
    riskCode,
    comment: notes.join(' '),
    actionText,
    alternative
  };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Sadece POST desteklenir' });

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const legs = Array.isArray(body.legs) ? body.legs : [];
    const stake = Number(body.stake) || 100;

    if (legs.length === 0) {
      return res.status(200).json({ ok: false, error: 'Yorumlamak için kupona en az 1 maç eklemelisin.' });
    }

    const analyzedLegs = legs.slice(0, 15).map(analyzeSingleLeg);
    const totalOdd = analyzedLegs.reduce((acc, l) => acc * l.odd, 1);
    const combinedProb = Math.max(1, Math.min(92, Math.round(analyzedLegs.reduce((acc, l) => acc * (l.prob / 100), 1) * 100)));

    const avgLegScore = Math.round(analyzedLegs.reduce((s, l) => s + l.score, 0) / analyzedLegs.length);
    // Maç sayısı arttıkça kombine riski artar
    const legCountPenalty = Math.max(0, (analyzedLegs.length - 3) * 4);
    const overallScore = Math.max(15, Math.min(95, avgLegScore - legCountPenalty));

    let verdictTitle = 'Dengeli kupon';
    let verdictTone = 'mid';
    if (overallScore >= 72 && analyzedLegs.length <= 5) {
      verdictTitle = 'Sağlam / Banko adayı';
      verdictTone = 'safe';
    } else if (overallScore >= 55) {
      verdictTitle = 'Oynanabilir · Dengeli kupon';
      verdictTone = 'mid';
    } else if (overallScore >= 38) {
      verdictTitle = 'Riskli · Revize önerilir';
      verdictTone = 'high';
    } else {
      verdictTitle = 'Yüksek riskli · Sürpriz kupon';
      verdictTone = 'trap';
    }

    const sortedByScore = [...analyzedLegs].sort((a, b) => a.score - b.score);
    const weakest = sortedByScore[0];
    const strongest = sortedByScore[sortedByScore.length - 1];
    const riskyCount = analyzedLegs.filter(l => l.riskCode === 'high' || l.riskCode === 'trap').length;

    const summaryParts = [];
    summaryParts.push(`${analyzedLegs.length} maçlık kuponunun toplam oranı ${totalOdd.toFixed(2)} (olası kazanç: ${(totalOdd * stake).toFixed(2)} TL).`);
    if (analyzedLegs.length >= 6) {
      summaryParts.push(`Kuponda ${analyzedLegs.length} maç var; tek bir sürpriz bütün kuponu yakabilir, 3–4 maça düşürmek başarı şansını ciddi artırır.`);
    }
    if (riskyCount === 0) {
      summaryParts.push('Tüm ayaklar makul oran ve yüksek olasılık bandında; kupon yapısı oldukça derli toplu.');
    } else {
      summaryParts.push(`Kuponda ${riskyCount} riskli ayak var. En kırılgan maç "${weakest.matchTitle}" (${weakest.label} · ${weakest.odd.toFixed(2)}).`);
      if (weakest.alternative) {
        summaryParts.push(`Bunu "${weakest.alternative.label}" (${weakest.alternative.odd.toFixed(2)}) ile değiştirirsen kupon çok daha güvenli hale gelir.`);
      } else {
        summaryParts.push(`Bu maçı kupondan çıkarıp ${analyzedLegs.length - 1} maçla devam etmen daha sağlıklı olur.`);
      }
    }
    if (analyzedLegs.length >= 2 && strongest.matchId !== weakest.matchId) {
      summaryParts.push(`Kuponun en sağlam ayağı: "${strongest.matchTitle}" (${strongest.label}).`);
    }

    return res.status(200).json({
      ok: true,
      overallScore,
      combinedProb,
      totalOdd: Number(totalOdd.toFixed(2)),
      verdictTitle,
      verdictTone,
      summary: summaryParts.join(' '),
      legs: analyzedLegs
    });
  } catch (err) {
    return res.status(200).json({ ok: false, error: err.message || 'Kupon yorumlama hatası' });
  }
};
