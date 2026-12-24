const express = require("express");
const { randomUUID } = require("crypto");
const Application = require("../models/Application");
const Internship = require("../models/Internship");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get(
  "/",
  authenticate,
  authorizeRoles("student", "admin"),
  async (req, res) => {
  try {
    const filter =
      req.user.role === "admin"
        ? {}
        : { studentEmail: req.user.email };
    const applications = await Application.find(filter).sort({
      appliedAt: -1,
      }
    );

    res.json(applications);
  } catch (error) {
    console.error("Fetch applications error:", error);
    res.status(500).json({ message: "Failed to fetch applications." });
  }
});

router.post(
  "/",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    try {
      if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
        return res.status(400).json({
          success: false,
          message: "Application details are required.",
        });
      }

      const {
        internshipId,
        contactEmail,
        studentPhone,
        college,
        degree,
        department,
        currentYear,
        semester,
        cgpa,
        skills,
        experience,
        projects,
        resumeLink,
        reason,
        availability,
      } = req.body;

      if (typeof internshipId !== "string" || !internshipId.trim()) {
        return res.status(400).json({
          success: false,
          message: "Internship ID is required.",
        });
      }

      const requiredFields = [
        "studentPhone",
        "college",
        "degree",
        "department",
        "currentYear",
        "cgpa",
        "skills",
        "resumeLink",
        "reason",
        "availability",
      ];
      if (
        requiredFields.some(
          (field) =>
            typeof req.body[field] !== "string" || !req.body[field].trim()
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Please complete all required application details.",
        });
      }
      const parsedCgpa = Number(cgpa);
      if (!Number.isFinite(parsedCgpa) || parsedCgpa < 0 || parsedCgpa > 10) {
        return res.status(400).json({
          success: false,
          message: "CGPA must be a number between 0 and 10.",
        });
      }

      const normalizedInternshipId = internshipId.trim();
      const internship = await Internship.findOne({
        id: normalizedInternshipId,
        isHidden: false,
        status: { $ne: "Closed" },
        $or: [{ approvalStatus: "approved" }, { isDefault: true }],
      });
      if (!internship) {
        return res.status(404).json({
          success: false,
          message: "This internship is not available for applications.",
        });
      }
      const alreadyApplied = await Application.findOne({
        studentEmail: req.user.email,
        internshipId: normalizedInternshipId,
      });

      if (alreadyApplied) {
        return res.status(409).json({
          success: false,
          message: "You have already applied for this internship.",
        });
      }

      const now = new Date();
      const newApplication = await Application.create({
        id: randomUUID(),
        studentId: req.user.id,
        studentName: req.user.name,
        studentEmail: req.user.email,
        internshipId: normalizedInternshipId,
        internshipTitle: internship.title,
        company: internship.company,
        applicationType: "Internship",
        contactEmail: req.user.email,
        studentPhone,
        college,
        degree,
        department,
        currentYear,
        cgpa: String(parsedCgpa),
        skills,
        experience,
        projects,
        resumeLink,
        reason,
        availability,
        status: "Pending",
        appliedAt: now,
        statusHistory: [
          {
            status: "Pending",
            changedAt: now,
            changedBy: "System",
          },
        ],
      });

      res.status(201).json({
        success: true,
        application: newApplication,
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: "You have already applied for this internship.",
        });
      }

      console.error("Save application error:", error);
      res.status(500).json({
        success: false,
        message: "Failed to save application.",
      });
    }
  }
);

router.patch(
  "/:id/status",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const { status } = req.body || {};
      const allowedStatuses = [
        "Pending",
        "Under Review",
        "Details Required",
        "Contacting Student",
        "Verification in Progress",
        "Forwarded to Company",
        "Interview Scheduled",
        "Selected",
        "Not Selected",
        "Accepted",
        "Rejected",
      ];

      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          message: "Invalid application status.",
        });
      }

      if (
        req.user.role === "admin" &&
        ["Accepted", "Selected", "Shortlisted", "Rejected"].includes(status)
      ) {
        return res.status(403).json({
          message:
            "Recruitment decisions must be made by the owning company.",
        });
      }

      const application = await Application.findOne({ id: req.params.id });

      if (!application) {
        return res.status(404).json({ message: "Application not found." });
      }

      if (application.status === status) {
        return res.json({ success: true, application });
      }

      const now = new Date();

      if (!application.statusHistory || application.statusHistory.length === 0) {
        application.statusHistory = [
          {
            status: application.status || "Pending",
            changedAt: application.appliedAt || application.createdAt || now,
            changedBy: "System",
          },
        ];
      }

      application.status = status;
      application.statusHistory.push({
        status,
        changedAt: now,
        changedBy: req.user.name || "Administrator",
      });

      await application.save();

      res.json({ success: true, application });
    } catch (error) {
      console.error("Update application status error:", error);
      res.status(500).json({
        message: "Failed to update application status.",
      });
    }
  }
);

module.exports = router;
