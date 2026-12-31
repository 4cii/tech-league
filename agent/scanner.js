const norm = (s) => String(s || "").toLowerCase().replace(/\s+/g, " ");

const hit = (...patterns) => (t) => {
  for (const p of patterns) {
    const m = t.match(p);
    if (m) return m[0];
  }
  return null;
};

// Seperti hit(), tapi mengabaikan kecocokan yang didahului kata negasi
// dalam kalimat yang sama ("tidak pernah meminta biaya ...", "jangan transfer ...").
const NEGASI = /(tidak\s+pernah|tidak\s+akan|tidak\s+(meminta|memungut|dipungut|memerlukan|butuh)|tak\s+pernah|jangan|bukan|waspada\s+terhadap)/;
const hitUnlessNegated = (...patterns) => (t) => {
  for (const p of patterns) {
    const re = new RegExp(p.source, "g");
    let m;
    while ((m = re.exec(t))) {
      const sentenceStart = Math.max(
        t.lastIndexOf(".", m.index),
        t.lastIndexOf("!", m.index),
        t.lastIndexOf("?", m.index)
      );
      const from = Math.max(sentenceStart + 1, m.index - 80);
      if (!NEGASI.test(t.slice(from, m.index))) return m[0];
    }
  }
  return null;
};

// Cari nominal terbesar per bulan (Rp..., "8 juta", "/hari" dikali 26)
function maxMonthly(t) {
  let max = 0;
  let m;
  const reRp = /\brp\.?\s*(\d[\d.,]*)(\s*(?:\/|per\s*)\s*(hari|bulan|jam))?/g;
  while ((m = reRp.exec(t))) {
    const num = parseInt(m[1].replace(/[^\d]/g, ""), 10);
    if (!num) continue;
    const monthly = m[3] === "hari" ? num * 26 : m[3] === "jam" ? num * 160 : num;
    max = Math.max(max, monthly);
  }
  const reJuta = /(\d+(?:[.,]\d+)?)\s*(?:juta|jt)\b/g;
  while ((m = reJuta.exec(t))) {
    max = Math.max(max, parseFloat(m[1].replace(",", ".")) * 1000000);
  }
  return max;
}

const FRESH_CONTEXT =
  /tanpa\s+pengalaman|fresh\s*graduate|lulusan\s+baru|\bmagang\b|pemula|pelajar|siswa|mahasiswa|dari\s+(rumah|hp)|\bcukup\b|santai|part[-\s]?time/;

