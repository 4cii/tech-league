const QUESTIONS = [
  { key: "education", text: "Halo! Aku pemandu kariermu. Kamu sekarang di mana: masih sekolah, kuliah, atau baru lulus?", chips: ["SMK (akan magang)", "Mahasiswa", "Baru lulus"] },
  { key: "interests", text: "Kegiatan apa yang paling kamu nikmati?", chips: ["Desain/kreatif", "Coding/teknologi", "Administrasi/data", "Melayani orang", "Jualan/bisnis"] },
  { key: "goal", text: "Tujuan kamu sekarang apa?", chips: ["Magang", "Kerja pertama (full-time)", "Part-time"] },
  { key: "location", text: "Mau kerja di area mana?", chips: ["Kudus", "Semarang", "Jepara", "Remote/online"] },
  { key: "salary", text: "Ekspektasi pendapatan per bulan?", chips: ["Uang saku magang", "Rp1-2 juta", "Rp2-3 juta", "Rp3 juta ke atas"] },
  { key: "readiness", text: "Kesiapanmu saat ini?", chips: ["Belum punya CV", "Punya CV, belum portofolio", "CV dan portofolio siap"] },
];

async function runInterview({ message, history = [] }) {
  const answers = history.filter((h) => h.role === "user").map((h) => h.text);
  if (message) answers.push(message);

  const step = answers.length;
  if (step < QUESTIONS.length) {
    const q = QUESTIONS[step];
    return { reply: q.text, chips: q.chips, done: false, profile: null };
  }

  const profile = {};
  QUESTIONS.forEach((q, i) => (profile[q.key] = answers[i]));
  return {
    reply: "Makasih! Profilmu sudah kusimpan. Aku siapkan peta persiapanmu ya.",
    chips: [],
    done: true,
    profile,
  };
}

module.exports = { runInterview };
