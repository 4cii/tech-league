const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");

const fail = (res, status, code, message) =>
  res.status(status).json({ ok: false, error: { code, message } });

module.exports = async (req, res) => {
  if (cors(req, res)) return;
  if (req.method !== "GET") return fail(res, 405, "BAD_REQUEST", "Gunakan GET");

  const user = await getUser(req);
  if (!user) return fail(res, 401, "UNAUTHORIZED", "Login dulu");

  const { data: apps, error } = await supabase
    .from("applications")
    .select("id, job_id, status, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) return fail(res, 500, "DB_ERROR", error.message);

  const ids = [...new Set(apps.map((a) => a.job_id))];
  const { data: jobs } = ids.length
    ? await supabase.from("jobs").select("id, title, company").in("id", ids)
    : { data: [] };
  const byId = Object.fromEntries((jobs || []).map((j) => [j.id, j]));

  res.json({
    ok: true,
    data: apps.map((a) => ({
      id: a.id,
      jobId: a.job_id,
      jobTitle: byId[a.job_id] ? byId[a.job_id].title : null,
      company: byId[a.job_id] ? byId[a.job_id].company : null,
      status: a.status,
      createdAt: a.created_at,
    })),
  });
};