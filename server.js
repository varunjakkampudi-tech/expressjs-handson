// Mounts one router per topic under /api/<topic-name>. Run: node server.js
const express = require("express");
const app = express();
const PORT = process.env.PORT || 4004;

const topics = [
  ["routing", "./topics/routing"],
  ["middleware", "./topics/middleware"],
  ["request-response", "./topics/request-response"],
  ["mvc-pattern", "./topics/mvc-pattern"],
  ["validation", "./topics/validation"],
  ["error-handling", "./topics/error-handling"],
  ["auth", "./topics/auth-jwt"],
  ["security", "./topics/security-hardening"],
  ["rate-limiting", "./topics/rate-limiting"],
  ["upload", "./topics/file-upload"],
  ["logging", "./topics/logging"],
];

app.get("/", (req, res) => {
  res.json({
    message: "Express Hands-On — pick a topic",
    topics: topics.map(([name]) => `/api/${name}`),
  });
});

for (const [name, modulePath] of topics) {
  app.use(`/api/${name}`, require(modulePath));
}

// Fallback 404 + central error handler for anything not caught by a topic router
app.use((req, res) => res.status(404).json({ error: "Not found" }));
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  const requestedStatus = err.status ?? err.statusCode;
  const status = Number.isInteger(requestedStatus) && requestedStatus >= 400 && requestedStatus <= 599
    ? requestedStatus
    : 500;

  // Server errors stay generic in the response. Do not log raw errors or request bodies in this lab.
  if (status >= 500) {
    console.error(`Express lesson request failed (${status})`);
    return res.status(status).json({ error: "Internal Server Error" });
  }
  const message = err.type === "entity.parse.failed"
    ? "Invalid JSON request body"
    : typeof err.message === "string" && err.message
      ? err.message
      : "Request failed";
  return res.status(status).json({ error: message });
});

app.listen(PORT, () => {
  console.log(`Express hands-on server: http://localhost:${PORT}`);
  console.log("Try: curl http://localhost:4004/  (lists every topic endpoint)");
});
