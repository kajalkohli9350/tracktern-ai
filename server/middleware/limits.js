const rateLimit = require("./rateLimit");

const MINUTE = 60 * 1000;
exports.authLimit = rateLimit({ limit: 30, windowMs: 15 * MINUTE, message: "Too many attempts. Try again in 15 minutes." });
exports.aiLimit = rateLimit({ limit: 20, windowMs: MINUTE, message: "Too many AI requests. Wait a minute and try again." });
exports.evalLimit = rateLimit({ limit: 10, windowMs: 10 * MINUTE, message: "Too many test runs. Try again in 10 minutes." });
