const { getUser } = require("./_lib/auth");

module.exports = async (req, res) => {
  const user = await getUser(req);
  if (!user) {
    return res.status(401).json({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Login dulu" },
    });
  }
  res.json({ ok: true, data: { id: user.id, email: user.email } });
};