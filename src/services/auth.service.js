// authentication service
const bcrypt = require("bcrypt");
const User = require("../models/User");
const generateToken = require("../utils/generateToken");
const { sendWelcomeEmail } = require("./email.service");

const register = async ({ name, email, password, adminKey }) => {
  const exists = await User.findOne({ email });
  if (exists) throw new Error("Email already registered");

  const passwordHash = await bcrypt.hash(password, 10);

  // BUG-008 fix: verify adminKey; never trust a client-supplied role.
  let role = "student";
  if (typeof adminKey !== "undefined" && adminKey !== null && adminKey !== "") {
    const expectedKey = process.env.ADMIN_REGISTRATION_KEY;
    if (!expectedKey) throw new Error("Admin registration is disabled");
    if (adminKey !== expectedKey) throw new Error("Invalid admin key");
    role = "admin";
  }

  const user = await User.create({ name, email, passwordHash, role });
  const token = generateToken({ id: user._id, role: user.role });

  sendWelcomeEmail(user.email, user.name).catch((err) => {
    console.error("Email sending failed (non-critical):", err.message);
  });

  return {
    token,
    user: { id: user._id, name: user.name, email: user.email, role: user.role },
  };
};

const login = async ({ email, password }) => {
  const user = await User.findOne({ email });
  if (!user) throw new Error("Invalid email or password");

  // BUG-001 fix: proper bcrypt comparison
  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) throw new Error("Invalid email or password");

  // BUG-009 fix: block banned users
  if (user.isBanned) {
    const err = new Error("Your account has been banned");
    err.statusCode = 403;
    throw err;
  }

  const token = generateToken({ id: user._id, role: user.role });
  return {
    token,
    user: { id: user._id, name: user.name, email: user.email, role: user.role },
  };
};

const getMe = async (userId) => {
  const user = await User.findById(userId).select("-passwordHash");
  if (!user) throw new Error("User not found");
  return user;
};

module.exports = { register, login, getMe };