const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

const FIELDS = ["education", "interests", "goal", "location", "salary", "readiness"];

module.exports = async (req, res) => {
  if (cors(req, res)) return;

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  if (req.method === "GET") {
    const { data, error } = await supabase
      .from("profiles").select("data").eq("user_id", user.id).maybeSingle();
    if (error) return fail(res, 500, "DB_ERROR", error.message);
    return res.json({ ok: true, data: data ? data.data : null });
  }

  if (req.method === "POST" || req.method === "PUT") {
    const body = req.body || {};
    const profile = {};
    for (const f of FIELDS) {
      const v = body[f];
      if (v !== undefined && v !== null && String(v).trim() !== "") {
        profile[f] = String(v).trim().slice(0, 300);
      }
    }
    if (!profile.goal || !profile.education) {
      return fail(res, 400, "BAD_REQUEST", "Isi minimal pendidikan dan tujuan");
    }

    const { error } = await supabase.from("profiles").upsert({
      user_id: user.id,
      data: profile,
      updated_at: new Date().toISOString(),
    });
    if (error) return fail(res, 500, "DB_ERROR", error.message);

    await supabase.from("agent_logs").insert({
      user_id: user.id,
      tool: "save_profile",
      summary: "Profil dari form disimpan",
      requested_approval: false,
    });

    return res.json({ ok: true, data: profile });
  }

  return fail(res, 405, "BAD_REQUEST", "Gunakan GET atau POST");
};