# Express.js Hands-On

Runnable, topic-by-topic companion code for the [Express.js guide](https://varunjakkampudi-tech.github.io/training/expressjs.html) in the [Tech Learning Library](https://github.com/varunjakkampudi-tech/training).

One Express app, one router file per topic, all mounted under `/api/<topic>`. The [request-flow guide](docs/request-flow.md) shows which middleware runs, when it stops, and how to verify the resulting HTTP behavior.

## Run the local lab

Use a current Node.js LTS release and npm.

```sh
npm ci
npm start
```

Open `http://127.0.0.1:4004/` to see the route index. The lab listens only on
IPv4 loopback; do not expose these teaching routes or use real credentials.
Set `PORT` to a number from 1 to 65535 for a different port, or to `0` to let
the OS pick an available port. The server prints the assigned URL. Stop it
with Ctrl+C.

Start with [routing](topics/routing.js), follow [the MVC example](topics/mvc-pattern.js), then compare [the error-handling lesson](topics/error-handling.js) with the central handler in [server.js](server.js). The server mounts each lesson under `/api/<topic>` and handles unmatched requests after the routers. The shared error middleware returns a stable malformed-JSON response and never sends internal 5xx details to the client.

These examples teach isolated concepts. Keep the server on loopback and use disposable credentials and files.

The [upload lesson](topics/file-upload.js) reads files only to return their names and byte counts. Files are held only in request memory, with a 2 MiB cap per file and up to five files in a multi-file request. No copy is saved to disk. The extension check is a teaching example, not production file validation.

## Tests

Run `npm test` from a second terminal or after stopping the lab. The tests start
their own temporary loopback listeners and cover startup, signup validation,
request and response semantics, content negotiation, MVC transfers, uploads, and error responses.

## Topics

| Endpoint | File | Topic |
|---|---|---|
| `GET /api/routing` | `routing.js` | Path/query params, all HTTP verbs, `.route()` chaining |
| `GET /api/middleware` | `middleware.js` | Custom middleware, execution order, short-circuiting |
| `GET /api/request-response` | `request-response.js` | Headers, status codes, content negotiation |
| [`GET /api/mvc-pattern/users/1`](docs/request-flow.md#mvc-service-example) | `mvc-pattern.js` | Controller → service → model layering |
| `POST /api/validation/signup` | `validation.js` | Required fields, nonblank email input, and safe-integer age (13 or older) |
| `GET /api/error-handling` | `error-handling.js` | Express 5 promise rejection, callback forwarding, and central error handling |
| `POST /api/auth/login` | `auth-jwt.js` | JWT issue/verify, role-based guard |
| `GET /api/security` | `security-hardening.js` | helmet, CORS, XSS/SQLi-safe patterns |
| `GET /api/rate-limiting` | `rate-limiting.js` | Per-IP request throttling |
| `POST /api/upload/single` | `file-upload.js` | multer file uploads with limits/filters |
| `GET /api/logging` | `logging.js` | morgan method/status/timing + structured JSON events (no raw URL or client IP) |

## Try it

The signup lesson checks only that the email input is nonblank, not that it is
a valid or verified address. It requires a safe integer age of at least 13;
JSON numbers can still parse to nonfinite or imprecise JavaScript values.

```bash
curl http://127.0.0.1:4004/api/routing/users/42?verbose=true

curl -i http://127.0.0.1:4004/api/request-response/negotiate \
  -H "Accept: text/plain;q=0.2, application/json;q=0.8"

curl -X POST http://127.0.0.1:4004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aria@example.com","password":"password123"}'
```

The negotiation example returns JSON for the weighted request above. Check
`Vary: Accept`, which tells caches that the requested representation matters.
If neither offered format is acceptable, this lab returns a **406** with a
plain-text diagnostic, not a successful representation. See the
[Express 5 response API](https://expressjs.com/en/5x/api/response/#resformat).


### Revalidate a negotiated response

1. Run the weighted request above and copy the response's entire `ETag` value,
   including its quotation marks and any `W/` prefix.
2. Run it again with the same `Accept` and add `-H 'If-None-Match: …'`, replacing
   the ellipsis with that value. Expect **304** with no body; the client may
   reuse the stored JSON. The response still includes `ETag` and `Vary: Accept`.
3. Keep that JSON validator but switch to `-H 'Accept: text/plain'`. Expect
   **200** with a text body and a different validator. A validator describes the
   selected representation; it is not a version number for the URL itself.

Here `Cache-Control: no-cache` permits storage but requires validation before
reuse; it does not mean `no-store`. Express still builds the response to
compute its validator in this lab: **304** saves the response-body transfer,
not necessarily server work. This is a local HTTP exercise, not a CDN or
authenticated caching policy. See [RFC 9110: If-None-Match](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.2)
and [RFC 9111: response no-cache](https://www.rfc-editor.org/rfc/rfc9111.html#section-5.2.2.4).
