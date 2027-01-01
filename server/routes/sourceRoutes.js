const express = require("express");
const protect = require("../middleware/authMiddleware");
const sources = require("../controllers/sourceController");

const router = express.Router();
router.use(protect);

router.get("/", sources.list);
router.post("/", sources.create);
router.post("/search", sources.search);
router.post("/read-pdf", express.raw({ type: "application/pdf", limit: "5mb" }), sources.readPdf);
router.put("/:id", sources.update);
router.delete("/:id", sources.remove);

module.exports = router;
