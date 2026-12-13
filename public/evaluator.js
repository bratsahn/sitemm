// Canlı Bahis & Tahmin Değerlendirme Motoru
// Durumlar: 'PENDING' | 'WINNING' | 'LOSING' | 'WON' | 'LOST'

window.BetEvaluator = (function () {
  function isFirstHalfFinished(live) {
    if (!live) return false;
    if (live.status === 'finished') return true;
    const desc = (live.statusDesc || '').toLowerCase();
    if (desc.includes('halftime') || desc.includes('ht') || desc.includes('2nd half') || desc.includes('devre')) return true;
    if (typeof live.minute === 'number' && live.minute > 45 && live.htHome !== null && live.htAway !== null) return true;
    return false;
  }

  function evaluate(rule, live) {
    if (!live || live.status === 'notstarted') {
      return { state: 'PENDING', label: 'Bekliyor' };
    }

    const h = Number(live.homeScore ?? 0);
    const a = Number(live.awayScore ?? 0);
    const total = h + a;
    const finished = live.status === 'finished';

    const htH = live.htHome !== null && live.htHome !== undefined ? Number(live.htHome) : h;
    const htA = live.htAway !== null && live.htAway !== undefined ? Number(live.htAway) : a;
    const htDone = isFirstHalfFinished(live);

    const cH = live.cornersHome !== null && live.cornersHome !== undefined ? Number(live.cornersHome) : null;
    const cA = live.cornersAway !== null && live.cornersAway !== undefined ? Number(live.cornersAway) : null;
    const cTotal = cH !== null && cA !== null ? cH + cA : null;

    const kH = live.cardsHome !== null && live.cardsHome !== undefined ? Number(live.cardsHome) : null;
    const kA = live.cardsAway !== null && live.cardsAway !== undefined ? Number(live.cardsAway) : null;
    const kTotal = kH !== null && kA !== null ? kH + kA : null;

    const finalize = (cond) => {
      if (finished) return cond ? { state: 'WON', label: 'TUTTU' } : { state: 'LOST', label: 'YATTI' };
      return cond ? { state: 'WINNING', label: 'Tutuyor' } : { state: 'LOSING', label: 'Yatıyor' };
    };

    // Dinamik Alt/Üst kuralı (0.5'ten 10.5'e kadar tüm canlı gol barajları: OU_65_U, OU_55_A vb.)
    const dynOu = String(rule || '').match(/^OU_(\d+)_([UA])$/);
    if (dynOu) {
      const line = Number(dynOu[1]) / 10;
      const isOver = dynOu[2] === 'U';
      if (isOver) {
        if (total > line) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };
      } else {
        if (total > line) return { state: 'LOST', label: 'YATTI' };
        return finished ? { state: 'WON', label: 'TUTTU' } : { state: 'WINNING', label: 'Tutuyor' };
      }
    }

    switch (rule) {
      // Maç Sonucu
      case 'MS_1': return finalize(h > a);
      case 'MS_0': return finalize(h === a);
      case 'MS_2': return finalize(a > h);

      // Çifte Şans
      case 'CS_10': return finalize(h >= a);
      case 'CS_02': return finalize(a >= h);
      case 'CS_12': return finalize(h !== a);

      // Toplam Gol Alt/Üst (erken kesinleşenler dahil)
      case 'OU_15_U':
        if (total >= 2) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'OU_25_U':
        if (total >= 3) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'OU_25_A':
        if (total >= 3) return { state: 'LOST', label: 'YATTI' };
        return finished ? { state: 'WON', label: 'TUTTU' } : { state: 'WINNING', label: 'Tutuyor' };
      case 'OU_35_U':
        if (total >= 4) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };

      // Karşılıklı Gol
      case 'KG_VAR':
        if (h > 0 && a > 0) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'KG_YOK':
        if (h > 0 && a > 0) return { state: 'LOST', label: 'YATTI' };
        return finished ? { state: 'WON', label: 'TUTTU' } : { state: 'WINNING', label: 'Tutuyor' };

      // Takım Golleri
      case 'EV_05_U':
        if (h >= 1) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'EV_15_U':
        if (h >= 2) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'DEP_05_U':
        if (a >= 1) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'DEP_05_A':
        if (a >= 1) return { state: 'LOST', label: 'YATTI' };
        return finished ? { state: 'WON', label: 'TUTTU' } : { state: 'WINNING', label: 'Tutuyor' };
      case 'DEP_15_U':
        if (a >= 2) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };

      // İlk Yarı
      case 'IY_1':
        if (htDone) return htH > htA ? { state: 'WON', label: 'TUTTU' } : { state: 'LOST', label: 'YATTI' };
        return htH > htA ? { state: 'WINNING', label: 'Tutuyor' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'IY_0':
        if (htDone) return htH === htA ? { state: 'WON', label: 'TUTTU' } : { state: 'LOST', label: 'YATTI' };
        return htH === htA ? { state: 'WINNING', label: 'Tutuyor' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'IY_2':
        if (htDone) return htA > htH ? { state: 'WON', label: 'TUTTU' } : { state: 'LOST', label: 'YATTI' };
        return htA > htH ? { state: 'WINNING', label: 'Tutuyor' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'IY_05_U':
        if (htH + htA >= 1) return { state: 'WON', label: 'TUTTU' };
        return htDone ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };
      case 'IY_15_U':
        if (htH + htA >= 2) return { state: 'WON', label: 'TUTTU' };
        return htDone ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: 'Yatıyor' };

      // İY / MS
      case 'IYMS_11':
        if (htDone && htH <= htA) return { state: 'LOST', label: 'YATTI' };
        return finalize(htH > htA && h > a);
      case 'IYMS_22':
        if (htDone && htA <= htH) return { state: 'LOST', label: 'YATTI' };
        return finalize(htA > htH && a > h);

      // Handikap
      case 'H_01_1': return finalize(h - a >= 2);
      case 'H_02_1': return finalize(h - a >= 3);
      case 'H_10_2': return finalize(a - h >= 2);
      case 'H_20_2': return finalize(a - h >= 3);
      case 'H_01_2': return finalize(a >= h);

      // MS + Alt/Üst & KG
      case 'MS1_15U': return finalize(h > a && total >= 2);
      case 'MS2_15U': return finalize(a > h && total >= 2);
      case 'MS1_25U': return finalize(h > a && total >= 3);
      case 'MS2_25U': return finalize(a > h && total >= 3);
      case 'MS1_KGYOK':
        if (a > 0) return { state: 'LOST', label: 'YATTI' };
        return finalize(h > a && a === 0);
      case 'MS2_KGYOK':
        if (h > 0) return { state: 'LOST', label: 'YATTI' };
        return finalize(a > h && h === 0);
      case 'MS2_KGVAR': return finalize(a > h && h > 0 && a > 0);
      case 'MS1_KGVAR': return finalize(h > a && h > 0 && a > 0);

      // Kornerler
      case 'KORNER_85_U':
        if (cTotal === null) return { state: 'PENDING', label: 'Veri Bekliyor' };
        if (cTotal >= 9) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: `Korner: ${cTotal}` };
      case 'KORNER_85_A':
        if (cTotal === null) return { state: 'PENDING', label: 'Veri Bekliyor' };
        if (cTotal >= 9) return { state: 'LOST', label: 'YATTI' };
        return finished ? { state: 'WON', label: 'TUTTU' } : { state: 'WINNING', label: `Korner: ${cTotal}` };
      case 'KORNER_95_U':
        if (cTotal === null) return { state: 'PENDING', label: 'Veri Bekliyor' };
        if (cTotal >= 10) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: `Korner: ${cTotal}` };

      // Kartlar
      case 'KART_45_U':
        if (kTotal === null) return { state: 'PENDING', label: 'Veri Bekliyor' };
        if (kTotal >= 5) return { state: 'WON', label: 'TUTTU' };
        return finished ? { state: 'LOST', label: 'YATTI' } : { state: 'LOSING', label: `Kart: ${kTotal}` };
      case 'EN_COK_KART_1':
        if (kH === null || kA === null) return { state: 'PENDING', label: 'Veri Bekliyor' };
        return finalize(kH > kA);
      case 'EN_COK_KART_2':
        if (kH === null || kA === null) return { state: 'PENDING', label: 'Veri Bekliyor' };
        return finalize(kA > kH);

      default:
        return { state: 'PENDING', label: 'Bekliyor' };
    }
  }

  return { evaluate };
})();
