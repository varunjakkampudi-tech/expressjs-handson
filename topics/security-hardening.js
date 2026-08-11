// Topic: Security Hardening — helmet, CORS, input sanitization.
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const router = express.Router();

// helmet sets ~12 protective headers in one line (CSP, X-Frame-Options, HSTS, etc.)
router.use(helmet());

// CORS: only allow specific origins to call this API from the browser
router.use(cors({ origin: ["http://localhost:3000"], methods: ["GET", "POST"] }));

router.get("/", (req, res) => {
  res.json({ topic: "security", note: "inspect response headers — helmet added several" });
});

// Never trust user input — escape before rendering anywhere it could be interpreted as HTML/SQL
function escapeHtml(input) {
  return String(input).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
router.get("/echo-safe", (req, res) => {
  res.send(`You searched for: ${escapeHtml(req.query.q || "")}`); // XSS-safe
});

// Never build a query string via concatenation — always use parameterized queries
router.get("/sql-injection-example", (req, res) => {
  const unsafe = `SELECT * FROM users WHERE name = '${req.query.name}'`; // NEVER do this
  const safe = "SELECT * FROM users WHERE name = ?"; // parameterized — driver escapes it
  res.json({ unsafeExample: unsafe, safeExample: safe, param: req.query.name });
});

module.exports = router;
