
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Student = require("../models/Student");
const Company = require("../models/Company");

const router = express.Router();

// Generate login token
function generateToken(student) {
  return jwt.sign(
    {
      id: student._id,
      role: student.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );
}

function publicAccount(account) {
  return {
    id: account._id,
    name: account.name,
    email: account.email,
    role: account.role,
  };
}

// STUDENT REGISTRATION
router.post("/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Please fill in all fields.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingStudent = await Student.findOne({
      email: normalizedEmail,
    });

    if (existingStudent) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const student = await Student.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "student",
    });

    const token = generateToken(student);

    return res.status(201).json({
      message: "Student account created successfully!",
      token,
      student: {
        id: student._id,
        name: student.name,
        email: student.email,
        role: student.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "An account with this email already exists.",
      });
    }

    console.error("Registration error:", error);

    return res.status(500).json({
      message: "Registration failed. Please try again.",
    });
  }
});

// STUDENT LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Please enter your email and password.",
      });
    }

    const student = await Student.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!student) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      student.password
    );

    if (!passwordMatches) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const token = generateToken(student);

    return res.status(200).json({
      message: "Login successful!",
      token,
      student: {
        id: student._id,
        name: student.name,
        email: student.email,
        role: student.role,
      },
    });
  } catch (error) {
    console.error("Login error:", error);

    return res.status(500).json({
      message: "Login failed. Please try again.",
    });
  }
});

// COMPANY REGISTRATION
router.post("/company/register", async (req, res) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({
        message: "Company details are required.",
      });
    }

    const {
      name,
      email,
      password,
      contactNumber,
      website,
      description,
      industry,
      address,
      contactPersonName,
    } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      typeof contactNumber !== "string" ||
      typeof industry !== "string" ||
      typeof address !== "string" ||
      typeof contactPersonName !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password ||
      !contactNumber.trim() ||
      !industry.trim() ||
      !address.trim() ||
      !contactPersonName.trim()
    ) {
      return res.status(400).json({
        message: "Please fill in all required company fields.",
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        message: "Password must contain at least 8 characters.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const [existingStudent, existingCompany] = await Promise.all([
      Student.findOne({ email: normalizedEmail }),
      Company.findOne({ email: normalizedEmail }),
    ]);

    if (existingCompany) {
      return res.status(409).json({
        message: "A company account with this email already exists.",
      });
    }
    if (existingStudent) {
      return res.status(409).json({
        message: "An account with this email is already registered.",
      });
    }

    const company = await Company.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 12),
      contactNumber: contactNumber.trim(),
      website: (website || "").trim(),
      description: (description || "").trim(),
      industry: industry.trim(),
      address: address.trim(),
      contactPersonName: contactPersonName.trim(),
      status: "pending",
    });

    return res.status(201).json({
      message:
        "Company registered successfully. Your account is pending administrator approval.",
      company: {
        id: company._id,
        name: company.name,
        email: company.email,
        role: company.role,
        status: company.status,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "A company with this email already exists.",
      });
    }

    console.error("Company registration error:", error);
    return res.status(500).json({
      message: "Company registration failed. Please try again.",
    });
  }
});

// COMPANY LOGIN
router.post("/company/login", async (req, res) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({
        message: "Please enter your email and password.",
      });
    }

    const { email, password } = req.body;

    if (typeof email !== "string" || typeof password !== "string" || !email.trim() || !password) {
      return res.status(400).json({
        message: "Please enter your email and password.",
      });
    }

    const company = await Company.findOne({
      email: email.trim().toLowerCase(),
    }).select("+password");

    if (!company) {
      return res.status(401).json({
        message: "Company account not found.",
      });
    }

    if (!(await bcrypt.compare(password, company.password))) {
      return res.status(401).json({
        message: "Incorrect email or password.",
      });
    }

    if (company.status !== "approved") {
      return res.status(403).json({
        message:
          company.status === "rejected"
            ? `Your company registration was rejected: ${company.rejectionReason || "No reason provided"}`
            : company.status === "suspended"
              ? "Your company account is suspended and cannot log in."
              : "Your company registration is awaiting admin approval.",
        status: company.status,
      });
    }

    const token = generateToken(company);

    return res.status(200).json({
      message: "Login successful!",
      token,
      student: {
        ...publicAccount(company),
        status: company.status,
      },
    });
  } catch (error) {
    console.error("Company login error:", error);
    return res.status(500).json({
      message: "Login failed. Please try again.",
    });
  }
});

// ADMIN LOGIN (keeps existing secure admin account setup)
router.post("/admin/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        message: "Please enter your email and password.",
      });
    }

    const admin = await Student.findOne({
      email: email.trim().toLowerCase(),
      role: "admin",
    }).select("+password");

    if (!admin || !(await bcrypt.compare(password, admin.password))) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    return res.status(200).json({
      message: "Login successful!",
      token: generateToken(admin),
      student: publicAccount(admin),
    });
  } catch (error) {
    console.error("Admin login error:", error);
    return res.status(500).json({
      message: "Login failed. Please try again.",
    });
  }
});

module.exports = router;
