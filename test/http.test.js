'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const net = require('node:net');
const { once } = require('node:events');
const { after, before, test } = require('node:test');
let serverProcess;
let baseUrl;
async function getFreePort() {
  const probe = net.createServer();
  probe.listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close((error) => error ? reject(error) : resolve()));
  return port;
}
before(async () => {
  const port = await getFreePort();
  baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(process.execPath, ['server.js'], { cwd: process.cwd(), env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = '';
  serverProcess.stdout.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
  serverProcess.stderr.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (serverProcess.exitCode !== null) throw new Error(`Server exited before listening:\n${output}`);
    try { const response = await fetch(`${baseUrl}/`); if (response.ok) return; } catch {}
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  serverProcess.kill();
  throw new Error(`Server did not become ready:\n${output}`);
});
after(() => { if (serverProcess && serverProcess.exitCode === null) serverProcess.kill(); });
async function jsonResponse(path, options) { const response = await fetch(`${baseUrl}${path}`, options); return { response, body: await response.json() }; }
test('learner entry point lists all mounted topic routes', async () => {
  const { response, body } = await jsonResponse('/');
  assert.equal(response.status, 200);
  assert.equal(body.message, 'Express Hands-On — pick a topic');
  assert.ok(body.topics.includes('/api/validation'));
  assert.ok(body.topics.includes('/api/request-response'));
});
test('signup validates required fields and returns field errors', async () => {
  const { response, body } = await jsonResponse('/api/validation/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({}) });
  assert.equal(response.status, 400);
  assert.deepEqual(body.errors, ['email is required', 'age is required']);
});
test('signup rejects wrong types and ages below the minimum', async () => {
  const underage = await jsonResponse('/api/validation/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'learner@example.com', age: 12 }) });
  assert.equal(underage.response.status, 400);
  assert.deepEqual(underage.body.errors, ['age must be >= 13']);
  const wrongType = await jsonResponse('/api/validation/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'learner@example.com', age: '18' }) });
  assert.equal(wrongType.response.status, 400);
  assert.deepEqual(wrongType.body.errors, ['age must be a number']);
});
test('malformed JSON is rejected by the request parser', async () => {
  const response = await fetch(`${baseUrl}/api/request-response/echo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.deepEqual(body, { error: 'Invalid JSON request body' });
});
test('expected lesson errors preserve their client-facing status and message', async () => {
  const { response, body } = await jsonResponse('/api/error-handling/boom');
  assert.equal(response.status, 400);
  assert.deepEqual(body, { error: 'Something went wrong on purpose' });
});
test('unexpected async lesson errors use the shared generic JSON response', async () => {
  const { response, body } = await jsonResponse('/api/error-handling/boom-async');
  assert.equal(response.status, 500);
  assert.deepEqual(body, { error: 'Internal Server Error' });
});
test('valid signup returns 201 with the submitted data', async () => {
  const payload = { email: 'learner@example.com', age: 18 };
  const { response, body } = await jsonResponse('/api/validation/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  assert.equal(response.status, 201);
  assert.deepEqual(body, { created: payload });
});
test('request-response echo preserves JSON and status', async () => {
  const payload = { lesson: 'express', completed: true };
  const { response, body } = await jsonResponse('/api/request-response/echo', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
  assert.equal(response.status, 200);
  assert.deepEqual(body, { youSent: payload });
});
test('content negotiation serves JSON, text, and 406 for unsupported media', async () => {
  const json = await fetch(`${baseUrl}/api/request-response/negotiate`, { headers: { accept: 'application/json' } });
  assert.equal(json.status, 200); assert.deepEqual(await json.json(), { response: 'json' });
  const text = await fetch(`${baseUrl}/api/request-response/negotiate`, { headers: { accept: 'text/plain' } });
  assert.equal(text.status, 200); assert.equal(await text.text(), 'plain text response');
  const unsupported = await fetch(`${baseUrl}/api/request-response/negotiate`, { headers: { accept: 'application/xml' } });
  assert.equal(unsupported.status, 406); assert.equal(await unsupported.text(), 'Not Acceptable');
});
test('unknown paths use the JSON 404 response', async () => {
  const { response, body } = await jsonResponse('/not-a-topic');
  assert.equal(response.status, 404);
  assert.deepEqual(body, { error: 'Not found' });
});
