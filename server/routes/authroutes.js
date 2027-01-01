const express = require("express");
const { registerUser, loginUser } = require("../controllers/authController");
const { authLimit } = require("../middleware/limits");

const router = express.Router();

router.post("/register", authLimit, registerUser);
router.post("/login", authLimit, loginUser);

module.exports = router;
