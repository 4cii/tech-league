const supabase = require("./_lib/supabase");
const { getUser } = require("./_lib/auth");
const { cors } = require("./_lib/http");

module.exports = async (req, res) => {
  if (cors(req, res)) return;

  const user = await getUser(req);
  if (!user) {
    return res.status(401).json({ ok: false, error: { code: "UNAUTHORIZED", message: "Login dulu" } });
  }

  const { data, error } = await supabase
  .from("agent_logs")
  .select("id, created_at, tool, summary, requested_approval")
  .eq("user_id", user.id)
  .order("created_at", { ascending: false })
  .order("id", { ascending: false })
  .limit(50);

  if (error) {
    return res.status(500).json({ ok: false, error: { code: "DB_ERROR", message: error.message } });
  }

  res.json({
    ok: true,
    data: data.map((l) => ({
      time: l.created_at,
      tool: l.tool,
      summary: l.summary,
      requestedApproval: l.requested_approval,
    })),
  });
};