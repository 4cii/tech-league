const RULES = [
  {
    key: "no_response",
    test: /(tidak|nggak|gak|ga|belum)\s+(ada\s+)?(balasan|dibalas|dipanggil|ditanggapi|kabar)|ghosting/,
    cause: "Lamaran belum menarik perhatian perekrut: CV atau portofolio belum disesuaikan dengan posisi yang dilamar",
    tasks: [
      "Sesuaikan CV dengan satu posisi target (jangan pakai satu CV untuk semua posisi)",
      "Tambahkan 2-3 karya atau proyek ke portofolio",
    ],
  },
  {
    key: "cv_portfolio",
    test: /\bcv\b|portofolio|portfolio|resume/,
    cause: "CV atau portofolio belum kuat",
    tasks: [
      "Buat CV 1 halaman: data diri, pendidikan, kegiatan, skill, dan satu paragraf ringkasan",
      "Minta satu orang (guru atau teman) menilai CV-mu",
    ],
  },
  {
    key: "scam_fear",
    test: /tipu|scam|penipuan|curiga|modus|palsu/,
    cause: "Khawatir terkena penipuan loker (wajar, karena banyak loker palsu beredar)",
    tasks: [
      "Pindai setiap loker di fitur Scan scam sebelum melamar",
      "Jangan transfer uang atau kirim OTP, PIN, dan foto KTP di tahap awal",
      "Verifikasi perusahaan lewat situs atau akun resminya sebelum wawancara",
    ],
  },
  {
    key: "no_experience",
    test: /pengalaman|belum\s+pernah\s+kerja|fresh\s*grad|lulusan\s+baru/,
    cause: "Belum punya pengalaman kerja formal, padahal bisa ditutup dengan pengalaman non-formal",
    tasks: [
      "Tulis kegiatan organisasi, tugas sekolah, atau proyek pribadi sebagai pengalaman di CV",
      "Cari posisi magang atau entry-level yang memang terbuka untuk pemula",
    ],
  },
  {
    key: "interview",
    test: /wawancara|interview|gugup|grogi|takut\s+(ditanya|bicara)/,
    cause: "Belum percaya diri menghadapi wawancara",
    tasks: [
      "Latih jawaban 5 pertanyaan umum: perkenalan, kelebihan, kekurangan, alasan melamar, harapan gaji",
      "Lakukan simulasi wawancara dengan teman selama 15 menit",
    ],
  },
  {
    key: "few_jobs",
    test: /tidak\s+ada\s+(lowongan|loker)|sepi|susah\s+cari|(lowongan|loker)\s+(sedikit|sepi)/,
    cause: "Pencarian terlalu sempit sehingga lowongan terasa sedikit",
    tasks: [
      "Perluas pencarian: coba lokasi sekitar dan opsi remote",
      "Cari posisi dengan nama lain yang setara dengan minatmu",
    ],
  },
  {
    key: "unclear_goal",
    test: /bingung|tidak\s+tahu\s+(mau|harus|minat)|nggak\s+tahu|ga\s+tau|gak\s+tau/,
    cause: "Arah karier belum jelas",
    tasks: [
      "Pilih 1-2 bidang yang paling kamu nikmati, lalu fokus melamar ke sana dulu",
      "Coba magang atau proyek kecil untuk menguji minatmu",
    ],
  },
  {
    key: "salary",
    test: /gaji\s+(kecil|rendah)|ditawar|upah\s+rendah/,
    cause: "Ekspektasi gaji belum sesuai dengan standar posisi pemula",
    tasks: [
      "Bandingkan tawaran dengan UMK di daerahmu",
      "Untuk posisi pemula, nilai juga pelatihan dan pengalaman, bukan hanya gaji",
    ],
  },
];

const FALLBACK = {
  key: "general",
  cause: "Keluhan belum cukup spesifik untuk dipastikan penyebabnya",
  tasks: [
    "Catat apa yang sudah dicoba: berapa lamaran dikirim, ke mana, dan apa hasilnya",
    "Lengkapi CV dan portofolio sebagai dasar semua lamaran",
  ],
};

async function diagnoseComplaint({ text, tools }) {
  const t = String(text || "").toLowerCase();
  const toolsCalled = [];

  const profile = (await tools.getProfile()) || {};
  toolsCalled.push("get_profile");

  const applicationsCount = await tools.countApplications();
  toolsCalled.push("count_applications");

  const matched = RULES.filter((r) => r.test.test(t));
  const readiness = String(profile.readiness || "").toLowerCase();
  if (readiness.includes("belum punya cv") && !matched.some((r) => r.key === "cv_portfolio")) {
    matched.push(RULES.find((r) => r.key === "cv_portfolio"));
  }
  if (!matched.length) matched.push(FALLBACK);

  const causes = matched.map((r) => r.cause);
  const tasks = [];
  for (const r of matched) {
    for (const task of r.tasks) if (!tasks.includes(task)) tasks.push(task);
  }

  const suggestedJobs = await tools.findSafeJobs(profile);
  toolsCalled.push("find_safe_jobs");

  const plan = tasks.slice(0, 5).map((task, i) => ({ id: i + 1, task, requiresApproval: false }));
  if (suggestedJobs.length) {
    plan.push({
      id: plan.length + 1,
      task: `Siapkan draf lamaran untuk ${suggestedJobs.length} loker yang lolos pemindaian: ${suggestedJobs.map((j) => j.title).join("; ")}`,
      requiresApproval: true,
    });
  }

  let diagnosis = `Kemungkinan penyebab utama: ${causes[0]}.`;
  if (applicationsCount === 0) {
    diagnosis += " Di aplikasi ini belum ada lamaran tercatat, jadi mulailah dengan lamaran yang terarah.";
  }

  return { diagnosis, causes, plan, suggestedJobs, toolsCalled };
}

module.exports = { diagnoseComplaint };