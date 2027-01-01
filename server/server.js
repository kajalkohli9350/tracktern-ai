require("dotenv").config();

const { connectDB } = require("./config/db");
const app = require("./app");

for (const name of ["DATABASE_URL", "JWT_SECRET"]) {
  if (!process.env[name]) {
    console.error(`Set ${name} in server/.env. See .env.example.`);
    process.exit(1);
  }
}

const PORT = process.env.PORT || 5000;

// Accept requests only after the database is ready.
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on ${PORT}`));
});
