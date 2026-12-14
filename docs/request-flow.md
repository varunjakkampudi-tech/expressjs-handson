# Request and middleware flow

[server.js](../server.js) starts a single Express app on `127.0.0.1`. Its
root route returns an index of the lesson mount points. Each lesson owns its
router, so JSON parsing, logging, and validation depend on the route; the app
does not install a global JSON parser or logger.

## Follow a middleware request

In [the middleware lesson](../topics/middleware.js), the router records when
the request started, attaches a response-finish listener, then continues to
the matching route. On `GET /api/middleware/protected`, a route-specific
check either sends HTTP 403 and stops the normal chain, or calls `next()` so
the handler can send HTTP 200. The finish listener logs for either response.

```mermaid
flowchart TD
    A["GET /api/middleware/protected"] --> B["Express matches /api/middleware"]
    B --> C["Record start time, call next()"]
    C --> D["Attach a response-finish listener, call next()"]
    D --> E{"Demo user agent matches?"}
    E -->|Yes| F["Send 403 and stop"]
    E -->|No| G["Call next(), then route sends 200"]
    F --> H["Response finishes and timing is logged"]
    G --> H
```

## Follow a signup request

[Signup validation](../topics/validation.js) installs `express.json()` on
that route, then validates the parsed body. Well-formed input that fails the
rules gets HTTP 400 with an `errors` array. A valid body gets HTTP 201. A
JSON parser error skips the normal handler and reaches the app's error
middleware, which returns HTTP 400 with `Invalid JSON request body`.

The app fallback returns HTTP 404 JSON when routers fall through without a
match. The [error lesson](../topics/error-handling.js) also has its own 404
within that router. Errors passed to the central handler use its JSON
format; internal 5xx errors reaching it are logged by status and get a
generic message. If headers are already sent, it delegates to Express.
Some lessons have their own error handlers, so these rules do not describe
every error response in every router.

## Compare three paths into the error handler

Express 5 catches throws from a synchronous handler and rejections from
promises returned by a handler, including an `async` function. It does not
automatically receive an error from a separate scheduled callback; the
callback must pass its error to `next(error)` or be joined to the returned
promise. See [Express 5 error handling](https://expressjs.com/en/5x/guide/error-handling/).

| Request under `/api/error-handling` | How the error is forwarded | Response |
| --- | --- | --- |
| `GET /boom` | Synchronous throw | 400, lesson message |
| `GET /boom-async` | Rejected promise returned by the async handler | 500, generic message |
| `GET /boom-callback` | Scheduled callback calls `next(error)` | 422, lesson message |

## Verify through the running app

Start the server using the [local lab commands](../README.md#run-the-local-lab).
Use these examples in a POSIX shell; Windows users can use `curl.exe` with
PowerShell-appropriate JSON quoting. These requests use only synthetic data.

```bash
curl -i http://127.0.0.1:4004/api/middleware/protected
curl -i -A 'BadBot-demo' http://127.0.0.1:4004/api/middleware/protected
curl -i -X POST http://127.0.0.1:4004/api/validation/signup \
  -H 'Content-Type: application/json' \
  --data '{"email":"learner@example.test","age":25}'
```

Expect **200**, **403**, and **201**, respectively. Look at the server
terminal for the two middleware timing lines. To inspect route discovery and
baseline HTTP behavior without launching a separate server, run `npm test`.

## MVC service example

In a fresh lab process, the in-memory model seeds Aria (ID 1, balance 100)
and Devi (ID 2, balance 50). Read their state and transfer 25 example units:

```sh
curl -i http://127.0.0.1:4004/api/mvc-pattern/users/1
curl -i http://127.0.0.1:4004/api/mvc-pattern/users/2
curl -i http://127.0.0.1:4004/api/mvc-pattern/transfer \
  -H 'Content-Type: application/json' \
  --data '{"fromId":1,"toId":2,"amount":25}'
```

The controller parses the HTTP body and delegates to the service. The
service finds both users, checks the source balance, and updates both model
records. The response shows balances of 75 and 75; a subsequent attempt to
transfer 80 returns 400 and leaves both balances unchanged. Restart the lab
process to restore its initial in-memory state.

## Lab boundaries

The user-agent check is an example of ordering, not access control. The
[MVC lesson](../topics/mvc-pattern.js) uses in-memory example state, not a
database or a real transaction. The [upload lesson](../topics/file-upload.js)
only returns upload metadata, filters extensions, and buffers file contents
in memory for the request; it does not persist or scan files. Keep the
listener local and use disposable data.