const RULES = [
  {
    flag: "minta_biaya", weight: 40,
    detail: "Meminta pelamar membayar sesuatu (biaya, deposit, atau transfer)",
    advice: "Perusahaan resmi tidak memungut biaya dari pelamar. Jangan transfer uang apa pun.",
    test: hitUnlessNegated(
      /biaya\s+(pendaftaran|administrasi|registrasi|seragam|training|pelatihan|aktivasi|visa|id card)/,
      /uang\s+(pendaftaran|seragam|jaminan|administrasi|muka)/,
      /\bwajib\s+(transfer|bayar|membayar|membeli|setor)/,
      /\btransfer\s+(biaya|uang|dana)/,
      /\b(segera|harap|silakan|silahkan)\s+(transfer|bayar)/,
      /\bdeposit\b/
    ),
  },
  {
    flag: "minta_otp_pin", weight: 50,
    detail: "Meminta kode OTP, PIN, atau password",
    advice: "Kode OTP, PIN, dan password tidak pernah dibutuhkan untuk melamar kerja. Jangan berikan.",
    test: hitUnlessNegated(/\botp\b/, /kode\s+(otp|verifikasi)/, /\bpin\s+(atm|akun|anda)/, /\b(password|kata sandi)\b/),
  },
  {
    flag: "minta_data_pribadi", weight: 25,
    detail: "Meminta KTP, selfie KTP, atau nomor rekening di tahap awal",
    advice: "Berikan data pribadi hanya setelah wawancara resmi dan identitas perusahaan terverifikasi.",
    test: hit(
      /(foto|scan|fotokopi|kirim|upload)\s+(ktp|kartu keluarga|kk|selfie)/,
      /selfie\s+(dengan|memegang|sambil)/,
      /nomor\s+rekening|no\.?\s*rekening|kartu\s+atm|data\s+rekening/
    ),
  },
  {
    flag: "tanpa_seleksi", weight: 25,
    detail: "Menjanjikan diterima tanpa proses seleksi",
    advice: "Pekerjaan resmi selalu melalui seleksi atau wawancara.",
    test: hit(/tanpa\s+(interview|wawancara|seleksi|tes)\b/, /langsung\s+(diterima|kerja|lolos)/, /pasti\s+diterima/),
  },
  {
    flag: "gaji_tidak_wajar", weight: 25,
    detail: "Gaji terlalu tinggi untuk pelamar tanpa pengalaman",
    advice: "Bandingkan gaji dengan standar upah di daerahmu (UMK). Tawaran yang terlalu bagus biasanya jebakan.",
    test: (t) => {
      const max = maxMonthly(t);
      if (max >= 8000000 && FRESH_CONTEXT.test(t)) return `±${(max / 1000000).toFixed(1)} juta/bulan`;
      return null;
    },
  },
  {
    flag: "penghasilan_instan", weight: 30,
    detail: "Penghasilan mingguan/harian besar dengan jam kerja sangat singkat",
    advice: "Penghasilan besar dengan kerja hanya beberapa jam sehari hampir selalu jebakan.",
    test: (t) => {
      const income = t.match(/(rp\.?\s*\d[\d.,]*|\d+(?:[.,]\d+)?\s*(?:juta|jt))\s*(?:\/|per\s*)\s*(minggu|pekan|hari)/);
      const short = t.match(/(cukup\s+)?\d+\s*jam\s+(sehari|per\s*hari|\/\s*hari)|hanya\s+\d+\s*jam|kerja\s+(santai|dari\s+hp)/);
      return income && short ? `${income[0]} + ${short[0]}` : null;
    },
  },
  {
    flag: "desakan_waktu", weight: 15,
    detail: "Menekan pelamar untuk buru-buru",
    advice: "Desakan waktu adalah taktik umum penipuan. Luangkan waktu untuk memeriksa.",
    test: hit(
      /daftar\s+hari\s+ini/,
      /(ditutup|terakhir|berakhir)\s+hari\s+ini/,
      /hari\s+ini\s+(terakhir|ditutup)/,
      /kuota\s+(terbatas|tinggal)/,
      /buruan|jangan\s+sampai\s+(terlewat|kehabisan)/
    ),
  },
  {
    flag: "skema_berjenjang", weight: 35,
    detail: "Ciri skema MLM atau berjenjang (rekrut anggota, beli paket)",
    advice: "Pekerjaan yang meminta kamu membeli paket atau merekrut orang bukan pekerjaan biasa.",
    test: hit(
      /starter\s*pack/,
      /(merekrut|rekrut|ajak)\s+(anggota|member|teman)/,
      /\b(downline|upline)\b/,
      /komisi\s+tanpa\s+batas/,
      /penghasilan\s+(puluhan|ratusan)\s+juta/,
      /passive\s+income/
    ),
  },
  {
    flag: "kerja_klik", weight: 25,
    detail: "Tugas sederhana (like, subscribe, klik) dengan bayaran besar",
    advice: "Tugas like atau subscribe berbayar adalah modus penipuan yang sangat umum.",
    test: hit(
      /like\s+(dan|&|,)\s*(subscribe|follow|share)/,
      /(klik|tonton)\s+(iklan|video)/,
      /tugas\s+(like|klik|subscribe)/,
      /(bayaran|gaji|upah)\s+(langsung\s+)?(cair|masuk)\s+(tiap|setiap)\s+hari/
    ),
  },
  {
    flag: "janji_berlebihan", weight: 20,
    detail: "Janji yang tidak masuk akal (dijamin kembali, tanpa risiko)",
    advice: "Tidak ada pekerjaan yang menjamin uangmu kembali dengan bonus.",
    test: hit(
      /dijamin\s+(kembali|untung|cair|diterima|aman)/,
      /garansi\s+(uang|kembali|diterima)/,
      /tanpa\s+(modal|risiko)/,
      /100\s*%\s*(aman|diterima|cair)/
    ),
  },
  {
    flag: "kontak_mencurigakan", weight: 15,
    detail: "Kontak tidak resmi (email gratisan, Telegram, atau hanya WhatsApp)",
    advice: "Cek apakah perusahaan punya email dan situs resmi dengan domain sendiri.",
    test: (t) => {
      const m = t.match(/@(gmail|yahoo|ymail|hotmail|outlook|rocketmail)\.[a-z.]+/);
      if (m) return m[0];
      if (/\b(telegram|t\.me)\b/.test(t)) return "telegram";
      if (/(whatsapp|wa\.me|\bwa\b)/.test(t) && !/@/.test(t)) return "hanya whatsapp";
      return null;
    },
  },
];

function levelOf(score) {
  if (score >= 60) return "tinggi";
  if (score >= 25) return "sedang";
  return "rendah";
}

function ruleScan(text) {
  const t = norm(text);
  const reasons = [];
  const advice = new Set();
  let total = 0;

  for (const rule of RULES) {
    const found = rule.test(t);
    if (!found) continue;
    total += rule.weight;
    reasons.push({
      layer: "rule",
      flag: rule.flag,
      detail: `${rule.detail} (ditemukan: "${String(found).slice(0, 60)}")`,
    });
    advice.add(rule.advice);
  }

  const riskScore = Math.min(100, total);
  const level = levelOf(riskScore);

  if (level === "tinggi") {
    advice.add("Jangan lanjutkan lamaran sebelum kamu memverifikasi perusahaan lewat situs atau kanal resminya.");
  } else if (level === "rendah") {
    advice.add("Tidak ada ciri umum penipuan yang terdeteksi, tapi tetap verifikasi perusahaan sebelum menyerahkan data pribadi.");
  }

  return { riskScore, level, reasons, advice: [...advice], toolsCalled: ["rule_engine"] };
}

module.exports = { ruleScan };