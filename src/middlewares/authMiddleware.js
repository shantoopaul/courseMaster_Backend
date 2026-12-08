// middleware to authenticate JWT tokens
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const authMiddleware = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header) {
    return res.status(401).json({ message: "Not authorized" });
  }

  const token = header.startsWith("Bearer ") ? header.split(" ")[1] : header;

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    // BUG-004 fix: reject invalid/expired tokens with 401
    return res.status(401).json({ message: "Not authorized" });
  }

  try {
    // BUG-009 fix: enforce ban even for existing valid tokens
    const user = await User.findById(decoded.id).select("isBanned role");
    if (!user) return res.status(401).json({ message: "Not authorized" });
    if (user.isBanned) {
      return res.status(403).json({ message: "Your account has been banned" });
    }

    req.user = { id: decoded.id, role: user.role };
    next();
  } catch {
    return res.status(500).json({ message: "Authentication error" });
  }
};

module.exports = authMiddleware;