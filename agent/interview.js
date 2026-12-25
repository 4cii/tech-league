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

const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");
const { runInterview } = require("../agent/interview");

module.exports = async (req, res) => {
  if (cors(req, res)) return;

  if (req.method !== "POST") {
    return res.status(405).json({ ok: false, error: { code: "BAD_REQUEST", message: "Gunakan POST" } });
  }

  const user = await getUser(req);
  if (!user) {
    return res.status(401).json({ ok: false, error: { code: "UNAUTHORIZED", message: "Login dulu" } });
  }

  const { message = "", history = [] } = req.body || {};

  try {
    const result = await runInterview({ message, history });

    await supabase.from("agent_logs").insert({
      user_id: user.id,
      tool: "interview_agent",
      summary: result.done ? "Wawancara selesai, profil dibuat" : "Mengajukan pertanyaan berikutnya",
      requested_approval: false,
    });

    if (result.done && result.profile) {
      const { error } = await supabase.from("profiles").upsert({
        user_id: user.id,
        data: result.profile,
        interview_history: [...history, { role: "user", text: message }],
        updated_at: new Date().toISOString(),
      });
      if (error) throw new Error(error.message);

      await supabase.from("agent_logs").insert({
        user_id: user.id,
        tool: "save_profile",
        summary: "Profil karier disimpan",
        requested_approval: false,
      });
    }

    res.json({ ok: true, data: result });
  } catch (e) {
    res.status(500).json({ ok: false, error: { code: "AI_ERROR", message: e.message } });
  }
};