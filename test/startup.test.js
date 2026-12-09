'use strict';
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { test } = require('node:test');
const { startServer } = require('../server');

async function stop(server) {
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
}

test('binds the teaching server only to IPv4 loopback', async (t) => {
  const server = await startServer('0');
  t.after(() => stop(server));
  const { address, family, port } = server.address();
  assert.equal(address, '127.0.0.1');
  assert.equal(family, 'IPv4');
  assert.ok(port > 0);

  const response = await fetch('http://127.0.0.1:' + port + '/');
  assert.equal(response.status, 200);
  assert.ok((await response.json()).topics.includes('/api/auth'));
});

test('rejects a non-TCP port before starting the listener', async () => {
  for (const value of ['', '-1', '65536', '4004.5', 'pipe-demo', ' 4004']) {
    await assert.rejects(startServer(value), /PORT must be a TCP port/);
  }

  const child = spawnSync(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: 'pipe-demo' },
    encoding: 'utf8',
    timeout: 3000
  });
  assert.ifError(child.error);
  assert.equal(child.status, 1);
  assert.match(child.stderr, /PORT must be a TCP port/);
  assert.equal(child.stdout, '');
});

test('reports a busy loopback port instead of signalling readiness', async (t) => {
  const server = await startServer('0');
  t.after(() => stop(server));
  const child = spawnSync(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(server.address().port) },
    encoding: 'utf8',
    timeout: 3000
  });
  assert.ifError(child.error);
  assert.equal(child.status, 1);
  assert.match(child.stderr, /Could not start the Express lesson server/);
  assert.equal(child.stdout, '');
});
