const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const Student = require("../models/Student");
const Company = require("../models/Company");

async function authenticate(req, res, next) {
  const authorization = req.get("Authorization") || "";
  const [scheme, token] = authorization.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      message: "Authentication is required.",
    });
  }

  let payload;

  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({
      message: "Invalid or expired authentication token.",
    });
  }

  if (
    !payload ||
    typeof payload !== "object" ||
    !mongoose.isValidObjectId(payload.id)
  ) {
    return res.status(401).json({
      message: "Invalid or expired authentication token.",
    });
  }

  try {
    let account;

    if (payload.role === "company") {
      account = await Company.findById(payload.id).select(
        "name email role status"
      );
    } else {
      account = await Student.findById(payload.id).select(
        "name email role"
      );
    }

    if (!account) {
      return res.status(401).json({
        message: "The account for this token no longer exists.",
      });
    }

    req.user = {
      id: account._id.toString(),
      name: account.name,
      email: account.email,
      role: account.role,
      status: account.status,
    };

    return next();
  } catch (error) {
    console.error("Authentication account lookup error:", error);
    return res.status(500).json({
      message: "Unable to verify the authenticated account.",
    });
  }
}

function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: "You do not have permission to perform this action.",
      });
    }

    return next();
  };
}

module.exports = {
  authenticate,
  authorizeRoles,
};
