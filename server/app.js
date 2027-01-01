const express = require("express");
const cors = require("cors");
const errorHandler = require("./middleware/errorHandler");

const app = express();

// Render puts one proxy in front of the server. This gives the real client IP.
app.set("trust proxy", 1);
app.use(cors());
app.use(express.json({ limit: "200kb" }));
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

app.get("/", (req, res) => res.send("Tracktern AI API"));
app.use("/api/auth", require("./routes/authroutes"));
app.use("/api/applications", require("./routes/applicationRoutes"));
app.use("/api/sources", require("./routes/sourceRoutes"));
app.use("/api/ai", require("./routes/aiRoutes"));

app.use((req, res) => res.status(404).json({ message: "Not found." }));
app.use(errorHandler);

module.exports = app;
