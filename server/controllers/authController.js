const { db } = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { HttpError, text } = require("../utils/http");

const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email });

const signIn = (user) =>
  jwt.sign({ userId: user.id }, process.env.JWT_SECRET, { expiresIn: "7d" });

// Accounts made before emails were lowercased are still found by their exact email.
const findByEmail = async (email) =>
  (await db().user.findUnique({ where: { email } })) ||
  db().user.findUnique({ where: { email: email.toLowerCase() } });

exports.registerUser = async (req, res) => {
  const name = text(req.body.name, "Name", { max: 80 });
  const email = text(req.body.email, "Email", { max: 200 });
  const password = req.body.password;

  if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, "Enter a valid email address.");
  if (typeof password !== "string" || password.length < 8)
    throw new HttpError(400, "Password must have at least 8 characters.");
  if (Buffer.byteLength(password) > 72)
    throw new HttpError(400, "Password is too long. Use 72 characters or fewer.");
  if (await findByEmail(email)) throw new HttpError(400, "User already exists");

  const user = await db().user.create({
    data: {
      name,
      email: email.toLowerCase(),
      password: await bcrypt.hash(password, 10),
    },
  });

  res.status(201).json({
    success: true,
    message: "User registered",
    token: signIn(user),
    user: publicUser(user),
  });
};

exports.loginUser = async (req, res) => {
  const email = text(req.body.email, "Email", { max: 200 });
  const password = req.body.password;
  if (typeof password !== "string" || !password)
    throw new HttpError(400, "Password is required.");

  const user = await findByEmail(email);
  const ok = user && (await bcrypt.compare(password, user.password));
  // One message for both cases, so nobody can test which emails have an account.
  if (!ok) throw new HttpError(400, "Wrong email or password.");

  res.status(200).json({ success: true, token: signIn(user), user: publicUser(user) });
};
