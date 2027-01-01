const express = require("express");
const protect = require("../middleware/authMiddleware");
const applications = require("../controllers/applicationController");
const { aiLimit } = require("../middleware/limits");

const router = express.Router();
router.use(protect);

router.get("/", applications.getApplications);
router.post("/add", aiLimit, applications.addApplication);
router.get("/:id", applications.getApplication);
router.put("/:id", applications.updateApplication);
router.delete("/:id", applications.deleteApplication);
router.post("/:id/restore", applications.restoreApplication);
router.post("/:id/match", aiLimit, applications.matchApplication);
router.post("/:id/suggestion", applications.applySuggestion);

module.exports = router;
