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