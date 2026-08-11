# Express.js Hands-On

Runnable, topic-by-topic companion code for the [Express.js guide](https://varunjakkampudi-tech.github.io/training/expressjs.html) in the [Tech Learning Library](https://github.com/varunjakkampudi-tech/training).

One Express app, one router file per topic, all mounted under `/api/<topic>`.

## Running

```bash
npm install
npm start
# server: http://localhost:4004
```

## Topics

| Endpoint | File | Topic |
|---|---|---|
| `GET /api/routing` | `routing.js` | Path/query params, all HTTP verbs, `.route()` chaining |
| `GET /api/middleware` | `middleware.js` | Custom middleware, execution order, short-circuiting |
| `GET /api/request-response` | `request-response.js` | Headers, status codes, content negotiation |
| `GET /api/mvc-pattern` | `mvc-pattern.js` | Controller → service → model layering |
| `POST /api/validation/signup` | `validation.js` | Input validation middleware |
| `GET /api/error-handling` | `error-handling.js` | Async wrapper + central error handler |
| `POST /api/auth/login` | `auth-jwt.js` | JWT issue/verify, role-based guard |
| `GET /api/security` | `security-hardening.js` | helmet, CORS, XSS/SQLi-safe patterns |
| `GET /api/rate-limiting` | `rate-limiting.js` | Per-IP request throttling |
| `POST /api/upload/single` | `file-upload.js` | multer file uploads with limits/filters |
| `GET /api/logging` | `logging.js` | morgan HTTP logs + structured JSON logs |

## Try it

```bash
curl http://localhost:4004/api/routing/users/42?verbose=true

curl -X POST http://localhost:4004/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"aria@example.com","password":"password123"}'
```
