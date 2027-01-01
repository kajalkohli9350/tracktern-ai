const express = require("express");
const protect = require("../middleware/authMiddleware");
const ai = require("../controllers/aiController");
const { aiLimit, evalLimit } = require("../middleware/limits");

const router = express.Router();
router.use(protect);

router.get("/status", ai.status);
router.get("/dashboard", ai.dashboard);
router.post("/decide", ai.decide);
router.post("/extract", aiLimit, ai.extract);
router.get("/history", ai.history);
router.delete("/history", ai.clearHistory);
router.post("/ask", aiLimit, ai.ask);
router.get("/interview/:id", ai.interview);
router.post("/interview/:id", aiLimit, ai.scoreAnswer);
router.get("/quality", ai.quality);
router.post("/quality", evalLimit, ai.runEval);

module.exports = router;
