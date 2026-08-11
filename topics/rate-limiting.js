// Topic: Rate Limiting — throttle abusive clients per IP.
const express = require("express");
const rateLimit = require("express-rate-limit");
const router = express.Router();

const limiter = rateLimit({
  windowMs: 10_000,     // 10 second window
  max: 5,                // 5 requests per window per IP
  standardHeaders: true,  // adds RateLimit-* response headers
  message: { error: "Too many requests, slow down." },
});

router.use(limiter);

router.get("/", (req, res) => {
  res.json({ topic: "rate-limiting", note: "hit this endpoint 6+ times within 10s to trigger a 429" });
});

module.exports = router;
