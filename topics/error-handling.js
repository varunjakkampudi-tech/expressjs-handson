// Topic: Error Handling — Express 5 promise handling and explicit callback forwarding.
const express = require("express");
const router = express.Router();

class AppError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

router.get("/ok", (req, res) => {
  res.json({ status: "healthy" });
});

router.get("/boom", (req, res) => {
  throw new AppError("Something went wrong on purpose", 400);
});

// Express 5 forwards rejections from the promise returned by an async handler.
router.get("/boom-async", async (req, res) => {
  await Promise.reject(new AppError("Async rejection example", 500));
});

// A scheduled callback is outside that returned promise. Pass its error to next.
router.get("/boom-callback", (req, res, next) => {
  setImmediate(() => next(new AppError("Callback error example", 422)));
});

// 404 for anything under this router that didn't match
router.use((req, res) => res.status(404).json({ error: "Not found" }));

// next(error) skips the 404 and reaches the shared error middleware in server.js.
module.exports = router;
