// An error that is safe to show to the user.
class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const text = (value, name, { max = 5000, required = true } = {}) => {
  if (value === undefined || value === null || value === "") {
    if (required) throw new HttpError(400, `${name} is required.`);
    return "";
  }
  if (typeof value !== "string") throw new HttpError(400, `${name} must be text.`);
  // PostgreSQL does not accept the NUL character in text.
  const clean = value.replaceAll("\u0000", "").trim();
  if (required && !clean) throw new HttpError(400, `${name} is required.`);
  if (clean.length > max)
    throw new HttpError(400, `${name} is too long. The limit is ${max} characters.`);
  return clean;
};

module.exports = { HttpError, text };
