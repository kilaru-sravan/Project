const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { get, run } = require("../db");
const { JWT_SECRET } = require("../middleware/auth");

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required." });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters." });
    }

    const existingUser = await get("SELECT id FROM users WHERE email = ?", [
      email.toLowerCase()
    ]);

    if (existingUser) {
      return res.status(409).json({ message: "Email is already registered." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await run(
      "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
      [name.trim(), email.toLowerCase().trim(), hashedPassword, "user"]
    );

    return res.status(201).json({ message: "Registration successful. Please login." });
  } catch (error) {
    return res.status(500).json({ message: "Registration failed.", error: error.message });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password, loginRole } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const loginId = email.toLowerCase().trim();
    const lookupEmail = loginId === "admin" ? "admin@example.com" : loginId;

    const user = await get("SELECT * FROM users WHERE email = ?", [lookupEmail]);

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    if (user.role === "admin" && loginId !== "admin") {
      return res.status(401).json({ message: "Admin must login using username admin." });
    }

    if (loginRole === "admin" && user.role !== "admin") {
      return res.status(403).json({ message: "Only admin credentials can use Admin Login." });
    }

    if (loginRole === "user" && user.role !== "user") {
      return res.status(403).json({ message: "Admin cannot login from the User Login page." });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const token = jwt.sign(
      { id: user.id, name: user.name, email: user.email, role: user.role },
      JWT_SECRET,
      { expiresIn: "2h" }
    );

    return res.json({
      message: "Login successful.",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    return res.status(500).json({ message: "Login failed.", error: error.message });
  }
});

module.exports = router;


