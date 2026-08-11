// Topic: Auth & Authorization — JWT issue + verify + role-based guard.
const express = require("express");
const jwt = require("jsonwebtoken");
const router = express.Router();

const SECRET = "demo-secret-do-not-use-in-production"; // use process.env.JWT_SECRET in real apps

const users = [{ id: 1, email: "aria@example.com", password: "password123", role: "admin" }];

router.post("/login", express.json(), (req, res) => {
  const { email, password } = req.body;
  const user = users.find((u) => u.email === email && u.password === password);
  if (!user) return res.status(401).json({ error: "Invalid credentials" });

  const token = jwt.sign({ sub: user.id, role: user.role }, SECRET, { expiresIn: "1h" });
  res.json({ token });
});

// Middleware: verify the Bearer token, attach the payload to req.user
function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    req.user = jwt.verify(token, SECRET);
    next();
  } catch (e) {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}

// Middleware factory: role-based authorization, built on top of requireAuth
function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) return res.status(403).json({ error: "Forbidden" });
    next();
  };
}

router.get("/me", requireAuth, (req, res) => res.json({ user: req.user }));
router.get("/admin-only", requireAuth, requireRole("admin"), (req, res) => res.json({ secret: "admin data" }));

module.exports = router;
