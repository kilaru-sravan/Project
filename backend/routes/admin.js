const express = require("express");
const { all, run } = require("../db");
const { authenticateToken, requireAdmin } = require("../middleware/auth");

const router = express.Router();

router.get("/admin/users", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await all(`
      SELECT u.id, u.name, u.email, u.role, u.created_at, COUNT(c.id) AS certification_count
      FROM users u
      LEFT JOIN certifications c ON c.user_id = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `);

    return res.json(users);
  } catch (error) {
    return res.status(500).json({ message: "Could not load users.", error: error.message });
  }
});

router.delete("/admin/users/:id", authenticateToken, requireAdmin, async (req, res) => {
  try {
    const userId = Number(req.params.id);

    if (userId === req.user.id) {
      return res.status(400).json({ message: "Admin cannot delete their own account." });
    }

    const result = await run("DELETE FROM users WHERE id = ?", [userId]);

    if (result.changes === 0) {
      return res.status(404).json({ message: "User not found." });
    }

    return res.json({ message: "User deleted." });
  } catch (error) {
    return res.status(500).json({ message: "Could not delete user.", error: error.message });
  }
});

module.exports = router;

