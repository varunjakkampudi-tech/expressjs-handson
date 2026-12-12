// Topic: Request & Response — headers, status codes, content negotiation.
const express = require("express");
const router = express.Router();

router.get("/", (req, res) => {
  res.json({
    method: req.method,
    path: req.path,
    query: req.query,
    headers: { "user-agent": req.get("user-agent"), accept: req.get("accept") },
    ip: req.ip,
  });
});

router.post("/echo", express.json(), (req, res) => {
  res.status(200).json({ youSent: req.body });
});

// Content negotiation — respond differently based on Accept header
router.get("/negotiate", (req, res) => {
  res.format({
    // Storeable representations must be revalidated before reuse. Express
    // generates the validator from the selected response and handles 304.
    "text/plain": () => res.set("Cache-Control", "no-cache").send("plain text response"),
    "application/json": () => res.set("Cache-Control", "no-cache").json({ response: "json" }),
    default: () => res.status(406).type("text/plain").send("Not Acceptable"),
  });
});

// Setting response headers, status, and redirects
router.get("/redirect-demo", (req, res) => res.redirect(302, "/api/request-response"));
router.get("/custom-header", (req, res) => {
  res.set("X-Custom-Header", "hello");
  res.status(200).json({ header: "check X-Custom-Header in the response" });
});

module.exports = router;
