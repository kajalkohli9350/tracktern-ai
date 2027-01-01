const { PrismaClient, Prisma } = require("@prisma/client");

let client;
// Created on first use, so tests can set DATABASE_URL first.
const db = () => (client ??= new PrismaClient());

const connectDB = async () => {
  try {
    await db().$connect();
    console.log("PostgreSQL Connected");
  } catch (error) {
    console.log(error.message);
    process.exit(1);
  }
};

const disconnectDB = async () => {
  await client?.$disconnect();
  client = undefined;
};

// Gives a row the shape the API has always sent: `_id` and `user`.
const doc = (row) => {
  if (!row) return row;
  const { id, userId, ...rest } = row;
  return { _id: id, ...rest, user: userId };
};

module.exports = { db, doc, connectDB, disconnectDB, Prisma };
