// Topic: File Upload — multer for multipart/form-data.
const express = require("express");
const multer = require("multer");
const path = require("path");
const router = express.Router();

const upload = multer({
  // The demo only returns metadata; do not persist uploads.
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB cap — always set a limit
  fileFilter(req, file, cb) {
    const allowed = [".png", ".jpg", ".jpeg", ".pdf"];
    cb(null, allowed.includes(path.extname(file.originalname).toLowerCase()));
  },
});

router.post("/single", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file, or file type rejected" });
  res.json({ uploaded: { name: req.file.originalname, size: req.file.size } });
});

router.post("/multiple", upload.array("files", 5), (req, res) => {
  res.json({ uploaded: (req.files || []).map((f) => ({ name: f.originalname, size: f.size })) });
});

// Error handler specific to multer errors (file too large, wrong field name, etc.)
router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) return res.status(400).json({ error: err.message });
  next(err);
});

module.exports = router;
