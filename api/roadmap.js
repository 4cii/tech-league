const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");
const { buildRoadmap } = require("../agent/roadmap");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "GET") return fail(res, 405, "BAD_REQUEST", "Gunakan GET");

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  const { data: row, error } = await supabase
    .from("profiles").select("data").eq("user_id", user.id).maybeSingle();
  if (error) return fail(res, 500, "DB_ERROR", error.message);
  if (!row) return fail(res, 404, "NOT_FOUND", "Selesaikan wawancara dulu");

  const profile = row.data || {};
  const roadmap = buildRoadmap(profile, profile.checklistDone || []);

  await supabase.from("agent_logs").insert({
    user_id: user.id,
    tool: "build_roadmap",
    summary: `Menyusun peta persiapan: ${roadmap.directions.length} arah, ${roadmap.checklist.length} langkah`,
    requested_approval: false,
  });

  res.json({ ok: true, data: roadmap });
};