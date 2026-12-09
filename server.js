// Mounts one router per topic under /api/<topic-name>. Run: node server.js
const { once } = require("node:events");
const express = require("express");
const app = express();
const HOST = "127.0.0.1";
const DEFAULT_PORT = "4004";

class InvalidPort extends Error {}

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

async function startServer(configuredPort = process.env.PORT ?? DEFAULT_PORT) {
  if (typeof configuredPort !== "string" || !/^[0-9]{1,5}$/.test(configuredPort)) {
    throw new InvalidPort("PORT must be a TCP port from 0 to 65535.");
  }
  const port = Number(configuredPort);
  if (port > 65535) throw new InvalidPort("PORT must be a TCP port from 0 to 65535.");

  // These examples deliberately use demo credentials and in-memory data.
  const server = app.listen(port, HOST);
  await once(server, "listening");
  return server;
}

if (require.main === module) {
  startServer().then((server) => {
    const url = `http://${HOST}:${server.address().port}/`;
    console.log(`Express hands-on server: ${url}`);
    console.log(`Try: curl ${url}  (lists every topic endpoint)`);
  }).catch((error) => {
    console.error(error instanceof InvalidPort
      ? error.message
      : "Could not start the Express lesson server on the configured loopback port.");
    process.exitCode = 1;
  });
}

module.exports = { startServer };
