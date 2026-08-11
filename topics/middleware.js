// Topic: Middleware — order matters, next(), app-level vs route-level.
const express = require("express");
const router = express.Router();

// Route-level middleware: runs only for requests to THIS router
function requestTimer(req, res, next) {
  req.startTime = Date.now();
  next(); // MUST call next() or the request hangs forever
}

function logCompletion(req, res, next) {
  res.on("finish", () => {
    console.log(`[middleware] ${req.method} ${req.originalUrl} took ${Date.now() - req.startTime}ms`);
  });
  next();
}

router.use(requestTimer, logCompletion); // runs for every route below, in order

router.get("/", (req, res) => {
  res.json({ topic: "middleware", note: "check the server console for timing logs" });
});

// A middleware that can short-circuit the chain (never calls next())
function blockBots(req, res, next) {
  if (req.headers["user-agent"]?.includes("BadBot")) {
    return res.status(403).json({ error: "bots not allowed" }); // chain stops here
  }
  next();
}
router.get("/protected", blockBots, (req, res) => res.json({ ok: true, message: "not a bot" }));

// Middleware with 4 args = error-handling middleware (must be registered LAST)
router.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});

module.exports = router;
