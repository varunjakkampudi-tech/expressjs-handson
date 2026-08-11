// Topic: Logging — morgan HTTP request logs + custom structured app logs.
const express = require("express");
const morgan = require("morgan");
const router = express.Router();

// morgan logs every request that passes through: method, path, status, response time
router.use(morgan("dev"));

function log(level, msg, meta = {}) {
  console.log(JSON.stringify({ level, msg, time: new Date().toISOString(), ...meta }));
}

router.get("/", (req, res) => {
  log("info", "handled root request", { ip: req.ip });
  res.json({ topic: "logging", note: "check the server console for morgan + JSON logs" });
});

router.get("/error-demo", (req, res) => {
  log("error", "simulated failure for logging demo", { path: req.path });
  res.status(500).json({ error: "simulated" });
});

module.exports = router;
