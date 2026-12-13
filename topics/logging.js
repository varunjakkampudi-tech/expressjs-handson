// Topic: Logging — morgan HTTP request logs + custom structured app logs.
const express = require("express");
const morgan = require("morgan");
const router = express.Router();

// Keep HTTP diagnostics without logging the raw URL, headers, or body.
router.use(morgan(":method :status :response-time ms"));

function log(level, event, msg) {
  console.log(JSON.stringify({ level, event, msg, time: new Date().toISOString() }));
}

router.get("/", (req, res) => {
  log("info", "logging.root", "handled root request");
  res.json({ topic: "logging", note: "check the server console for morgan + JSON logs" });
});

router.get("/error-demo", (req, res) => {
  log("error", "logging.error_demo", "simulated failure for logging demo");
  res.status(500).json({ error: "simulated" });
});

module.exports = router;
