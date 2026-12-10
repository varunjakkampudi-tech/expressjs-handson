// Topic: Validation — reject bad input at the boundary before it reaches business logic.
const express = require("express");
const router = express.Router();

// A tiny hand-rolled schema validator (in real apps: zod/joi/express-validator)
function validate(schema) {
  return (req, res, next) => {
    const { body } = req;
    // Express 5 leaves req.body undefined when no body was parsed.
    if (body === undefined || body === null || typeof body !== "object" || Array.isArray(body)) {
      return res.status(400).json({ errors: ["Request body must be a JSON object"] });
    }

    const errors = [];
    for (const [field, rule] of Object.entries(schema)) {
      const value = body[field];
      if (rule.required && (value === undefined || value === null)) {
        errors.push(`${field} is required`);
        continue;
      }
      if (value !== undefined && rule.type && typeof value !== rule.type) {
        errors.push(`${field} must be a ${rule.type}`);
        continue; // range checks only apply to values of the expected type
      }
      if (value !== undefined && rule.min !== undefined && value < rule.min) {
        errors.push(`${field} must be >= ${rule.min}`);
      }
    }
    if (errors.length) return res.status(400).json({ errors });
    next();
  };
}

const signupSchema = {
  email: { required: true, type: "string" },
  age: { required: true, type: "number", min: 13 },
};

router.post("/signup", express.json(), validate(signupSchema), (req, res) => {
  res.status(201).json({ created: req.body });
});

module.exports = router;
