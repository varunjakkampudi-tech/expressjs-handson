// Topic: Error Handling — async wrapper + a single central error-handling middleware.
const express = require("express");
const router = express.Router();

// Wrap async handlers so a rejected promise reaches the error middleware via next()
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

class AppError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

router.get("/ok", asyncHandler(async (req, res) => {
  res.json({ status: "healthy" });
}));

router.get("/boom", asyncHandler(async (req, res) => {
  throw new AppError("Something went wrong on purpose", 400);
}));

router.get("/boom-async", asyncHandler(async (req, res) => {
  await Promise.reject(new AppError("Async rejection example", 500));
}));

// 404 for anything under this router that didn't match
router.use((req, res) => res.status(404).json({ error: "Not found" }));

// Central error handler — 4 params is what makes Express treat this as an error middleware
router.use((err, req, res, next) => {
  const status = err.status || 500;
  console.error(`[error] ${status} ${err.message}`);
  res.status(status).json({ error: err.message });
});

module.exports = router;
