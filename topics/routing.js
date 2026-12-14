// Topic: Routing — path/query/params, all HTTP verbs, route chaining.
const express = require("express");
const router = express.Router();

router.get("/", (req, res) => {
  const usersPath = `${req.baseUrl}/users`;
  res.json({
    topic: "routing",
    try: [`${usersPath}/42?verbose=true`, `POST ${usersPath}`],
  });
});

// Route params
router.get("/users/:id", (req, res) => {
  res.json({ id: req.params.id, verbose: req.query.verbose === "true" });
});

// Multiple params + optional query
router.get("/users/:id/orders/:orderId", (req, res) => {
  res.json({ userId: req.params.id, orderId: req.params.orderId });
});

router.post("/users", express.json(), (req, res) => {
  res.status(201).json({ created: req.body });
});

router.put("/users/:id", express.json(), (req, res) => {
  res.json({ updated: req.params.id, data: req.body });
});

router.delete("/users/:id", (req, res) => {
  res.status(204).end(); // no body on 204
});

// Route chaining with .route()
router.route("/products/:id")
  .get((req, res) => res.json({ action: "get product", id: req.params.id }))
  .patch(express.json(), (req, res) => res.json({ action: "patch product", id: req.params.id, body: req.body }));

module.exports = router;
