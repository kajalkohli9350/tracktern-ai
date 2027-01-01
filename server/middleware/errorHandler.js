// eslint-disable-next-line no-unused-vars
module.exports = (err, req, res, next) => {
  // Prisma error codes: missing record, missing owner, duplicate value.
  if (err.code === "P2025")
    return res.status(404).json({ message: "Not found." });
  if (err.code === "P2003")
    return res.status(401).json({ message: "Your session has ended. Please log in again." });
  if (err.code === "P2002")
    return res.status(409).json({ message: "This already exists." });
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    message: status >= 500 ? "Something went wrong. Please try again." : err.message,
  });
};
