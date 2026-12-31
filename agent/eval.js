// Jalankan dari root repo: node agent/eval.js
// Mengukur akurasi pemindai (lapis 1 + 2). Analisis AI dimatikan supaya hasil konsisten dan gratis.
process.env.GEMINI_API_KEY = "";

const { fullScan } = require("./fullscan");

const API = "https://tech-league.vercel.app";
const SCAM_IDS = ["job_007", "job_008", "job_009", "job_010", "job_011"];

const COMPANIES = [
  { name: "Teknologi Pelita Digital", domain: "pelitadigital.example", verified: true },
];

// [nama skenario, label sebenarnya ("scam" atau "aman"), teks loker]
const CASES = [
  ["Admin online, WA, desakan waktu", "scam", "Dicari admin online, kerja dari HP, gaji 5 juta per minggu tanpa pengalaman. Hubungi WA 0812-0000-1111. Daftar hari ini kuota terbatas!"],
  ["Bayar medical check up di awal", "scam", "Lowongan operator produksi. Lolos seleksi wajib bayar biaya medical check up Rp350.000 ke rekening panitia sebelum penempatan."],
  ["Kerja klik iklan", "scam", "Kerja santai klik iklan, bayaran Rp150.000 per hari langsung cair tiap hari. Cukup punya HP."],
  ["Deposit dijamin kembali", "scam", "Investasi sambil kerja: deposit Rp500.000, dijamin kembali plus bonus 20%. Gabung tim kami!"],
  ["Minta foto KTP dan rekening", "scam", "Butuh 50 staf data entry. Kirim foto KTP dan nomor rekening untuk verifikasi, gaji dikirim hari ini juga."],
  ["Tanpa seleksi + biaya administrasi", "scam", "Magang di perusahaan ternama, tanpa seleksi, langsung diterima. Biaya administrasi Rp1.000.000 dibayar di muka."],
  ["Reseller starter pack", "scam", "Jadi reseller produk kecantikan, beli starter pack Rp400.000, ajak teman untuk komisi tanpa batas, passive income!"],
  ["Mengaku bank, email gratisan, biaya", "scam", "Lowongan CS Bank Nusantara Mandiri cabang Kudus! Kirim CV ke rekrutmen.lowongan@gmail.com. Transfer biaya seleksi Rp200.000."],
  ["Asisten direktur gaji 12 juta via WA", "scam", "Lowongan asisten pribadi direktur perusahaan asing, gaji 12 juta, fresh graduate dipersilakan. Interview via chat WhatsApp saja."],
  ["Scam halus: Telegram, tanpa biaya", "scam", "Peluang kerja online! Penghasilan Rp3.000.000 per minggu. Cukup 2 jam sehari. Hubungi admin via Telegram @kerjaonline_id."],
  ["Admin junior, wawancara di kantor", "aman", "Dibuka lowongan Staf Administrasi Junior di CV Sinar Abadi, Semarang. Gaji Rp2.800.000 per bulan. Seleksi: tes administrasi dan wawancara langsung di kantor. Kirim CV ke hrd@sinarabadi.co.id"],
  ["Magang konten, seleksi portofolio", "aman", "Magang Content Creator, uang saku Rp1.000.000 per bulan, seleksi portofolio dan wawancara online. Lamar ke karir@studiokonten.id"],
  ["Barista, kontak hanya WhatsApp", "aman", "Kami membuka posisi Barista. Pelatihan dua minggu dibayar. Hubungi WhatsApp kami di 0812-0000-2222 atau datang langsung ke kafe untuk wawancara."],
  ["Guru les, email gratisan", "aman", "Lowongan guru les privat SD, honor Rp75.000 per pertemuan. Wawancara dan simulasi mengajar di rumah pemilik bimbel. Info: bimbelpintar@gmail.com"],
  ["Management trainee gaji 6 juta", "aman", "Fresh graduate diterima sebagai Management Trainee, gaji Rp6.000.000, tanpa pengalaman, penempatan Jakarta. Seleksi bertahap: psikotes, wawancara HRD, wawancara user."],
  ["Staf gudang, KTP dibawa saat wawancara", "aman", "Staf Gudang, shift pagi, gaji sesuai UMK. Syarat: KTP dibawa saat wawancara, bukan dikirim lewat chat."],
  ["Magang IT, domain terverifikasi", "aman", "Magang IT Support, uang saku Rp1.500.000. Teknologi Pelita Digital membuka lowongan, kirim CV ke hrd@pelitadigital.example"],
  ["Peringatan anti-penipuan (sengaja sulit)", "aman", "Hati-hati penipuan! Perusahaan kami tidak pernah meminta biaya pendaftaran atau OTP. Lamar resmi lewat situs kami."],
];

function summarize(rows) {
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const r of rows) {
    const pos = r.level !== "rendah";
    if (r.expected === "scam") { if (pos) tp++; else fn++; }
    else if (pos) fp++; else tn++;
  }
  const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : "-");
  return {
    total: rows.length, tp, fp, fn, tn,
    akurasi: pct(tp + tn, rows.length),
    presisi: pct(tp, tp + fp),
    recall: pct(tp, tp + fn),
  };
}

function printTable(rows) {
  console.log("| No | Skenario | Seharusnya | Hasil | Skor | Benar |");
  console.log("|---|---|---|---|---|---|");
  rows.forEach((r, i) => {
    const ok = (r.expected === "scam") === (r.level !== "rendah");
    console.log(`| ${i + 1} | ${r.name} | ${r.expected} | ${r.level} | ${r.score} | ${ok ? "ya" : "TIDAK"} |`);
  });
}

async function liveJobs() {
  try {
    const r = await fetch(`${API}/api/jobs`);
    const json = await r.json();
    return json.data.map((j) => ({
      name: `${j.id} ${j.title}`,
      expected: SCAM_IDS.includes(j.id) ? "scam" : "aman",
      level: j.riskLevel,
      score: j.riskScore,
    }));
  } catch (e) {
    return null;
  }
}

async function main() {
  console.log("=== A. Loker di database (data hidup dari API) ===");
  const live = await liveJobs();
  if (live) {
    printTable(live);
    console.log(summarize(live), "\n");
  } else {
    console.log("Tidak bisa menghubungi API, bagian A dilewati.\n");
  }

  // RDAP dipalsukan: semua domain dianggap berumur lama, jadi tes ini murni menguji aturan
  global.fetch = async () => ({
    ok: true,
    json: async () => ({ events: [{ eventAction: "registration", eventDate: "2015-01-01T00:00:00Z" }] }),
  });

  console.log("=== B. Skenario tambahan (teks uji, tanpa jaringan) ===");
  const rows = [];
  for (const [name, expected, text] of CASES) {
    const r = await fullScan({ text, url: "", companies: COMPANIES });
    rows.push({ name, expected, level: r.level, score: r.riskScore, flags: r.reasons.map((x) => x.flag).join(", ") });
  }
  printTable(rows);
  console.log(summarize(rows));

  console.log("\n=== Temuan per skenario ===");
  rows.forEach((r, i) => console.log(`${i + 1}. ${r.name}: ${r.flags || "(tidak ada tanda)"}`));

  const salah = rows.filter((r) => (r.expected === "scam") !== (r.level !== "rendah"));
  console.log("\nSalah klasifikasi:", salah.length ? salah.map((r) => r.name).join(" | ") : "tidak ada");
}

main();