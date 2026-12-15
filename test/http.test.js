'use strict';
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { request } = require('node:http');
const { createInterface } = require('node:readline');
const { mkdtemp, readdir, realpath, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { dirname, join } = require('node:path');
const { once } = require('node:events');
const { after, before, test } = require('node:test');
let serverProcess;
let baseUrl;
let uploadTemp;
before(async () => {
  uploadTemp = await mkdtemp(join(await realpath(tmpdir()), 'express-lesson-test-'));
  serverProcess = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: '0', TEMP: uploadTemp, TMP: uploadTemp, TMPDIR: uploadTemp },
    stdio: ['ignore', 'pipe', 'pipe']
  });

  // Let the learner's actual CLI bind an ephemeral port. A probed-and-closed
  // port is not reserved, and an HTTP response alone does not identify its owner.
  const lines = createInterface({ input: serverProcess.stdout, crlfDelay: Infinity });
  const cleanup = new AbortController();
  const signal = AbortSignal.any([cleanup.signal, AbortSignal.timeout(5000)]);
  serverProcess.stderr.resume();
  try {
    const [line] = await Promise.race([
      once(lines, 'line', { signal }),
      once(serverProcess, 'exit', { signal }).then(([code, exitSignal]) => {
        throw new Error(`Express CLI exited before readiness (${exitSignal ?? code})`);
      })
    ]);
    const ready = /^Express hands-on server: (http:\/\/127\.0\.0\.1:([0-9]+)\/)$/u.exec(line);
    assert.ok(ready && Number(ready[2]) > 0, 'CLI must announce its bound loopback port');
    baseUrl = new URL(ready[1]).origin;
  } finally {
    cleanup.abort();
    lines.close();
    // Continue draining child output for the lifetime of the integration tests.
    serverProcess.stdout.resume();
  }
});
after(async () => {
  if (serverProcess && serverProcess.exitCode === null && serverProcess.signalCode === null) {
    const exited = once(serverProcess, 'exit');
    serverProcess.kill();
    await exited;
  }
  if (uploadTemp) {
    const resolved = await realpath(uploadTemp);
    assert.equal(dirname(resolved), await realpath(tmpdir()));
    assert.match(resolved, /express-lesson-test-[\w]+$/);
    await rm(resolved, { recursive: true });
  }
});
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
test('signup returns a client error when the request has no body', async () => {
  const { response, body } = await jsonResponse('/api/validation/signup', { method: 'POST' });
  assert.equal(response.status, 400);
  assert.deepEqual(body, { errors: ['Request body must be a JSON object'] });
});
test('signup requires a JSON object rather than an array', async () => {
  const { response, body } = await jsonResponse('/api/validation/signup', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify([]),
  });
  assert.equal(response.status, 400);
  assert.deepEqual(body, { errors: ['Request body must be a JSON object'] });
});
test('signup rejects wrong types and ages below the minimum', async () => {
  const underage = await jsonResponse('/api/validation/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'learner@example.com', age: 12 }) });
  assert.equal(underage.response.status, 400);
  assert.deepEqual(underage.body.errors, ['age must be >= 13']);
  const wrongType = await jsonResponse('/api/validation/signup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'learner@example.com', age: '12' }) });
  assert.equal(wrongType.response.status, 400);
  assert.deepEqual(wrongType.body.errors, ['age must be a number']);
});
test('malformed JSON is rejected by the request parser', async () => {
  const response = await fetch(`${baseUrl}/api/request-response/echo`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{' });
  assert.equal(response.status, 400);
  const body = await response.json();
  assert.deepEqual(body, { error: 'Invalid JSON request body' });
});
test('logging emits diagnostic status without recording the raw request URL', async () => {
  const marker = 'synthetic-query-marker';
  let output = '';
  const ready = new AbortController();
  const timeout = AbortSignal.timeout(3000);
  const collect = (chunk) => {
    output += chunk;
    // Both the original development format and the redacted format emit GET
    // and this response's 500 status on the access-log line.
    if (output.split('\n').some((line) => /\bGET\b.*\b500\b/.test(line))) ready.abort();
  };
  serverProcess.stdout.on('data', collect);
  try {
    const emitted = once(AbortSignal.any([ready.signal, timeout]), 'abort');
    const { response, body } = await jsonResponse(`/api/logging/error-demo?note=${marker}`);
    assert.equal(response.status, 500);
    assert.deepEqual(body, { error: 'simulated' });
    await emitted;
    assert.ok(ready.signal.aborted, 'access log must include the HTTP method and status');
    assert.match(output, /"level":"error"/);
    assert.ok(!output.includes(marker), 'access log must not include raw request URL data');
  } finally {
    serverProcess.stdout.off('data', collect);
  }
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
test('a scheduled callback explicitly forwards its error to the shared JSON handler', async () => {
  const { response, body } = await jsonResponse('/api/error-handling/boom-callback', {
    signal: AbortSignal.timeout(1500),
  });
  assert.equal(response.status, 422);
  assert.deepEqual(body, { error: 'Callback error example' });
  const ready = await jsonResponse('/api/error-handling/ok');
  assert.equal(ready.response.status, 200);
  assert.deepEqual(ready.body, { status: 'healthy' });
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
test('content negotiation follows weights and varies on Accept', async () => {
  const cases = [
    ['text/plain;q=0.2, application/json;q=0.8', 'application/json', { response: 'json' }],
    ['application/json;q=0.2, text/plain;q=0.8', 'text/plain', 'plain text response'],
    ['application/json;q=0, text/*;q=0.4', 'text/plain', 'plain text response'],
    ['application/json;q=0, text/plain;q=0', 'text/plain', 'Not Acceptable', 406],
  ];

  for (const [accept, type, body, status = 200] of cases) {
    const response = await fetch(`${baseUrl}/api/request-response/negotiate`, { headers: { accept } });
    assert.equal(response.status, status, accept);
    assert.equal(response.headers.get('content-type')?.split(';')[0], type, accept);
    const vary = response.headers.get('vary')?.toLowerCase().split(',').map((name) => name.trim());
    assert.ok(vary?.includes('accept'), accept);
    assert.deepEqual(type === 'application/json' ? await response.json() : await response.text(), body, accept);
  }
});
// Fetch can add request cache directives when an explicit validator is present.
// Use raw HTTP here so the learner-supplied headers are the only cache inputs.
async function negotiate(accept, validator, method = 'GET') {
  const headers = { accept };
  if (validator !== undefined) headers['if-none-match'] = validator;
  return new Promise((resolve, reject) => {
    const req = request(`${baseUrl}/api/request-response/negotiate`, { headers, method }, (res) => {
      res.setEncoding('utf8');
      let body = '';
      res.on('data', (chunk) => { body += chunk; });
      res.once('error', reject);
      res.once('end', () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.once('error', reject);
    req.setTimeout(3000, () => req.destroy(new Error('Negotiation request timed out')));
    req.end();
  });
}

test('negotiated GET revalidates the selected representation without retransmitting it', async () => {
  const json = await negotiate('application/json');
  assert.equal(json.status, 200);
  assert.equal(json.headers['cache-control'], 'no-cache');
  assert.match(json.headers.etag, /^(?:W\/)?"[^"]+"$/);
  assert.deepEqual(JSON.parse(json.body), { response: 'json' });

  const unchanged = await negotiate('application/json', json.headers.etag);
  assert.equal(unchanged.status, 304);
  assert.equal(unchanged.body, '');
  assert.equal(unchanged.headers.etag, json.headers.etag);
  assert.equal(unchanged.headers['cache-control'], 'no-cache');
  assert.equal(unchanged.headers.vary, 'Accept');

  const text = await negotiate('text/plain', json.headers.etag);
  assert.equal(text.status, 200);
  assert.equal(text.body, 'plain text response');
  assert.notEqual(text.headers.etag, json.headers.etag);
  assert.equal(text.headers['cache-control'], 'no-cache');

  const head = await negotiate('text/plain', text.headers.etag, 'HEAD');
  assert.equal(head.status, 304);
  assert.equal(head.body, '');
  assert.equal(head.headers.etag, text.headers.etag);

  const unsupported = await negotiate('application/xml', json.headers.etag);
  assert.equal(unsupported.status, 406);
  assert.equal(unsupported.body, 'Not Acceptable');
});

test('unknown paths use the JSON 404 response', async () => {
  const { response, body } = await jsonResponse('/not-a-topic');
  assert.equal(response.status, 404);
  assert.deepEqual(body, { error: 'Not found' });
});


const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ipz8AAAAASUVORK5CYII=', 'base64');
function appendPng(form, field, filename) {
  form.append(field, new Blob([png], { type: 'image/png' }), filename);
}
test('single upload returns metadata without creating a lasting temporary file', async () => {
  const form = new FormData();
  appendPng(form, 'file', 'sample.png');
  const { response, body } = await jsonResponse('/api/upload/single', { method: 'POST', body: form });
  assert.equal(response.status, 200);
  assert.deepEqual(await readdir(uploadTemp), []);
  assert.deepEqual(body, { uploaded: { name: 'sample.png', size: png.length } });
});
test('multi-file uploads also return metadata without retaining a temporary copy', async () => {
  const form = new FormData();
  appendPng(form, 'files', 'first.png');
  appendPng(form, 'files', 'second.png');
  const { response, body } = await jsonResponse('/api/upload/multiple', { method: 'POST', body: form });
  assert.equal(response.status, 200);
  assert.deepEqual(await readdir(uploadTemp), []);
  assert.deepEqual(body, { uploaded: [
    { name: 'first.png', size: png.length },
    { name: 'second.png', size: png.length },
  ] });
});



test('upload still rejects an oversized file at the existing limit', async () => {
  const form = new FormData();
  form.append('file', new Blob([Buffer.alloc(2 * 1024 * 1024 + 1)], { type: 'image/png' }), 'oversized.png');
  const { response, body } = await jsonResponse('/api/upload/single', { method: 'POST', body: form });
  assert.equal(response.status, 400);
  assert.equal(body.error, 'File too large');
  assert.deepEqual(await readdir(uploadTemp), []);
});

test('signup rejects blank email values without normalizing submitted data', async () => {
  for (const email of ['', ' \t ']) {
    const { response, body } = await jsonResponse('/api/validation/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, age: 13 }),
    });
    assert.equal(response.status, 400);
    assert.deepEqual(body.errors, ['email must not be blank']);
  }
});

test('signup rejects fractional, nonfinite and unsafe ages', async () => {
  for (const age of ['13.5', '1e309', '9007199254740992']) {
    const { response, body } = await jsonResponse('/api/validation/signup', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: `{"email":"learner@example.com","age":${age}}`,
    });
    assert.equal(response.status, 400);
    assert.deepEqual(body.errors, ['age must be a safe integer']);
  }
});

test('MVC lesson transfers between two seeded users and preserves their total', async () => {
  const headers = { 'content-type': 'application/json' };
  const transfer = (amount) => jsonResponse('/api/mvc-pattern/transfer', {
    method: 'POST',
    headers,
    body: JSON.stringify({ fromId: 1, toId: 2, amount }),
  });
  const user = (id) => jsonResponse(`/api/mvc-pattern/users/${id}`);

  const initialFrom = await user(1);
  assert.equal(initialFrom.response.status, 200);
  assert.deepEqual(initialFrom.body, { id: 1, name: 'Aria', balance: 100 });

  const { response, body } = await transfer(25);
  assert.equal(response.status, 200);
  assert.deepEqual(body, {
    from: { id: 1, name: 'Aria', balance: 75 },
    to: { id: 2, name: 'Devi', balance: 75 },
  });

  const decline = await transfer(80);
  assert.equal(decline.response.status, 400);
  assert.deepEqual(decline.body, { error: 'Insufficient funds' });
  assert.deepEqual((await user(1)).body, body.from);
  assert.deepEqual((await user(2)).body, body.to);
});

test('routing discovery links resolve under the mounted topic', async () => {
  const { response, body } = await jsonResponse('/api/routing');
  assert.equal(response.status, 200);
  assert.equal(body.try[0], '/api/routing/users/42?verbose=true');
  assert.equal(body.try[1], 'POST /api/routing/users');
  const demo = await jsonResponse(body.try[0]);
  assert.equal(demo.response.status, 200);
  assert.deepEqual(demo.body, { id: '42', verbose: true });
});

test('MVC transfer validates the amount before changing either balance', async () => {
  const original = await Promise.all([1, 2].map((id) => jsonResponse(`/api/mvc-pattern/users/${id}`)));
  const transfer = (amount) => jsonResponse('/api/mvc-pattern/transfer', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ fromId: 1, toId: 2, amount }),
  });
  for (const amount of [undefined, null, '10', 0, 1.5]) {
    const invalid = await transfer(amount);
    assert.equal(invalid.response.status, 400);
    assert.deepEqual(invalid.body, { error: 'Amount must be a positive whole number' });
  }
  const unchanged = await Promise.all([1, 2].map((id) => jsonResponse(`/api/mvc-pattern/users/${id}`)));
  assert.deepEqual(unchanged.map(({ body }) => body), original.map(({ body }) => body));
  const valid = await transfer(10);
  assert.equal(valid.response.status, 200);
  assert.equal(valid.body.from.balance, original[0].body.balance - 10);
  assert.equal(valid.body.to.balance, original[1].body.balance + 10);
});
