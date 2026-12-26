const has = (text, ...words) => words.some((w) => text.includes(w));

const TRACKS = [
  {
    match: (t) => has(t, "desain", "kreatif", "gambar", "video", "konten", "media sosial"),
    title: "Desainer Grafis / Content Creator Junior",
    why: "Cocok dengan minat kreatif dan visualmu",
    skills: [
      { skill: "Canva atau Figma", howToLearn: "Kursus gratis di YouTube, lalu buat 3 poster latihan" },
      { skill: "Dasar tipografi dan warna", howToLearn: "Pelajari aturan layout dasar, tiru 3 desain yang kamu suka" },
      { skill: "Portofolio online", howToLearn: "Kumpulkan 3-5 karya di Behance atau Google Drive publik" },
    ],
  },
  {
    match: (t) => has(t, "coding", "teknologi", "web", "program", "komputer", "it"),
    title: "Web Developer / IT Support Junior",
    why: "Cocok dengan minatmu di teknologi dan logika",
    skills: [
      { skill: "HTML, CSS, JavaScript dasar", howToLearn: "Bangun 3 halaman web kecil (profil, to-do, landing page)" },
      { skill: "Git dan GitHub", howToLearn: "Simpan semua latihan di repo GitHub publik" },
      { skill: "Memecahkan masalah teknis", howToLearn: "Latih membaca pesan error dan mencari solusinya" },
    ],
  },
  {
    match: (t) => has(t, "administrasi", "data", "arsip", "teliti", "dokumen"),
    title: "Staf Administrasi / Data Entry Junior",
    why: "Cocok dengan sifat teliti dan rapi dalam mengelola data",
    skills: [
      { skill: "Microsoft Excel dasar", howToLearn: "Latih rumus SUM, IF, VLOOKUP, dan tabel pivot sederhana" },
      { skill: "Surat menyurat dan pengarsipan", howToLearn: "Buat contoh surat resmi dan sistem folder arsip" },
      { skill: "Mengetik cepat dan akurat", howToLearn: "Latihan 15 menit sehari dengan situs latihan mengetik" },
    ],
  },
  {
    match: (t) => has(t, "melayani", "orang", "ramah", "layanan", "komunikasi", "customer"),
    title: "Customer Service / Staf Layanan Pelanggan",
    why: "Cocok dengan kemampuan berkomunikasi dan melayani orang",
    skills: [
      { skill: "Komunikasi dan etika chat", howToLearn: "Latih membalas keluhan dengan sopan, singkat, dan jelas" },
      { skill: "Menangani komplain", howToLearn: "Pelajari pola: dengar, minta maaf, tawarkan solusi, tindak lanjut" },
      { skill: "Aplikasi layanan (WhatsApp Business, marketplace)", howToLearn: "Coba fitur balasan cepat dan katalog" },
    ],
  },
  {
    match: (t) => has(t, "jualan", "bisnis", "dagang", "sales", "marketing", "toko"),
    title: "Sales / Admin Toko Online Junior",
    why: "Cocok dengan minatmu di jualan dan bisnis",
    skills: [
      { skill: "Teknik menawarkan produk", howToLearn: "Latih pitch 1 menit untuk produk apa pun" },
      { skill: "Admin marketplace", howToLearn: "Pelajari cara kelola pesanan, stok, dan chat di marketplace" },
      { skill: "Konten promosi sederhana", howToLearn: "Buat 5 postingan promosi dengan Canva" },
    ],
  },
];

const FALLBACKS = [
  {
    title: "Staf Administrasi / Data Entry Junior",
    why: "Posisi awal yang terbuka untuk lulusan baru",
    skills: TRACKS[2].skills,
  },
  {
    title: "Customer Service / Staf Layanan Pelanggan",
    why: "Posisi awal yang terbuka untuk lulusan baru",
    skills: TRACKS[3].skills,
  },
  {
    title: "Magang Umum (Operasional)",
    why: "Cara cepat mencoba dunia kerja sambil mencari tahu minatmu",
    skills: [
      { skill: "Disiplin waktu dan etika kerja", howToLearn: "Latih datang tepat waktu dan melapor progres tiap hari" },
    ],
  },
];

const COMMON_SKILL = {
  skill: "Komunikasi profesional (email dan chat kerja)",
  howToLearn: "Latih menulis email lamaran dan balasan singkat yang sopan",
};

const CHECKLIST = [
  { id: 1, task: "Buat CV 1 halaman yang rapi (template Canva atau Word)", when: (c) => c.noCv },
  { id: 2, task: "Perbarui CV: tambahkan jurusan, kegiatan, dan skill utama", when: (c) => c.hasCv && !c.noCv },
  { id: 3, task: "Kumpulkan portofolio atau 3 contoh karya/proyek", when: (c) => !c.ready },
  { id: 4, task: "Siapkan email profesional (contoh: nama.lengkap@gmail.com)", when: () => true },
  { id: 5, task: "Minta surat pengantar magang dari sekolah atau kampus", when: (c) => c.magang },
  { id: 6, task: "Cek setiap loker lewat fitur Cek Aman sebelum melamar", when: () => true },
  { id: 7, task: "Latih jawaban 5 pertanyaan wawancara umum", when: () => true },
  { id: 8, task: "Kirim 5 lamaran ke loker yang cocok", when: () => true },
];

function buildRoadmap(profile = {}, doneIds = []) {
  const text = [profile.interests, profile.strengths, profile.goal]
    .flat()
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const readiness = String(profile.readiness || "").toLowerCase();
  const ctx = {
    noCv: !readiness || readiness.includes("belum punya cv"),
    hasCv: readiness.includes("cv"),
    ready: readiness.includes("portofolio siap") || readiness.includes("cv dan portofolio"),
    magang: String(profile.goal || "").toLowerCase().includes("magang"),
  };

  const matched = TRACKS.filter((t) => t.match(text));
  const picks = [...matched, ...FALLBACKS.filter((f) => !matched.some((m) => m.title === f.title))].slice(0, 3);

  const directions = picks.map((p, i) => ({
    title: p.title,
    why: p.why,
    fitScore: i < matched.length ? 90 - i * 12 : 65 - i * 5,
  }));

  const skillGaps = [
    ...picks[0].skills.slice(0, 3).map((s) => ({ skill: s.skill, level: "dasar", howToLearn: s.howToLearn })),
    { skill: COMMON_SKILL.skill, level: "dasar", howToLearn: COMMON_SKILL.howToLearn },
  ];

  const done = new Set(doneIds);
  const checklist = CHECKLIST.filter((c) => c.when(ctx)).map((c) => ({
    id: c.id,
    task: c.task,
    done: done.has(c.id),
  }));

  return { directions, skillGaps, checklist };
}

module.exports = { buildRoadmap };