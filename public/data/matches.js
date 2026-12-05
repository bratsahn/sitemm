// 5 Aralık 2026 - 29 Maçlık Tam Veri Seti (27 Günün Maçı + 2 Canlı Maç)
window.MATCHES_DATA = [
  // ==================== CANLI MAÇLAR ====================
  {
    id: 98,
    league: "Avustralya A-Lig (Canlı)",
    leagueKey: "canli_test",
    country: "Avustralya",
    time: "11:35",
    home: "WS Wanderers",
    away: "Perth Glory",
    aliasesHome: ["ws wanderers", "western sydney", "western sydney wanderers", "western sydney wanderers fc"],
    aliasesAway: ["perth glory", "perth"],
    standings: "Avustralya A-Lig — Canlı Takip (Devre Arası: %71 Topla Oynama, 8-5 Şut, 7 Korner)",
    injuries: "WS Wanderers ilk yarıda 18 kez rakip ceza sahasında topla buluştu ve 5 şutu savunmadan döndü; Perth Glory 2 sarı kartla zorlanıyor.",
    trap: false,
    featured: "CANLI MAÇ",
    odds: {
      ms: { "1": 1.60, "0": 2.65, "2": 4.47 },
      cs: { "1-0": 1.12, "0-2": 2.05 },
      ou: { "1.5Ü": 1.47, "2.5A": 1.38, "2.5Ü": 2.60 },
      kg: { "Var": 2.40, "Yok": 1.23 },
      iy: null,
      handikap: null,
      combo: null,
      teamGoals: { "Ev 0.5Ü": 1.28, "Dep 0.5Ü": 1.95 },
      iyms: null,
      korner: { "9.5Ü": 1.45 },
      kart: null
    },
    picks: [
      { label: "MS 1", odd: 1.60, rule: "MS_1", primary: true },
      { label: "1.5 Üst", odd: 1.47, rule: "OU_15_U", primary: false },
      { label: "9.5 Korner Üst", odd: 1.45, rule: "KORNER_95_U", primary: false }
    ]
  },
  {
    id: 99,
    league: "Güney Kore Play-Off (Canlı)",
    leagueKey: "canli_test",
    country: "Güney Kore",
    time: "10:30",
    home: "Seoul E-Land",
    away: "Daegu FC",
    aliasesHome: ["seoul e-land", "seoul e land", "seoul eland"],
    aliasesAway: ["daegu", "daegu fc"],
    standings: "K League Play-Off Rövanş — Canlı Takip Test Maçı (Mackolik + iddaa Canlı)",
    injuries: "Maç şu an CANLI oynanıyor! Daegu erken öne geçti; Seoul E-Land'ın beraberlik baskısıyla 2. yarıda gol potansiyeli yüksek.",
    trap: false,
    featured: "CANLI TEST",
    odds: {
      ms: { "1": 6.53, "0": 3.49, "2": 1.27 },
      cs: { "1-0": 2.40, "0-2": 1.05 },
      ou: { "2.5A": 1.90, "2.5Ü": 1.42, "3.5Ü": 2.45 },
      kg: { "Var": 1.33, "Yok": 2.10 },
      iy: null,
      handikap: { "H(0:1) 1": 2.36, "H(0:1) 2": 2.34 },
      combo: null,
      teamGoals: { "Ev 0.5Ü": 1.33, "Dep 1.5Ü": 1.45 },
      iyms: null,
      korner: null,
      kart: null
    },
    picks: [
      { label: "2.5 Üst", odd: 1.42, rule: "OU_25_U", primary: true },
      { label: "KG Var", odd: 1.33, rule: "KG_VAR", primary: false },
      { label: "MS 2", odd: 1.27, rule: "MS_2", primary: false }
    ]
  },

  // ==================== SÜPER LİG ====================
  {
    id: 23,
    league: "Trendyol Süper Lig",
    leagueKey: "superlig",
    country: "Türkiye",
    time: "13:30",
    home: "Konyaspor",
    away: "Gaziantep FK",
    aliasesHome: ["konyaspor", "tumosan konyaspor"],
    aliasesAway: ["gaziantep", "gaziantep fk"],
    standings: "Konyaspor 15. (11p, 10A/19Y) — Gaziantep 17. (8p, 10A/22Y)",
    injuries: "Konya: Adil Demirbağ, Awaziem, Baniya sakat. Gaziantep: Fuat Bavuk, Sylla, Stewart sakat.",
    trap: false,
    odds: {
      ms: { "1": 1.81, "0": 3.21, "2": 3.26 },
      cs: { "1-0": 1.16, "1-2": 1.17, "0-2": 1.59 },
      ou: { "1.5Ü": 1.14, "2.5A": 1.76, "2.5Ü": 1.66, "3.5Ü": 2.80 },
      kg: { "Var": 1.56, "Yok": 1.89 },
      iy: { "1": 2.38, "0": 2.06, "2": 3.81, "0.5Ü": 1.23, "1.5Ü": 2.44 },
      handikap: { "H(0:1) 1": 3.23, "H(0:1) 2": 1.58 },
      combo: { "1&1.5Ü": 2.24, "1&2.5Ü": 2.83, "0&KGVar": 4.18 },
      teamGoals: { "Ev 1.5Ü": 1.79, "Dep 0.5Ü": 1.27 },
      iyms: { "1/1": 2.79, "0/1": 4.84, "0/0": 4.93 },
      korner: { "8.5A": 1.69, "8.5Ü": 1.64, "9.5Ü": 2.09 },
      kart: null
    },
    picks: [
      { label: "2.5 Alt", odd: 1.76, rule: "OU_25_A", primary: true },
      { label: "İY 0", odd: 2.06, rule: "IY_0", primary: false },
      { label: "8.5 Korner Alt", odd: 1.69, rule: "KORNER_85_A", primary: false }
    ]
  },
  {
    id: 24,
    league: "Trendyol Süper Lig",
    leagueKey: "superlig",
    country: "Türkiye",
    time: "16:00",
    home: "Amedspor",
    away: "Alanyaspor",
    aliasesHome: ["amedspor", "amed sportif", "amed sk", "amed"],
    aliasesAway: ["alanyaspor", "corendon alanyaspor"],
    standings: "Amedspor 4. (26p, 30A/18Y) — Alanyaspor 14. (12p, 11A/22Y)",
    injuries: "Amedspor: Dellova, Krasniqi, Ali Turap sakat; Samuel Ballet döndü. Alanya tam kadro.",
    trap: false,
    odds: {
      ms: { "1": 1.42, "0": 3.80, "2": 5.00 },
      cs: { "1-2": 1.11, "0-2": 2.10 },
      ou: { "1.5Ü": 1.12, "2.5A": 1.84, "2.5Ü": 1.59, "3.5Ü": 2.66 },
      kg: { "Var": 1.67, "Yok": 1.74 },
      iy: { "1": 1.90, "0": 2.21, "2": 5.27, "0.5Ü": 1.20, "1.5Ü": 2.33 },
      handikap: { "H(0:1) 1": 2.24, "H(0:1) 2": 2.09 },
      combo: { "1&1.5Ü": 1.69, "1&2.5Ü": 2.15, "1&KGYok": 2.43 },
      teamGoals: { "Ev 1.5Ü": 1.50, "Dep 0.5Ü": 1.44 },
      iyms: { "1/1": 2.04, "0/1": 4.14 },
      korner: { "8.5Ü": 1.50, "9.5Ü": 1.88 },
      kart: null
    },
    picks: [
      { label: "Ev 1.5 Üst", odd: 1.50, rule: "EV_15_U", primary: true },
      { label: "MS 1 ve 1.5 Üst", odd: 1.69, rule: "MS1_15U", primary: false },
      { label: "İY/MS 1/1", odd: 2.04, rule: "IYMS_11", primary: false }
    ]
  },
  {
    id: 25,
    league: "Trendyol Süper Lig",
    leagueKey: "superlig",
    country: "Türkiye",
    time: "19:00",
    home: "Başakşehir",
    away: "Fenerbahçe",
    aliasesHome: ["basaksehir", "başakşehir", "istanbul basaksehir", "rams basaksehir"],
    aliasesAway: ["fenerbahce", "fenerbahçe"],
    standings: "Fenerbahçe 5. (23p, 34A/12Y, +22) — Başakşehir 6. (23p, 28A/20Y)",
    injuries: "Başakşehir'de 6 KRİTİK SAKAT (Emin Bayram, Hamza, Ba, Operi, Yusuf Sarı, Fayzullaev). FB: Asensio, Oosterwolde sakat.",
    trap: false,
    featured: "GÜNÜN BANKOSU",
    odds: {
      ms: { "1": 4.06, "0": 3.87, "2": 1.50 },
      cs: { "1-0": 1.94, "1-2": 1.10, "0-2": 1.09 },
      ou: { "2.5A": 2.40, "2.5Ü": 1.33, "3.5Ü": 1.96 },
      kg: { "Var": 1.37, "Yok": 2.26 },
      iy: { "1": 4.25, "0": 2.39, "2": 1.94, "0.5Ü": 1.12, "1.5Ü": 1.93 },
      handikap: { "H(1:0) 2": 2.31, "H(2:0) 2": 4.31 },
      combo: { "2&1.5Ü": 1.68, "2&2.5Ü": 1.98, "2&KGVar": 2.60, "2&KGYok": 3.26 },
      teamGoals: { "Ev 0.5Ü": 1.21, "Dep 1.5Ü": 1.37 },
      iyms: { "2/2": 2.16, "0/2": 4.66 },
      korner: { "8.5Ü": 1.33, "9.5Ü": 1.61 },
      kart: null
    },
    picks: [
      { label: "MS 2 ve 1.5 Üst", odd: 1.68, rule: "MS2_15U", primary: true },
      { label: "Dep 1.5 Üst", odd: 1.37, rule: "DEP_15_U", primary: false },
      { label: "MS 2 ve 2.5 Üst", odd: 1.98, rule: "MS2_25U", primary: false }
    ]
  },

  // ==================== TÜRKİYE 1. LİG ====================
  {
    id: 26,
    league: "Türkiye 1. Lig",
    leagueKey: "1lig",
    country: "Türkiye",
    time: "16:00",
    home: "Manisa FK",
    away: "Bandırmaspor",
    aliasesHome: ["manisa", "manisa fk"],
    aliasesAway: ["bandirmaspor", "bandırmaspor", "bandirma"],
    standings: "Manisa FK 14. (17p, 4G 5B 7M) — Bandırmaspor 15. (17p, 4G 5B 7M)",
    injuries: "İki takımın da puan ve derecesi birebir aynı, dengeli mücadele.",
    trap: false,
    odds: {
      ms: { "1": 2.02, "0": 2.94, "2": 2.63 },
      cs: { "1-0": 1.20, "1-2": 1.15, "0-2": 1.36 },
      ou: { "1.5Ü": 1.14, "2.5A": 1.61, "2.5Ü": 1.68, "3.5Ü": 2.82 },
      kg: { "Var": 1.53, "Yok": 1.78 },
      iy: { "1": 2.60, "0": 1.92, "2": 3.23, "1.5Ü": 2.43 },
      handikap: { "H(0:1) 1": 3.81, "H(0:1) 2": 1.37 },
      combo: { "1&KGVar": 4.13, "0&KGVar": 3.90 },
      teamGoals: { "Ev 1.5Ü": 1.95, "Dep 1.5Ü": 2.33 },
      iyms: { "1/1": 3.31, "0/0": 4.59, "2/2": 4.54 },
      korner: null,
      kart: null
    },
    picks: [
      { label: "KG Var", odd: 1.53, rule: "KG_VAR", primary: true },
      { label: "İY 0", odd: 1.92, rule: "IY_0", primary: false }
    ]
  },
  {
    id: 27,
    league: "Türkiye 1. Lig",
    leagueKey: "1lig",
    country: "Türkiye",
    time: "19:00",
    home: "İstanbulspor",
    away: "Ümraniyespor",
    aliasesHome: ["istanbulspor", "istanbulspor as", "i̇stanbulspor"],
    aliasesAway: ["umraniyespor", "ümraniyespor"],
    standings: "Ümraniyespor 13. (19p, 4G 7B 4M) — İstanbulspor 19. (8p, 12 mağlubiyet!)",
    injuries: "İstanbulspor 16 maçta 12 mağlubiyetle düşme hattında. Ümraniyespor zor yenilen bir ekip.",
    trap: false,
    featured: "DEĞERLİ ORAN",
    odds: {
      ms: { "1": 2.55, "0": 2.92, "2": 2.08 },
      cs: { "1-0": 1.35, "1-2": 1.15, "0-2": 1.21 },
      ou: { "1.5Ü": 1.14, "2.5A": 1.61, "2.5Ü": 1.68, "3.5Ü": 2.82 },
      kg: { "Var": 1.52, "Yok": 1.79 },
      iy: { "1": 3.15, "0": 1.92, "2": 2.66, "1.5Ü": 2.43 },
      handikap: { "H(1:0) 1": 1.36, "H(1:0) 2": 3.95 },
      combo: { "2&KGYok": 3.72, "2&KGVar": 4.22 },
      teamGoals: { "Ev 1.5Ü": 2.29, "Dep 1.5Ü": 1.98 },
      iyms: { "2/2": 3.41, "0/2": 5.32, "0/0": 4.58 },
      korner: null,
      kart: null
    },
    picks: [
      { label: "MS 2", odd: 2.08, rule: "MS_2", primary: true },
      { label: "ÇŞ 0-2", odd: 1.21, rule: "CS_02", primary: false },
      { label: "Dep 1.5 Üst", odd: 1.98, rule: "DEP_15_U", primary: false }
    ]
  },

  // ==================== PREMIER LEAGUE ====================
  {
    id: 1,
    league: "Premier League",
    leagueKey: "pl",
    country: "İngiltere",
    time: "15:30",
    home: "Chelsea",
    away: "Liverpool",
    aliasesHome: ["chelsea"],
    aliasesAway: ["liverpool"],
    standings: "Liverpool 3. (25p, +9) — Chelsea 9. (19p, 0)",
    injuries: "Chelsea: R. James, João Pedro, Lacroix, Hato sakat. Liverpool: Gakpo, Gravenberch, Bradley, Ekitiké sakat.",
    trap: false,
    odds: {
      ms: { "1": 2.92, "0": 3.44, "2": 1.86 },
      cs: { "1-0": 1.56, "1-2": 1.14, "0-2": 1.21 },
      ou: { "2.5A": 2.41, "2.5Ü": 1.32, "3.5Ü": 1.94 },
      kg: { "Var": 1.35, "Yok": 2.34 },
      iy: { "1": 3.29, "0": 2.31, "2": 2.30, "0.5Ü": 1.12, "1.5Ü": 1.93 },
      handikap: { "H(1:0) 2": 3.10, "H(0:1) 2": 1.18 },
      combo: { "2&1.5Ü": 2.09, "2&2.5Ü": 2.45, "2&KGVar": 3.02 },
      teamGoals: { "Ev 0.5Ü": 1.12, "Ev 1.5Ü": 1.95, "Dep 1.5Ü": 1.52 },
      iyms: { "2/2": 2.78, "0/2": 5.44, "1/1": 4.71 },
      korner: { "8.5Ü": 1.26, "9.5Ü": 1.50 },
      kart: { "4.5Ü": 1.41, "5.5Ü": 1.98, "EnÇok:2": 1.88 }
    },
    picks: [
      { label: "Dep 1.5 Üst", odd: 1.52, rule: "DEP_15_U", primary: true },
      { label: "4.5 Kart Üst", odd: 1.41, rule: "KART_45_U", primary: false },
      { label: "MS 2 ve 1.5 Üst", odd: 2.09, rule: "MS2_15U", primary: false }
    ]
  },
  {
    id: 2,
    league: "Premier League",
    leagueKey: "pl",
    country: "İngiltere",
    time: "18:00",
    home: "Aston Villa",
    away: "Crystal Palace",
    aliasesHome: ["aston villa"],
    aliasesAway: ["crystal palace"],
    standings: "Aston Villa 12. (18p) — Crystal Palace 20. ve son sırada (7p, -17)",
    injuries: "Villa: Onana, Ruggeri sakat. Palace ligin en zayıf formdaki takımı.",
    trap: false,
    odds: {
      ms: { "1": 1.50, "0": 3.70, "2": 4.22 },
      cs: { "1-0": 1.07, "1-2": 1.12, "0-2": 1.93 },
      ou: { "1.5Ü": 1.07, "2.5A": 2.05, "2.5Ü": 1.46, "3.5Ü": 2.31 },
      kg: { "Var": 1.50, "Yok": 2.00 },
      iy: { "1": 1.97, "0": 2.26, "2": 4.51, "0.5Ü": 1.16, "1.5Ü": 2.14 },
      handikap: { "H(0:1) 1": 2.38, "H(0:2) 1": 4.65 },
      combo: { "1&1.5Ü": 1.74, "1&2.5Ü": 2.14, "1&KGYok": 2.90 },
      teamGoals: { "Ev 1.5Ü": 1.47, "Dep 0.5Ü": 1.29 },
      iyms: { "1/1": 2.18, "0/1": 4.48 },
      korner: { "8.5Ü": 1.27, "9.5Ü": 1.52 },
      kart: { "4.5Ü": 1.47, "EnÇok:2": 1.48 }
    },
    picks: [
      { label: "MS 1 ve 1.5 Üst", odd: 1.74, rule: "MS1_15U", primary: true },
      { label: "Ev 1.5 Üst", odd: 1.47, rule: "EV_15_U", primary: false },
      { label: "En Çok Kart: 2", odd: 1.48, rule: "EN_COK_KART_2", primary: false }
    ]
  },
  {
    id: 3,
    league: "Premier League",
    leagueKey: "pl",
    country: "İngiltere",
    time: "18:00",
    home: "Bournemouth",
    away: "Hull City",
    aliasesHome: ["bournemouth", "afc bournemouth"],
    aliasesAway: ["hull", "hull city"],
    standings: "Bournemouth 5. (22p, +5) — Hull City 10. (18p, +3)",
    injuries: "Bournemouth: Araujo, Juanlu, Toth yok. Hull: Golcü Oli McBurnie sarı kart cezalısı!",
    trap: false,
    odds: {
      ms: { "1": 1.23, "0": 4.62, "2": 7.00 },
      cs: { "1-2": 1.06, "0-2": 2.67 },
      ou: { "1.5Ü": 1.08, "2.5A": 1.98, "2.5Ü": 1.50, "3.5Ü": 2.43 },
      kg: { "Var": 1.78, "Yok": 1.65 },
      iy: { "1": 1.65, "0": 2.39, "2": 6.71, "0.5Ü": 1.16, "1.5Ü": 2.17 },
      handikap: { "H(0:1) 1": 1.80, "H(0:2) 1": 3.21 },
      combo: { "1&1.5Ü": 1.43, "1&2.5Ü": 1.80, "1&KGYok": 2.04 },
      teamGoals: { "Ev 1.5Ü": 1.34, "Dep 0.5A": 1.85 },
      iyms: { "1/1": 1.71, "0/1": 3.88 },
      korner: { "8.5Ü": 1.20, "9.5Ü": 1.41 },
      kart: { "4.5Ü": 1.55, "EnÇok:2": 1.47 }
    },
    picks: [
      { label: "MS 1 ve 1.5 Üst", odd: 1.43, rule: "MS1_15U", primary: true },
      { label: "H(0:1) MS 1", odd: 1.80, rule: "H_01_1", primary: false },
      { label: "9.5 Korner Üst", odd: 1.41, rule: "KORNER_95_U", primary: false }
    ]
  },
  {
    id: 4,
    league: "Premier League",
    leagueKey: "pl",
    country: "İngiltere",
    time: "18:00",
    home: "Leeds United",
    away: "Ipswich Town",
    aliasesHome: ["leeds", "leeds united"],
    aliasesAway: ["ipswich", "ipswich town"],
    standings: "Leeds 7. (20p, +6) — Ipswich 16. (12p, -9)",
    injuries: "Leeds evinde çok etkili, Ipswich düşme hattının hemen üzerinde.",
    trap: false,
    odds: {
      ms: { "1": 1.29, "0": 4.27, "2": 6.11 },
      cs: { "1-2": 1.07, "0-2": 2.42 },
      ou: { "1.5Ü": 1.10, "2.5A": 1.92, "2.5Ü": 1.54, "3.5Ü": 2.53 },
      kg: { "Var": 1.74, "Yok": 1.68 },
      iy: { "1": 1.74, "0": 2.31, "2": 6.09, "0.5Ü": 1.18, "1.5Ü": 2.24 },
      handikap: { "H(0:1) 1": 1.94, "H(0:2) 1": 3.61 },
      combo: { "1&1.5Ü": 1.52, "1&2.5Ü": 1.93, "1&KGYok": 2.17 },
      teamGoals: { "Ev 1.5Ü": 1.39, "Dep 0.5A": 1.94 },
      iyms: { "1/1": 1.82, "0/1": 3.96 },
      korner: { "8.5Ü": 1.37, "9.5Ü": 1.69 },
      kart: { "3.5Ü": 1.31, "4.5Ü": 1.83 }
    },
    picks: [
      { label: "MS 1 ve 1.5 Üst", odd: 1.52, rule: "MS1_15U", primary: true },
      { label: "Ev 1.5 Üst", odd: 1.39, rule: "EV_15_U", primary: false },
      { label: "İY/MS 1/1", odd: 1.82, rule: "IYMS_11", primary: false }
    ]
  },
  {
    id: 5,
    league: "Premier League",
    leagueKey: "pl",
    country: "İngiltere",
    time: "18:00",
    home: "Manchester United",
    away: "Coventry",
    aliasesHome: ["manchester united", "man utd", "man united"],
    aliasesAway: ["coventry", "coventry city"],
    standings: "Man Utd 19. SIRADA (8p, -14!) — Coventry 14. (15p, -9)",
    injuries: "Man Utd: Šeško, Ugarte, Rashford, Baleba sakat; Mazraoui şüpheli. Coventry: Awoniyi, Haji Wright, Eccles sakat.",
    trap: true,
    featured: "TUZAK MAÇ",
    odds: {
      ms: { "1": 1.40, "0": 4.14, "2": 4.67 },
      cs: { "1-0": 1.06, "1-2": 1.08, "0-2": 2.14 },
      ou: { "2.5A": 2.41, "2.5Ü": 1.32, "3.5Ü": 1.96 },
      kg: { "Var": 1.42, "Yok": 2.15 },
      iy: { "1": 1.82, "0": 2.45, "2": 4.73, "0.5Ü": 1.11, "1.5Ü": 1.92 },
      handikap: { "H(0:1) 1": 2.09, "H(0:1) 2": 2.13 },
      combo: { "1&1.5Ü": 1.56, "1&KGVar": 2.51, "2&KGVar": 7.52 },
      teamGoals: { "Ev 1.5Ü": 1.32, "Dep 0.5Ü": 1.28 },
      iyms: { "1/1": 1.97, "0/1": 4.44 },
      korner: { "8.5Ü": 1.32, "9.5Ü": 1.59 },
      kart: { "3.5Ü": 1.43, "4.5Ü": 2.06 }
    },
    picks: [
      { label: "KG Var", odd: 1.42, rule: "KG_VAR", primary: true },
      { label: "Dep 0.5 Üst", odd: 1.28, rule: "DEP_05_U", primary: false },
      { label: "ÇŞ 0-2 (Sürpriz)", odd: 2.14, rule: "CS_02", primary: false }
    ]
  },
  {
    id: 6,
    league: "Premier League",
    leagueKey: "pl",
    country: "İngiltere",
    time: "20:30",
    home: "Nottingham Forest",
    away: "Brighton",
    aliasesHome: ["nottingham forest", "forest"],
    aliasesAway: ["brighton", "brighton & hove albion"],
    standings: "Brighton 4. (23p, +16!) — Forest 15. (13p, -5)",
    injuries: "Brighton +16 averajla ligin en etkili futbol oynayan ekiplerinden. 2.10 oran çok değerli.",
    trap: false,
    featured: "DEĞERLİ ORAN",
    odds: {
      ms: { "1": 2.75, "0": 3.03, "2": 2.10 },
      cs: { "1-0": 1.43, "1-2": 1.20, "0-2": 1.24 },
      ou: { "1.5Ü": 1.15, "2.5A": 1.70, "2.5Ü": 1.72, "3.5Ü": 2.94 },
      kg: { "Var": 1.56, "Yok": 1.89 },
      iy: { "1": 3.34, "0": 2.00, "2": 2.68, "0.5Ü": 1.25, "1.5Ü": 2.53 },
      handikap: { "H(1:0) 2": 4.00, "H(0:1) 2": 1.21 },
      combo: { "2&1.5Ü": 2.66, "2&2.5Ü": 3.40, "2&KGYok": 3.85 },
      teamGoals: { "Ev 0.5Ü": 1.21, "Dep 0.5Ü": 1.13, "Dep 1.5Ü": 2.02 },
      iyms: { "2/2": 3.33, "0/2": 5.34, "0/0": 4.63 },
      korner: { "8.5Ü": 1.36, "9.5Ü": 1.67 },
      kart: { "3.5Ü": 1.24, "4.5Ü": 1.67 }
    },
    picks: [
      { label: "MS 2", odd: 2.10, rule: "MS_2", primary: true },
      { label: "ÇŞ 0-2", odd: 1.24, rule: "CS_02", primary: false },
      { label: "Dep 1.5 Üst", odd: 2.02, rule: "DEP_15_U", primary: false }
    ]
  },
  {
    id: 7,
    league: "Premier League",
    leagueKey: "pl",
    country: "İngiltere",
    time: "23:00",
    home: "Brentford",
    away: "Manchester City",
    aliasesHome: ["brentford"],
    aliasesAway: ["manchester city", "man city"],
    standings: "Man City 2. (26p, +10) — Brentford 6. (21p, +13!)",
    injuries: "Brentford: Collins, Henry, Wilson, Hickey yok ama golcü Igor Thiago döndü. City: Anderson yok, Semenyo döndü.",
    trap: false,
    odds: {
      ms: { "1": 2.90, "0": 3.45, "2": 1.87 },
      cs: { "1-0": 1.56, "1-2": 1.14, "0-2": 1.21 },
      ou: { "2.5A": 2.24, "2.5Ü": 1.38, "3.5Ü": 2.09 },
      kg: { "Var": 1.35, "Yok": 2.34 },
      iy: { "1": 3.34, "0": 2.25, "2": 2.34, "0.5Ü": 1.14, "1.5Ü": 2.02 },
      handikap: { "H(1:0) 2": 3.17, "H(0:1) 2": 1.19 },
      combo: { "2&1.5Ü": 2.14, "2&2.5Ü": 2.54, "2&KGVar": 3.16 },
      teamGoals: { "Ev 0.5Ü": 1.14, "Dep 1.5Ü": 1.58 },
      iyms: { "2/2": 2.82, "0/2": 5.30 },
      korner: { "8.5Ü": 1.28, "9.5Ü": 1.53 },
      kart: { "3.5Ü": 1.36, "EnÇok:1": 1.73 }
    },
    picks: [
      { label: "KG Var", odd: 1.35, rule: "KG_VAR", primary: true },
      { label: "Dep 1.5 Üst", odd: 1.58, rule: "DEP_15_U", primary: false },
      { label: "En Çok Kart: 1", odd: 1.73, rule: "EN_COK_KART_1", primary: false }
    ]
  },

  // ==================== LIGUE 1 ====================
  {
    id: 8,
    league: "Ligue 1",
    leagueKey: "ligue1",
    country: "Fransa",
    time: "19:15",
    home: "Lille",
    away: "AJ Auxerre",
    aliasesHome: ["lille", "losc lille"],
    aliasesAway: ["auxerre", "aj auxerre"],
    standings: "Lille 5. (21p, 15A/10Y) — Auxerre 16. (11p, -13)",
    injuries: "Lille 12 maçta sadece 10 gol yiyerek ligin en sağlam savunmalarından birine sahip.",
    trap: false,
    odds: {
      ms: { "1": 1.26, "0": 4.34, "2": 6.93 },
      cs: { "1-2": 1.06, "0-2": 2.56 },
      ou: { "1.5Ü": 1.14, "2.5A": 1.78, "2.5Ü": 1.65, "3.5Ü": 2.81 },
      kg: { "Var": 1.87, "Yok": 1.57 },
      iy: { "1": 1.72, "0": 2.27, "2": 6.86, "0.5Ü": 1.21 },
      handikap: { "H(0:1) 1": 1.89, "H(0:2) 1": 3.54 },
      combo: { "1&1.5Ü": 1.51, "1&2.5Ü": 1.97, "1&KGYok": 1.96 },
      teamGoals: { "Ev 1.5Ü": 1.42, "Dep 0.5A": 1.74 },
      iyms: { "1/1": 1.77, "0/1": 3.79 },
      korner: { "8.5Ü": 1.36, "9.5Ü": 1.65 },
      kart: { "3.5Ü": 1.46, "EnÇok:2": 1.72 }
    },
    picks: [
      { label: "MS 1 ve KG Yok", odd: 1.96, rule: "MS1_KGYOK", primary: true },
      { label: "MS 1 ve 1.5 Üst", odd: 1.51, rule: "MS1_15U", primary: false },
      { label: "Dep 0.5 Alt", odd: 1.74, rule: "DEP_05_A", primary: false }
    ]
  },
  {
    id: 9,
    league: "Ligue 1",
    leagueKey: "ligue1",
    country: "Fransa",
    time: "22:45",
    home: "RC Lens",
    away: "Le Havre",
    aliasesHome: ["lens", "rc lens"],
    aliasesAway: ["le havre"],
    standings: "Lens 9. (17p, 23A/18Y) — Le Havre 18. (0 galibiyet, 2p, -17!)",
    injuries: "Le Havre 12 maçtır kazanamıyor ve 28 gol yedi.",
    trap: false,
    odds: {
      ms: { "1": 1.19, "0": 5.19, "2": 7.49 },
      cs: { "0-2": 2.92 },
      ou: { "2.5A": 2.40, "2.5Ü": 1.33, "3.5Ü": 1.99 },
      kg: { "Var": 1.63, "Yok": 1.80 },
      iy: { "1": 1.56, "0": 2.62, "2": 6.74, "1.5Ü": 1.91 },
      handikap: { "H(0:1) 1": 1.64, "H(0:2) 1": 2.73 },
      combo: { "1&1.5Ü": 1.32, "1&2.5Ü": 1.58, "1&KGYok": 2.15 },
      teamGoals: { "Ev 1.5Ü": 1.21, "Dep 0.5A": 2.01 },
      iyms: { "1/1": 1.59, "0/1": 4.01 },
      korner: { "8.5Ü": 1.29, "9.5Ü": 1.56 },
      kart: { "3.5Ü": 1.43, "EnÇok:2": 1.66 }
    },
    picks: [
      { label: "MS 1 ve 1.5 Üst", odd: 1.32, rule: "MS1_15U", primary: true },
      { label: "H(0:1) MS 1", odd: 1.64, rule: "H_01_1", primary: false },
      { label: "MS 1 ve 2.5 Üst", odd: 1.58, rule: "MS1_25U", primary: false }
    ]
  },
  {
    id: 10,
    league: "Ligue 1",
    leagueKey: "ligue1",
    country: "Fransa",
    time: "22:45",
    home: "Monaco",
    away: "Angers",
    aliasesHome: ["monaco", "as monaco"],
    aliasesAway: ["angers", "angers sco"],
    standings: "Monaco 8. (20p) — Angers 17. (8p, 11A/28Y)",
    injuries: "Angers 12 maçta 28 gol yedi; Monaco handikaplı kazanmaya yakın.",
    trap: false,
    odds: {
      ms: { "1": 1.12, "0": 5.74, "2": 9.55 },
      cs: { "0-2": 3.37 },
      ou: { "2.5A": 2.30, "2.5Ü": 1.36, "3.5Ü": 2.07 },
      kg: { "Var": 1.81, "Yok": 1.62 },
      iy: { "1": 1.48, "0": 2.68, "2": 8.16, "1.5Ü": 1.95 },
      handikap: { "H(0:1) 1": 1.51, "H(0:2) 1": 2.46 },
      combo: { "1&1.5Ü": 1.26, "1&2.5Ü": 1.53, "1&KGYok": 1.87 },
      teamGoals: { "Ev 1.5Ü": 1.20, "Dep 0.5A": 1.75 },
      iyms: { "1/1": 1.49, "0/1": 3.85 },
      korner: { "8.5Ü": 1.33, "9.5Ü": 1.61 },
      kart: { "2.5Ü": 1.43 }
    },
    picks: [
      { label: "H(0:1) MS 1", odd: 1.51, rule: "H_01_1", primary: true },
      { label: "İY/MS 1/1", odd: 1.49, rule: "IYMS_11", primary: false },
      { label: "MS 1 ve 2.5 Üst", odd: 1.53, rule: "MS1_25U", primary: false }
    ]
  },
  {
    id: 11,
    league: "Ligue 1",
    leagueKey: "ligue1",
    country: "Fransa",
    time: "22:45",
    home: "Paris FC",
    away: "Le Mans",
    aliasesHome: ["paris fc", "paris"],
    aliasesAway: ["le mans", "le mans fc"],
    standings: "Paris FC 2. (23p, +10, Sinayoko 9 gol!) — Le Mans 13. (14p, 17A/22Y)",
    injuries: "Paris FC sezonun sürpriz lider takipçisi; Le Mans deplasmanda gollü oynuyor.",
    trap: false,
    odds: {
      ms: { "1": 1.32, "0": 4.27, "2": 5.64 },
      cs: { "1-2": 1.07, "0-2": 2.35 },
      ou: { "1.5Ü": 1.07, "2.5A": 2.07, "2.5Ü": 1.46, "3.5Ü": 2.31 },
      kg: { "Var": 1.62, "Yok": 1.81 },
      iy: { "1": 1.75, "0": 2.37, "2": 5.63, "0.5Ü": 1.15 },
      handikap: { "H(0:1) 1": 1.97, "H(0:2) 1": 3.61 },
      combo: { "1&1.5Ü": 1.52, "1&2.5Ü": 1.87, "1&KGYok": 2.36 },
      teamGoals: { "Ev 1.5Ü": 1.36, "Dep 0.5Ü": 1.43 },
      iyms: { "1/1": 1.86, "0/1": 4.09 },
      korner: { "8.5Ü": 1.50, "9.5Ü": 1.88 },
      kart: { "3.5Ü": 1.37, "4.5Ü": 1.94 }
    },
    picks: [
      { label: "MS 1 ve 1.5 Üst", odd: 1.52, rule: "MS1_15U", primary: true },
      { label: "Ev 1.5 Üst", odd: 1.36, rule: "EV_15_U", primary: false },
      { label: "İY/MS 1/1", odd: 1.86, rule: "IYMS_11", primary: false }
    ]
  },
  {
    id: 12,
    league: "Ligue 1",
    leagueKey: "ligue1",
    country: "Fransa",
    time: "22:45",
    home: "Strasbourg",
    away: "Lorient",
    aliasesHome: ["strasbourg", "rc strasbourg"],
    aliasesAway: ["lorient", "fc lorient"],
    standings: "Lorient 12. (16p) — Strasbourg 14. (13p, 21A/24Y)",
    injuries: "Strasbourg maçlarında ortalama 3.75 gol oluyor (12 maçta 45 gol).",
    trap: false,
    odds: {
      ms: { "1": 1.97, "0": 3.02, "2": 3.02 },
      cs: { "1-0": 1.20, "1-2": 1.20, "0-2": 1.50 },
      ou: { "1.5Ü": 1.19, "2.5A": 1.62, "2.5Ü": 1.81, "3.5Ü": 3.20 },
      kg: { "Var": 1.64, "Yok": 1.79 },
      iy: { "1": 2.59, "0": 1.96, "2": 3.66, "0.5Ü": 1.28 },
      handikap: { "H(0:1) 1": 3.73, "H(0:1) 2": 1.47 },
      combo: { "1&1.5Ü": 2.53, "0&KGVar": 4.12 },
      teamGoals: { "Ev 0.5Ü": 1.13, "Dep 0.5Ü": 1.28 },
      iyms: { "1/1": 3.11, "0/0": 4.49 },
      korner: { "8.5Ü": 1.58, "9.5Ü": 2.02 },
      kart: { "3.5Ü": 1.65 }
    },
    picks: [
      { label: "KG Var", odd: 1.64, rule: "KG_VAR", primary: true },
      { label: "2.5 Üst", odd: 1.81, rule: "OU_25_U", primary: false }
    ]
  },

  // ==================== SERIE A ====================
  {
    id: 13,
    league: "Serie A",
    leagueKey: "seriea",
    country: "İtalya",
    time: "17:00",
    home: "AC Monza",
    away: "Como 1907",
    aliasesHome: ["monza", "ac monza"],
    aliasesAway: ["como", "como 1907"],
    standings: "Como 5. (29p, 23A/10Y, +13) — Monza 14. (10p, 20A/29Y)",
    injuries: "Como: Kean, Milla eksik ama Baturina döndü; 13 maçta 9 galibiyetle müthiş formda.",
    trap: false,
    odds: {
      ms: { "1": 5.51, "0": 4.40, "2": 1.31 },
      cs: { "1-0": 2.37, "1-2": 1.06 },
      ou: { "2.5A": 2.29, "2.5Ü": 1.36, "3.5Ü": 2.07 },
      kg: { "Var": 1.52, "Yok": 1.95 },
      iy: { "1": 5.41, "0": 2.46, "2": 1.72, "0.5Ü": 1.13, "1.5Ü": 1.98 },
      handikap: { "H(1:0) 2": 1.93, "H(2:0) 2": 3.42 },
      combo: { "2&1.5Ü": 1.48, "2&2.5Ü": 1.78, "2&KGVar": 2.53 },
      teamGoals: { "Ev 0.5Ü": 1.36, "Dep 1.5Ü": 1.31 },
      iyms: { "2/2": 1.83, "0/2": 4.21 },
      korner: { "8.5Ü": 1.53, "9.5Ü": 1.93 },
      kart: { "2.5Ü": 1.42, "EnÇok:1": 1.55 }
    },
    picks: [
      { label: "MS 2 ve 1.5 Üst", odd: 1.48, rule: "MS2_15U", primary: true },
      { label: "Dep 1.5 Üst", odd: 1.31, rule: "DEP_15_U", primary: false },
      { label: "En Çok Kart: 1", odd: 1.55, rule: "EN_COK_KART_1", primary: false }
    ]
  },
  {
    id: 14,
    league: "Serie A",
    leagueKey: "seriea",
    country: "İtalya",
    time: "20:00",
    home: "Frosinone",
    away: "Inter",
    aliasesHome: ["frosinone"],
    aliasesAway: ["inter", "inter milan", "fc internazionale"],
    standings: "Inter 3. (32p, 36A/17Y) — Frosinone 6. (23p, 28A/20Y)",
    injuries: "Serie A'nın en tempolu ve en gollü 2 takımı. Lautaro & Thuram hücumda hazır.",
    trap: false,
    odds: {
      ms: { "1": 4.88, "0": 4.88, "2": 1.31 },
      cs: { "1-0": 2.36 },
      ou: { "2.5A": 3.65, "2.5Ü": 1.12, "3.5Ü": 1.46 },
      kg: { "Var": 1.23, "Yok": 2.78 },
      iy: { "1": 4.61, "0": 2.82, "2": 1.67, "1.5Ü": 1.56 },
      handikap: { "H(1:0) 2": 1.81, "H(2:0) 2": 2.96 },
      combo: { "2&1.5Ü": 1.38, "2&2.5Ü": 1.53, "2&KGVar": 1.98 },
      teamGoals: { "Ev 0.5Ü": 1.15, "Dep 1.5Ü": 1.14 },
      iyms: { "2/2": 1.80, "0/2": 4.70 },
      korner: { "8.5Ü": 1.18, "9.5Ü": 1.38 },
      kart: { "2.5Ü": 1.28, "3.5Ü": 1.82 }
    },
    picks: [
      { label: "MS 2 ve 2.5 Üst", odd: 1.53, rule: "MS2_25U", primary: true },
      { label: "MS 2 ve KG Var", odd: 1.98, rule: "MS2_KGVAR", primary: false },
      { label: "3.5 Üst", odd: 1.46, rule: "OU_35_U", primary: false }
    ]
  },
  {
    id: 15,
    league: "Serie A",
    leagueKey: "seriea",
    country: "İtalya",
    time: "22:45",
    home: "Napoli",
    away: "Lecce",
    aliasesHome: ["napoli", "ssc napoli"],
    aliasesAway: ["lecce", "us lecce"],
    standings: "Napoli 8. (19p) — Lecce 15. (10p, 13A/27Y)",
    injuries: "Napoli: Buongiorno, Lobotka, Meret yok, De Bruyne şüpheli. Lecce: 5 kesin eksik (Ilic, Kaba, Pierotti, Oliveira, Veiga).",
    trap: false,
    odds: {
      ms: { "1": 1.21, "0": 4.95, "2": 6.77 },
      cs: { "0-2": 2.74 },
      ou: { "2.5A": 2.41, "2.5Ü": 1.32, "3.5Ü": 1.97 },
      kg: { "Var": 1.57, "Yok": 1.88 },
      iy: { "1": 1.60, "0": 2.59, "2": 6.24, "0.5Ü": 1.10, "1.5Ü": 1.90 },
      handikap: { "H(0:1) 1": 1.71, "H(0:2) 1": 2.89 },
      combo: { "1&1.5Ü": 1.36, "1&2.5Ü": 1.62, "1&KGYok": 2.28 },
      teamGoals: { "Ev 1.5Ü": 1.23, "Dep 0.5Ü": 1.43 },
      iyms: { "1/1": 1.65, "0/1": 4.08 },
      korner: { "8.5Ü": 1.28, "9.5Ü": 1.53 },
      kart: { "1.5Ü": 1.26, "EnÇok:2": 1.48 }
    },
    picks: [
      { label: "MS 1 ve 1.5 Üst", odd: 1.36, rule: "MS1_15U", primary: true },
      { label: "H(0:1) MS 1", odd: 1.71, rule: "H_01_1", primary: false },
      { label: "En Çok Kart: 2", odd: 1.48, rule: "EN_COK_KART_2", primary: false }
    ]
  },

  // ==================== LALIGA ====================
  {
    id: 16,
    league: "LaLiga",
    leagueKey: "laliga",
    country: "İspanya",
    time: "16:00",
    home: "Racing Santander",
    away: "Deportivo La Coruña",
    aliasesHome: ["racing santander", "santander", "real racing club", "racing club"],
    aliasesAway: ["deportivo", "deportivo la coruna", "deportivo de la coruna"],
    standings: "Racing 7-8. (20p, 3 maçtır kazanıyor) — Deportivo 13. (15p, son 10 maçta 1G)",
    injuries: "Racing: 12 gollü Zabiri iyileşti ve oynuyor! Racing son 5 H2H maçının 5'ini kazandı.",
    trap: false,
    featured: "DEĞERLİ ORAN",
    odds: {
      ms: { "1": 2.09, "0": 3.34, "2": 2.55 },
      cs: { "1-0": 1.28, "1-2": 1.16, "0-2": 1.43 },
      ou: { "2.5A": 2.29, "2.5Ü": 1.36, "3.5Ü": 2.03 },
      kg: { "Var": 1.31, "Yok": 2.45 },
      iy: { "1": 2.54, "0": 2.26, "2": 2.98, "0.5Ü": 1.14, "1.5Ü": 1.99 },
      handikap: { "H(0:1) 1": 3.67, "H(1:0) 1": 1.26 },
      combo: { "1&1.5Ü": 2.39, "1&2.5Ü": 2.82, "1&KGVar": 3.42 },
      teamGoals: { "Ev 1.5Ü": 1.66, "Dep 0.5Ü": 1.09 },
      iyms: { "1/1": 3.21, "0/1": 5.83 },
      korner: { "8.5Ü": 1.17, "9.5Ü": 1.36 },
      kart: { "4.5Ü": 1.43 }
    },
    picks: [
      { label: "MS 1", odd: 2.09, rule: "MS_1", primary: true },
      { label: "ÇŞ 1-0", odd: 1.28, rule: "CS_10", primary: false },
      { label: "9.5 Korner Üst", odd: 1.36, rule: "KORNER_95_U", primary: false }
    ]
  },
  {
    id: 17,
    league: "LaLiga",
    leagueKey: "laliga",
    country: "İspanya",
    time: "18:15",
    home: "Rayo Vallecano",
    away: "Levante",
    aliasesHome: ["rayo vallecano", "vallecano"],
    aliasesAway: ["levante", "levante ud"],
    standings: "Rayo Vallecano 14. (15p) — Levante alt sıralarda (son maç 3-1 yenildi)",
    injuries: "Rayo iç sahada Jorge De Frutos önderliğinde etkili.",
    trap: false,
    odds: {
      ms: { "1": 1.62, "0": 3.49, "2": 3.78 },
      cs: { "1-0": 1.11, "1-2": 1.14, "0-2": 1.78 },
      ou: { "1.5Ü": 1.08, "2.5A": 1.99, "2.5Ü": 1.50, "3.5Ü": 2.38 },
      kg: { "Var": 1.49, "Yok": 2.01 },
      iy: { "1": 2.10, "0": 2.20, "2": 4.15, "0.5Ü": 1.18 },
      handikap: { "H(0:1) 1": 2.65 },
      combo: { "1&1.5Ü": 1.89, "1&2.5Ü": 2.32, "1&KGVar": 3.09 },
      teamGoals: { "Ev 1.5Ü": 1.55, "Dep 0.5Ü": 1.27 },
      iyms: { "1/1": 2.38, "0/1": 4.65 },
      korner: { "8.5Ü": 1.29, "9.5Ü": 1.56 },
      kart: { "4.5Ü": 1.48 }
    },
    picks: [
      { label: "MS 1", odd: 1.62, rule: "MS_1", primary: true },
      { label: "Ev 1.5 Üst", odd: 1.55, rule: "EV_15_U", primary: false },
      { label: "4.5 Kart Üst", odd: 1.48, rule: "KART_45_U", primary: false }
    ]
  },
  {
    id: 18,
    league: "LaLiga",
    leagueKey: "laliga",
    country: "İspanya",
    time: "20:30",
    home: "Villarreal",
    away: "Real Sociedad",
    aliasesHome: ["villarreal", "villarreal cf"],
    aliasesAway: ["real sociedad", "r. sociedad", "r sociedad", "sociedad"],
    standings: "Real Sociedad 6. (22p) — Villarreal 10. (18p)",
    injuries: "Villarreal: Akhomach, Diatta, Saliba yok. Sociedad: Barrenetxea, Herrera, Odriozola, Oskarsson yok.",
    trap: false,
    odds: {
      ms: { "1": 1.75, "0": 3.66, "2": 3.06 },
      cs: { "1-0": 1.19, "1-2": 1.13, "0-2": 1.65 },
      ou: { "2.5A": 2.63, "2.5Ü": 1.27, "3.5Ü": 1.80 },
      kg: { "Var": 1.27, "Yok": 2.62 },
      iy: { "1": 2.18, "0": 2.39, "2": 3.39, "0.5Ü": 1.10, "1.5Ü": 1.83 },
      handikap: { "H(0:1) 1": 2.82 },
      combo: { "1&1.5Ü": 1.93, "1&2.5Ü": 2.24, "1&KGVar": 2.75 },
      teamGoals: { "Ev 1.5Ü": 1.43, "Dep 0.5Ü": 1.11 },
      iyms: { "1/1": 2.58, "0/1": 5.29 },
      korner: { "8.5Ü": 1.18, "9.5Ü": 1.37 },
      kart: { "3.5Ü": 1.27, "EnÇok:2": 1.56 }
    },
    picks: [
      { label: "2.5 Üst", odd: 1.27, rule: "OU_25_U", primary: true },
      { label: "9.5 Korner Üst", odd: 1.37, rule: "KORNER_95_U", primary: false },
      { label: "3.5 Üst", odd: 1.80, rule: "OU_35_U", primary: false }
    ]
  },
  {
    id: 19,
    league: "LaLiga",
    leagueKey: "laliga",
    country: "İspanya",
    time: "23:00",
    home: "Barcelona",
    away: "Celta Vigo",
    aliasesHome: ["barcelona", "fc barcelona"],
    aliasesAway: ["celta", "celta vigo", "rc celta"],
    standings: "Barcelona LİDER (+41 averaj!) — Celta 15. (13p)",
    injuries: "Barcelona: Lamine Yamal, De Jong, Christensen sakat; Fermín López döndü.",
    trap: false,
    odds: {
      ms: { "1": 1.06, "0": 7.24, "2": 11.75 },
      cs: { "0-2": 4.14 },
      ou: { "2.5A": 3.06, "2.5Ü": 1.19, "3.5Ü": 1.64 },
      kg: { "Var": 1.65, "Yok": 1.76 },
      iy: { "1": 1.36, "0": 3.11, "2": 8.98, "1.5Ü": 1.67 },
      handikap: { "H(0:1) 1": 1.33, "H(0:2) 1": 1.96 },
      combo: { "1&1.5Ü": 1.13, "1&2.5Ü": 1.30, "1&KGYok": 1.91 },
      teamGoals: { "Ev 1.5Ü": 1.08, "Dep 0.5Ü": 1.58 },
      iyms: { "1/1": 1.35, "0/1": 4.04 },
      korner: { "8.5Ü": 1.33, "9.5Ü": 1.60 },
      kart: { "2.5Ü": 1.24, "EnÇok:2": 1.39 }
    },
    picks: [
      { label: "H(0:1) MS 1", odd: 1.33, rule: "H_01_1", primary: true },
      { label: "İY/MS 1/1", odd: 1.35, rule: "IYMS_11", primary: false },
      { label: "En Çok Kart: 2", odd: 1.39, rule: "EN_COK_KART_2", primary: false }
    ]
  },

  // ==================== LIGA PORTUGAL ====================
  {
    id: 20,
    league: "Liga Portugal",
    leagueKey: "portugal",
    country: "Portekiz",
    time: "18:30",
    home: "Nacional",
    away: "Benfica",
    aliasesHome: ["nacional", "cd nacional", "n. madeira", "nacional da madeira"],
    aliasesAway: ["benfica", "sl benfica"],
    standings: "Benfica 2. (31p, +24) — Nacional 12. (13p)",
    injuries: "Benfica: Jhon Durán yok, Pavlidis sahada. MS 2 kapalı, handikap/İY-MS açık!",
    trap: false,
    odds: {
      ms: { "1": 13.20, "0": 7.15, "2": null },
      cs: { "1-0": 4.26 },
      ou: { "2.5A": 2.61, "2.5Ü": 1.27, "3.5Ü": 1.85 },
      kg: { "Var": 1.89, "Yok": 1.56 },
      iy: { "1": 10.10, "0": 2.97, "2": 1.36, "1.5Ü": 1.80 },
      handikap: { "H(1:0) 2": 1.34, "H(2:0) 2": 2.02 },
      combo: { "2&1.5Ü": 1.14, "2&2.5Ü": 1.37, "2&KGYok": 1.71 },
      teamGoals: { "Ev 0.5A": 1.65, "Dep 1.5Ü": 1.12 },
      iyms: { "2/2": 1.35, "0/2": 3.86 },
      korner: { "8.5Ü": 1.17, "9.5Ü": 1.36 },
      kart: null
    },
    picks: [
      { label: "H(1:0) MS 2", odd: 1.34, rule: "H_10_2", primary: true },
      { label: "İY/MS 2/2", odd: 1.35, rule: "IYMS_22", primary: false },
      { label: "MS 2 ve KG Yok", odd: 1.71, rule: "MS2_KGYOK", primary: false }
    ]
  },
  {
    id: 21,
    league: "Liga Portugal",
    leagueKey: "portugal",
    country: "Portekiz",
    time: "21:00",
    home: "Santa Clara",
    away: "FC Porto",
    aliasesHome: ["santa clara"],
    aliasesAway: ["porto", "fc porto"],
    standings: "Porto LİDER (12'de 12 galibiyet, 36p, +24!) — Santa Clara 4. (24p)",
    injuries: "Porto tam kadroya yakın ve ligde puan kaybı yok.",
    trap: false,
    odds: {
      ms: { "1": 6.96, "0": 4.03, "2": 1.28 },
      cs: { "1-0": 2.46, "1-2": 1.09 },
      ou: { "1.5Ü": 1.20, "2.5A": 1.61, "2.5Ü": 1.82, "3.5Ü": 3.28 },
      kg: { "Var": 2.09, "Yok": 1.44 },
      iy: { "1": 7.10, "0": 2.16, "2": 1.77, "0.5Ü": 1.25 },
      handikap: { "H(1:0) 2": 2.01 },
      combo: { "2&1.5Ü": 1.61, "2&2.5Ü": 2.17, "2&KGYok": 1.89 },
      teamGoals: { "Ev 0.5A": 1.64, "Dep 1.5Ü": 1.51 },
      iyms: { "2/2": 1.82, "0/2": 3.73 },
      korner: { "8.5Ü": 1.53, "9.5Ü": 1.93 },
      kart: null
    },
    picks: [
      { label: "MS 2", odd: 1.28, rule: "MS_2", primary: true },
      { label: "MS 2 ve 1.5 Üst", odd: 1.61, rule: "MS2_15U", primary: false },
      { label: "MS 2 ve KG Yok", odd: 1.89, rule: "MS2_KGYOK", primary: false }
    ]
  },
  {
    id: 22,
    league: "Liga Portugal",
    leagueKey: "portugal",
    country: "Portekiz",
    time: "23:30",
    home: "Braga",
    away: "FC Arouca",
    aliasesHome: ["braga", "sc braga"],
    aliasesAway: ["arouca", "fc arouca"],
    standings: "Arouca 6. (21p, +5) — Braga 8. (18p, +2)",
    injuries: "Braga'da Vitor Carvalho sakat, Travassos cezalı. Arouca puan tablosunda üstünde!",
    trap: true,
    featured: "TUZAK ORAN",
    odds: {
      ms: { "1": 1.38, "0": 3.78, "2": 5.54 },
      cs: { "1-2": 1.11, "0-2": 2.18 },
      ou: { "1.5Ü": 1.16, "2.5A": 1.69, "2.5Ü": 1.73, "3.5Ü": 3.03 },
      kg: { "Var": 1.84, "Yok": 1.59 },
      iy: { "1": 1.87, "0": 2.14, "2": 5.83, "0.5Ü": 1.23 },
      handikap: { "H(0:1) 1": 2.20, "H(0:1) 2": 2.17 },
      combo: { "1&1.5Ü": 1.70, "1&KGYok": 2.19 },
      teamGoals: { "Ev 1.5Ü": 1.55, "Dep 0.5Ü": 1.57 },
      iyms: { "1/1": 1.99, "0/1": 3.97 },
      korner: { "8.5Ü": 1.44, "9.5Ü": 1.80 },
      kart: null
    },
    picks: [
      { label: "Dep 0.5 Üst", odd: 1.57, rule: "DEP_05_U", primary: true },
      { label: "KG Var", odd: 1.84, rule: "KG_VAR", primary: false },
      { label: "ÇŞ 0-2 (Sürpriz)", odd: 2.18, rule: "CS_02", primary: false }
    ]
  },

  // ==================== DÜNYA LİGLERİ (ALMANYA, HOLLANDA, AVUSTURYA, SUUDİ) ====================
  {
    id: 30,
    league: "Almanya 2. Bundesliga",
    leagueKey: "dunya",
    country: "Almanya",
    time: "15:00",
    home: "Kaiserslautern",
    away: "Greuther Fürth",
    aliasesHome: ["kaiserslautern", "1. fc kaiserslautern"],
    aliasesAway: ["greuther furth", "greuther fürth", "spvgg greuther furth"],
    standings: "Almanya 2. Bundesliga — İç sahada tempolu Kaiserslautern",
    injuries: "Kaiserslautern evinde baskılı oynuyor; Fürth savunmada açık veriyor.",
    trap: false,
    odds: {
      ms: { "1": 1.72, "0": 3.34, "2": 3.48 },
      cs: null,
      ou: { "2.5Ü": 1.53 },
      kg: { "Var": 1.48 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "MS 1", odd: 1.72, rule: "MS_1", primary: true },
      { label: "KG Var", odd: 1.48, rule: "KG_VAR", primary: false },
      { label: "2.5 Üst", odd: 1.53, rule: "OU_25_U", primary: false }
    ]
  },
  {
    id: 31,
    league: "Suudi Arabistan Pro Lig",
    leagueKey: "dunya",
    country: "Suudi Arabistan",
    time: "15:15",
    home: "Al Fayha",
    away: "Al Fateh",
    aliasesHome: ["al fayha", "al-fayha"],
    aliasesAway: ["al fateh", "al-fateh"],
    standings: "Suudi Arabistan Pro Lig — Dengeli ve gollü eşleşme",
    injuries: "İki takım da hücumda üretken, savunmada kolay gol yiyor.",
    trap: false,
    odds: {
      ms: { "1": 2.15, "0": 3.04, "2": 2.38 },
      cs: null,
      ou: { "2.5Ü": 1.52 },
      kg: { "Var": 1.42 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "KG Var", odd: 1.42, rule: "KG_VAR", primary: true },
      { label: "2.5 Üst", odd: 1.52, rule: "OU_25_U", primary: false }
    ]
  },
  {
    id: 32,
    league: "Almanya Bundesliga",
    leagueKey: "dunya",
    country: "Almanya",
    time: "17:30",
    home: "B. Leverkusen",
    away: "M'gladbach",
    aliasesHome: ["b. leverkusen", "bayer leverkusen", "leverkusen"],
    aliasesAway: ["m'gladbach", "monchengladbach", "borussia monchengladbach", "gladbach"],
    standings: "Almanya Bundesliga — Leverkusen iç sahada çok ağır favori",
    injuries: "Leverkusen yüksek hücum temposuyla maçı erken koparmaya yakın.",
    trap: false,
    odds: {
      ms: { "1": 1.21, "0": 5.43, "2": 6.48 },
      cs: null,
      ou: { "2.5Ü": 1.17 },
      kg: { "Var": 1.38 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "KG Var", odd: 1.38, rule: "KG_VAR", primary: true },
      { label: "MS 1", odd: 1.21, rule: "MS_1", primary: false },
      { label: "2.5 Üst", odd: 1.17, rule: "OU_25_U", primary: false }
    ]
  },
  {
    id: 33,
    league: "Almanya Bundesliga",
    leagueKey: "dunya",
    country: "Almanya",
    time: "17:30",
    home: "Leipzig",
    away: "Mainz",
    aliasesHome: ["leipzig", "rb leipzig"],
    aliasesAway: ["mainz", "mainz 05", "1. fsv mainz 05"],
    standings: "Almanya Bundesliga — Leipzig evinde net favori",
    injuries: "Leipzig hücum kalitesiyle iç sahada rahat skor üretiyor.",
    trap: false,
    odds: {
      ms: { "1": 1.37, "0": 4.36, "2": 4.70 },
      cs: null,
      ou: { "2.5Ü": 1.23 },
      kg: { "Var": 1.34 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "MS 1", odd: 1.37, rule: "MS_1", primary: true },
      { label: "KG Var", odd: 1.34, rule: "KG_VAR", primary: false },
      { label: "2.5 Üst", odd: 1.23, rule: "OU_25_U", primary: false }
    ]
  },
  {
    id: 34,
    league: "Almanya Bundesliga",
    leagueKey: "dunya",
    country: "Almanya",
    time: "17:30",
    home: "Freiburg",
    away: "Hoffenheim",
    aliasesHome: ["freiburg", "sc freiburg"],
    aliasesAway: ["hoffenheim", "tsg hoffenheim"],
    standings: "Almanya Bundesliga — İç saha disiplini yüksek Freiburg",
    injuries: "Hoffenheim deplasmanda çok açık oynuyor, Freiburg değerlendirir.",
    trap: false,
    odds: {
      ms: { "1": 1.61, "0": 3.63, "2": 3.63 },
      cs: null,
      ou: { "2.5Ü": 1.37 },
      kg: { "Var": 1.38 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "MS 1", odd: 1.61, rule: "MS_1", primary: true },
      { label: "2.5 Üst", odd: 1.37, rule: "OU_25_U", primary: false },
      { label: "KG Var", odd: 1.38, rule: "KG_VAR", primary: false }
    ]
  },
  {
    id: 35,
    league: "Almanya Bundesliga",
    leagueKey: "dunya",
    country: "Almanya",
    time: "17:30",
    home: "Augsburg",
    away: "Köln",
    aliasesHome: ["augsburg", "fc augsburg"],
    aliasesAway: ["koln", "köln", "1. fc koln", "fc cologne"],
    standings: "Almanya Bundesliga — Açık ve gollü geçmeye aday maç",
    injuries: "İki takımın da savunma zaafları yüksek, karşılıklı gol öne çıkıyor.",
    trap: false,
    odds: {
      ms: { "1": 1.78, "0": 3.60, "2": 3.03 },
      cs: null,
      ou: { "2.5Ü": 1.29 },
      kg: { "Var": 1.28 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "KG Var", odd: 1.28, rule: "KG_VAR", primary: true },
      { label: "2.5 Üst", odd: 1.29, rule: "OU_25_U", primary: false }
    ]
  },
  {
    id: 36,
    league: "Hollanda Eredivisie",
    leagueKey: "dunya",
    country: "Hollanda",
    time: "18:30",
    home: "Willem II",
    away: "Feyenoord",
    aliasesHome: ["willem ii", "willem"],
    aliasesAway: ["feyenoord"],
    standings: "Hollanda Eredivisie — Feyenoord çok ağır favori",
    injuries: "Düz MS 2 oranı çok düşük (1.10); Feyenoord'un temposuyla 2.5 üst ideal.",
    trap: false,
    odds: {
      ms: { "1": 10.05, "0": 6.25, "2": 1.10 },
      cs: null,
      ou: { "2.5Ü": 1.26 },
      kg: { "Var": 1.69 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "2.5 Üst", odd: 1.26, rule: "OU_25_U", primary: true }
    ]
  },
  {
    id: 37,
    league: "Avusturya Bundesliga",
    leagueKey: "dunya",
    country: "Avusturya",
    time: "19:00",
    home: "Hartberg",
    away: "Grazer AK",
    aliasesHome: ["hartberg", "tsv hartberg"],
    aliasesAway: ["grazer ak", "gak", "grazer"],
    standings: "Avusturya Bundesliga — Hartberg evinde güçlü favori",
    injuries: "Hartberg kendi sahasında net üstünlük kuruyor.",
    trap: false,
    odds: {
      ms: { "1": 1.57, "0": 3.64, "2": 3.85 },
      cs: null,
      ou: { "2.5Ü": 1.43 },
      kg: { "Var": 1.44 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "MS 1", odd: 1.57, rule: "MS_1", primary: true },
      { label: "2.5 Üst", odd: 1.43, rule: "OU_25_U", primary: false }
    ]
  },
  {
    id: 38,
    league: "Almanya Bundesliga",
    leagueKey: "dunya",
    country: "Almanya",
    time: "20:30",
    home: "E. Frankfurt",
    away: "Werder Bremen",
    aliasesHome: ["e. frankfurt", "eintracht frankfurt", "frankfurt"],
    aliasesAway: ["werder bremen", "bremen"],
    standings: "Almanya Bundesliga — Akşamın en gollü maç adaylarından",
    injuries: "İki takım da hücum ağırlıklı oynuyor, yüksek tempo beklenir.",
    trap: false,
    odds: {
      ms: { "1": 1.87, "0": 3.52, "2": 2.84 },
      cs: null,
      ou: { "2.5Ü": 1.29 },
      kg: { "Var": 1.28 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "KG Var", odd: 1.28, rule: "KG_VAR", primary: true },
      { label: "2.5 Üst", odd: 1.29, rule: "OU_25_U", primary: false },
      { label: "MS 1", odd: 1.87, rule: "MS_1", primary: false }
    ]
  },
  {
    id: 39,
    league: "Hollanda Eredivisie",
    leagueKey: "dunya",
    country: "Hollanda",
    time: "20:45",
    home: "S. Rotterdam",
    away: "NEC Nijmegen",
    aliasesHome: ["s. rotterdam", "sparta rotterdam"],
    aliasesAway: ["nec nijmegen", "nijmegen", "nec"],
    standings: "Hollanda Eredivisie — Yüksek gol beklentisi",
    injuries: "Hollanda liginde karşılıklı hücum temposu çok yüksek iki ekip.",
    trap: false,
    odds: {
      ms: { "1": 2.61, "0": 3.63, "2": 1.94 },
      cs: null,
      ou: { "2.5Ü": 1.23 },
      kg: { "Var": 1.22 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "2.5 Üst", odd: 1.23, rule: "OU_25_U", primary: true },
      { label: "KG Var", odd: 1.22, rule: "KG_VAR", primary: false }
    ]
  },
  {
    id: 40,
    league: "Avusturya Bundesliga",
    leagueKey: "dunya",
    country: "Avusturya",
    time: "21:30",
    home: "Rapid Wien",
    away: "LASK",
    aliasesHome: ["rapid wien", "sk rapid", "rapid vienna"],
    aliasesAway: ["lask", "lask linz"],
    standings: "Avusturya Bundesliga — Viyana'da derbi havasında maç",
    injuries: "Rapid Wien iç saha atmosferiyle bir adım önde; gollü maç bekleniyor.",
    trap: false,
    odds: {
      ms: { "1": 1.72, "0": 3.63, "2": 3.18 },
      cs: null,
      ou: { "2.5Ü": 1.32 },
      kg: { "Var": 1.31 },
      iy: null, handikap: null, combo: null, teamGoals: null, iyms: null, korner: null, kart: null
    },
    picks: [
      { label: "MS 1", odd: 1.72, rule: "MS_1", primary: true },
      { label: "2.5 Üst", odd: 1.32, rule: "OU_25_U", primary: false },
      { label: "KG Var", odd: 1.31, rule: "KG_VAR", primary: false }
    ]
  }
];

