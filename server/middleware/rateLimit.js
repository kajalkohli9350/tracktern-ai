// A small in-memory limiter. Enough for one server process.
module.exports = ({ limit, windowMs, message }) => {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [key, hit] of hits) if (hit.until < now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const key = req.user?.userId || req.ip;
    const now = Date.now();
    let hit = hits.get(key);
    if (!hit || hit.until < now) hits.set(key, (hit = { count: 0, until: now + windowMs }));
    hit.count += 1;
    if (hit.count > limit) return res.status(429).json({ message });
    next();
  };
};
