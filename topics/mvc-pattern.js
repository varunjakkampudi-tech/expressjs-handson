// Topic: MVC & Services — controller stays thin, service holds business logic.
const express = require("express");
const router = express.Router();

// ---- "model" (in-memory for the demo) ----
const users = [
  { id: 1, name: "Aria", balance: 100 },
  { id: 2, name: "Devi", balance: 50 },
];

// ---- service layer: business logic, framework-agnostic, easy to unit test ----
const userService = {
  findById(id) {
    const user = users.find((u) => u.id === Number(id));
    if (!user) throw Object.assign(new Error("User not found"), { status: 404 });
    return user;
  },
  transfer(fromId, toId, amount) {
    if (!Number.isSafeInteger(amount) || amount <= 0) {
      throw Object.assign(new Error("Amount must be a positive whole number"), { status: 400 });
    }
    const from = this.findById(fromId);
    const to = this.findById(toId);
    if (from.balance < amount) throw Object.assign(new Error("Insufficient funds"), { status: 400 });
    from.balance -= amount;
    to.balance += amount;
    return { from, to };
  },
};

// ---- controller layer: only HTTP concerns — parse request, call service, send response ----
router.get("/users/:id", (req, res, next) => {
  try {
    res.json(userService.findById(req.params.id));
  } catch (e) { next(e); } // forward to the central error handler
});

router.post("/transfer", express.json(), (req, res, next) => {
  try {
    const { fromId, toId, amount } = req.body;
    res.json(userService.transfer(fromId, toId, amount));
  } catch (e) { next(e); }
});

router.use((err, req, res, next) => {
  res.status(err.status || 500).json({ error: err.message });
});

module.exports = router;