window.PRESET_COUPONS = [
  {
    id: "banko",
    name: "Süper Banko (+) Kuponu",
    legs: [
      { matchId: 25, label: "MS 2 ve 1.5 Üst", odd: 1.68, rule: "MS2_15U" },
      { matchId: 13, label: "MS 2 ve 1.5 Üst", odd: 1.48, rule: "MS2_15U" },
      { matchId: 20, label: "H(1:0) MS 2", odd: 1.34, rule: "H_10_2" },
      { matchId: 24, label: "Ev 1.5 Üst", odd: 1.50, rule: "EV_15_U" },
      { matchId: 9,  label: "MS 1 ve 1.5 Üst", odd: 1.32, rule: "MS1_15U" }
    ]
  },
  {
    id: "degerli",
    name: "Yüksek Değer (+) Kuponu",
    legs: [
      { matchId: 25, label: "MS 2 ve 2.5 Üst", odd: 1.98, rule: "MS2_25U" },
      { matchId: 8,  label: "MS 1 ve KG Yok", odd: 1.96, rule: "MS1_KGYOK" },
      { matchId: 14, label: "MS 2 ve KG Var", odd: 1.98, rule: "MS2_KGVAR" },
      { matchId: 22, label: "Dep 0.5 Üst", odd: 1.57, rule: "DEP_05_U" },
      { matchId: 16, label: "ÇŞ 1-0", odd: 1.28, rule: "CS_10" }
    ]
  },
  {
    id: "korner_kart",
    name: "Korner & Kart Özel Kuponu",
    legs: [
      { matchId: 1,  label: "4.5 Kart Üst", odd: 1.41, rule: "KART_45_U" },
      { matchId: 2,  label: "En Çok Kart: 2", odd: 1.48, rule: "EN_COK_KART_2" },
      { matchId: 13, label: "En Çok Kart: 1", odd: 1.55, rule: "EN_COK_KART_1" },
      { matchId: 16, label: "9.5 Korner Üst", odd: 1.36, rule: "KORNER_95_U" },
      { matchId: 3,  label: "8.5 Korner Üst", odd: 1.20, rule: "KORNER_85_U" }
    ]
  },
  {
    id: "surpriz",
    name: "Değerli MS Kuponu",
    legs: [
      { matchId: 6,  label: "MS 2", odd: 2.10, rule: "MS_2" },
      { matchId: 16, label: "MS 1", odd: 2.09, rule: "MS_1" },
      { matchId: 27, label: "MS 2", odd: 2.08, rule: "MS_2" }
    ]
  }
];
