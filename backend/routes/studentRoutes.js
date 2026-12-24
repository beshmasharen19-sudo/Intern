const express = require("express");
const Student = require("../models/Student");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();
const profileFields = [
  "phone",
  "location",
  "college",
  "degree",
  "department",
  "graduationYear",
  "about",
  "skills",
  "preferredDomain",
  "workMode",
  "github",
  "linkedin",
  "portfolio",
];
const profileSelect = [
  "name",
  "email",
  "role",
  ...profileFields,
  "createdAt",
].join(" ");

function validOptionalUrl(value) {
  if (!value) return true;
  try {
    const protocol = new URL(value).protocol;
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

router.get(
  "/",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const students = await Student.find({ role: "student" })
        .select("name email role createdAt")
        .sort({ createdAt: -1 });
      res.json(students);
    } catch (error) {
      console.error("Fetch student directory error:", error);
      res.status(500).json({ message: "Unable to load student directory." });
    }
  }
);

router.get(
  "/me",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    try {
      const student = await Student.findById(req.user.id)
        .select(profileSelect);
      if (!student) {
        return res.status(404).json({ message: "Student account not found." });
      }
      res.json(student);
    } catch (error) {
      console.error("Fetch student profile error:", error);
      res.status(500).json({ message: "Unable to load student profile." });
    }
  }
);

router.post(
  "/me/import",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Profile details are required." });
    }

    const data = {};
    for (const field of profileFields) {
      const value = req.body[field];
      if (typeof value !== "string" || !value.trim()) continue;
      const trimmed = value.trim();
      const maxLength = field === "about" || field === "skills" ? 5000 : 300;
      if (trimmed.length > maxLength) {
        return res.status(400).json({ message: `${field} is too long.` });
      }
      data[field] = trimmed;
    }
    if (data.graduationYear && !/^\d{4}$/.test(data.graduationYear)) {
      return res.status(400).json({ message: "Graduation year is invalid." });
    }
    if (
      data.workMode &&
      !["Remote", "On-site", "Hybrid", "Any"].includes(data.workMode)
    ) {
      return res.status(400).json({ message: "Preferred work mode is invalid." });
    }
    for (const field of ["github", "linkedin", "portfolio"]) {
      if (data[field] && !validOptionalUrl(data[field])) {
        return res.status(400).json({
          message: `${field} must be an HTTP or HTTPS URL.`,
        });
      }
    }
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "No saved profile details to import." });
    }

    try {
      const existing = await Student.findById(req.user.id).select(profileSelect);
      if (!existing) {
        return res.status(404).json({ message: "Student account not found." });
      }
      const missingFields = Object.fromEntries(
        Object.entries(data).filter(
          ([field]) => !String(existing[field] || "").trim()
        )
      );
      if (Object.keys(missingFields).length === 0) {
        return res.json({
          success: true,
          imported: false,
          message: "MongoDB already has values for these profile fields.",
          student: existing,
        });
      }

      const student = await Student.findByIdAndUpdate(
        req.user.id,
        { $set: missingFields },
        { new: true, runValidators: true }
      ).select(profileSelect);
      res.json({
        success: true,
        imported: true,
        student,
      });
    } catch (error) {
      console.error("Import legacy student profile error:", error);
      res.status(500).json({ message: "Unable to import saved profile details." });
    }
  }
);

router.patch(
  "/me",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Profile details are required." });
    }

    const data = {};
    for (const field of profileFields) {
      if (!Object.prototype.hasOwnProperty.call(req.body, field)) continue;
      if (typeof req.body[field] !== "string") {
        return res.status(400).json({ message: `${field} must be text.` });
      }
      data[field] = req.body[field].trim();
      const maxLength = field === "about" || field === "skills" ? 5000 : 300;
      if (data[field].length > maxLength) {
        return res.status(400).json({ message: `${field} is too long.` });
      }
    }

    if (typeof req.body.name !== "undefined") {
      if (typeof req.body.name !== "string" || !req.body.name.trim()) {
        return res.status(400).json({ message: "Name cannot be blank." });
      }
      if (req.body.name.trim().length > 100) {
        return res.status(400).json({ message: "Name is too long." });
      }
      data.name = req.body.name.trim();
    }
    if (Object.keys(data).length === 0) {
      return res.status(400).json({ message: "No editable profile fields provided." });
    }
    if (
      data.graduationYear &&
      (!/^\d{4}$/.test(data.graduationYear) ||
        Number(data.graduationYear) < 1900 ||
        Number(data.graduationYear) > 2200)
    ) {
      return res.status(400).json({ message: "Graduation year is invalid." });
    }
    if (
      data.workMode &&
      !["Remote", "On-site", "Hybrid", "Any"].includes(data.workMode)
    ) {
      return res.status(400).json({ message: "Preferred work mode is invalid." });
    }
    for (const field of ["github", "linkedin", "portfolio"]) {
      if (data[field] && !validOptionalUrl(data[field])) {
        return res.status(400).json({
          message: `${field} must be an HTTP or HTTPS URL.`,
        });
      }
    }

    try {
      const student = await Student.findByIdAndUpdate(
        req.user.id,
        { $set: data },
        { new: true, runValidators: true }
      ).select(profileSelect);
      if (!student) {
        return res.status(404).json({ message: "Student account not found." });
      }
      res.json({ success: true, student });
    } catch (error) {
      console.error("Update student profile error:", error);
      res.status(500).json({ message: "Unable to update student profile." });
    }
  }
);

module.exports = router;
