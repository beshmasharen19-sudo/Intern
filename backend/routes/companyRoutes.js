const express = require("express");
const bcrypt = require("bcryptjs");
const { randomUUID } = require("crypto");
const mongoose = require("mongoose");
const Company = require("../models/Company");
const Internship = require("../models/Internship");
const Application = require("../models/Application");
const Student = require("../models/Student");
const {
  sendApplicationDecisionEmail,
  sendApplicantEmail,
} = require("../services/emailService");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

function approvedCompanyOnly(req, res, next) {
  if (req.user.role !== "company" || req.user.status !== "approved") {
    return res.status(403).json({
      message: "This company account is not approved.",
      status: req.user.status || "pending",
    });
  }
  next();
}

router.get(
  "/me",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const company = await Company.findById(req.user.id).select("-password");
    if (!company) return res.status(404).json({ message: "Company not found." });
    res.json(company);
  }
);

router.patch(
  "/me",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Company profile details are required." });
    }
    const allowed = [
      "name",
      "contactNumber",
      "website",
      "description",
      "industry",
      "address",
      "contactPersonName",
    ];
    const updates = {};
    for (const field of allowed) {
      if (typeof req.body[field] === "string") {
        updates[field] = req.body[field].trim();
      }
    }
    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: "No editable company details were provided." });
    }
    const company = await Company.findByIdAndUpdate(
      req.user.id,
      updates,
      { new: true, runValidators: true }
    ).select("-password");
    res.json(company);
  }
);

router.patch(
  "/me/password",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      return res.status(400).json({
        message: "Current password and a new password of 8+ characters are required.",
      });
    }
    const company = await Company.findById(req.user.id).select("+password");
    if (!company || !(await bcrypt.compare(currentPassword, company.password))) {
      return res.status(401).json({ message: "Current password is incorrect." });
    }
    company.password = await bcrypt.hash(newPassword, 12);
    await company.save();
    res.json({ success: true, message: "Password changed successfully." });
  }
);

router.get(
  "/dashboard",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const internships = await Internship.find({ companyId: req.user.id });
    const applicationFilter = {
      internshipId: { $in: internships.map((item) => item.id) },
    };
    const applications = await Application.find(applicationFilter);
    res.json({
      totalInternships: internships.length,
      pendingInternships: internships.filter((item) => item.approvalStatus === "pending").length,
      approvedInternships: internships.filter((item) => item.approvalStatus === "approved").length,
      rejectedInternships: internships.filter((item) => item.approvalStatus === "rejected").length,
      closedInternships: internships.filter((item) => item.approvalStatus === "closed").length,
      totalApplications: applications.length,
      selectedCandidates: applications.filter((item) => ["Accepted", "Selected"].includes(item.status)).length,
    });
  }
);

router.get(
  "/internships",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const internships = await Internship.find({ companyId: req.user.id }).sort({ createdAt: -1 });
    res.json(internships);
  }
);

router.post(
  "/internships",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({ message: "Internship details are required." });
    }
    const required = ["title", "category", "description", "location"];
    if (required.some((field) => typeof req.body[field] !== "string" || !req.body[field].trim())) {
      return res.status(400).json({ message: "Title, category, description and location are required." });
    }
    const vacancies =
      req.body.vacancies === undefined || req.body.vacancies === ""
        ? 1
        : Number(req.body.vacancies);
    if (!Number.isInteger(vacancies) || vacancies < 1 || vacancies > 1000) {
      return res.status(400).json({ message: "Vacancies must be a whole number between 1 and 1000." });
    }
    const workMode = req.body.workMode || req.body.mode || "";
    if (workMode && !["Remote", "Hybrid", "On-site"].includes(workMode)) {
      return res.status(400).json({ message: "Work mode must be Remote, Hybrid or On-site." });
    }
    if (
      req.body.applicationDeadline &&
      Number.isNaN(Date.parse(req.body.applicationDeadline))
    ) {
      return res.status(400).json({ message: "Application deadline must be a valid date." });
    }
    if (
      req.body.paid !== undefined &&
      ![true, false, "paid", "unpaid"].includes(req.body.paid)
    ) {
      return res.status(400).json({ message: "Payment status must be paid or unpaid." });
    }

    const company = await Company.findById(req.user.id);
    const stringsToArray = (value) =>
      Array.isArray(value)
        ? value.map((item) => String(item).trim()).filter(Boolean)
        : typeof value === "string"
          ? value.split(",").map((item) => item.trim()).filter(Boolean)
          : [];

    const internship = await Internship.create({
      id: randomUUID(),
      companyId: company._id,
      company: company.name,
      title: req.body.title.trim(),
      category: req.body.category.trim(),
      categoryKey: (req.body.categoryKey || "").trim(),
      description: req.body.description.trim(),
      tags: stringsToArray(req.body.requiredSkills || req.body.tags),
      requirements: stringsToArray(req.body.requirements),
      responsibilities: stringsToArray(req.body.responsibilities),
      paid: req.body.paid === true || req.body.paid === "paid",
      stipendAmount: String(req.body.stipendAmount || req.body.stipend || "").trim(),
      stipend: String(req.body.stipendAmount || req.body.stipend || "").trim(),
      duration: String(req.body.duration || "").trim(),
      location: req.body.location.trim(),
      workMode: String(req.body.workMode || req.body.mode || "").trim(),
      mode: String(req.body.workMode || req.body.mode || "").trim(),
      vacancies,
      applicationDeadline: req.body.applicationDeadline || null,
      eligibilityCriteria: stringsToArray(req.body.eligibilityCriteria),
      approvalStatus: "pending",
      status: "Pending",
      applicants: 0,
      isDefault: false,
      isHidden: true,
      initials: company.name.slice(0, 2).toUpperCase(),
    });

    res.status(201).json({ success: true, internship });
  }
);

router.patch(
  "/internships/:id",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const internship = await Internship.findOne({ id: req.params.id, companyId: req.user.id });
    if (!internship) return res.status(404).json({ message: "Internship not found." });
    if (["approved", "closed"].includes(internship.approvalStatus)) {
      return res.status(403).json({ message: "Approved internships cannot be edited. Withdraw it first." });
    }

    const allowed = [
      "title", "category", "categoryKey", "description", "location",
      "duration", "stipend", "paid", "stipendAmount", "workMode", "mode",
      "vacancies", "applicationDeadline",
    ];
    for (const field of allowed) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        internship[field] = req.body[field];
      }
    }
    for (const field of ["tags", "requiredSkills", "requirements", "responsibilities", "eligibilityCriteria"]) {
      if (Object.prototype.hasOwnProperty.call(req.body, field)) {
        const value = req.body[field];
        const values = Array.isArray(value)
          ? value.map((item) => String(item).trim()).filter(Boolean)
          : typeof value === "string"
            ? value.split(",").map((item) => item.trim()).filter(Boolean)
            : [];
        internship[field === "requiredSkills" ? "tags" : field] = values;
      }
    }
    await internship.save();
    res.json({ success: true, internship });
  }
);

router.patch(
  "/internships/:id/close",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const internship = await Internship.findOneAndUpdate(
      {
        id: req.params.id,
        companyId: req.user.id,
        approvalStatus: "approved",
      },
      {
        isHidden: true,
        status: "Closed",
        approvalStatus: "closed",
      },
      { new: true, runValidators: true }
    );
    if (!internship) {
      return res.status(404).json({ message: "Approved internship not found." });
    }
    res.json({ success: true, internship });
  }
);

router.get(
  "/applications",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const internships = await Internship.find({ companyId: req.user.id }).select("id");
    const ids = internships.map((item) => item.id);
    const applications = await Application.find({ internshipId: { $in: ids } }).sort({ appliedAt: -1 });
    res.json(applications);
  }
);

router.post(
  "/applications/:id/email",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const { subject, message } = req.body || {};
    if (typeof subject !== "string" || typeof message !== "string") {
      return res.status(400).json({
        success: false,
        message: "A subject and message are required.",
      });
    }

    const trimmedSubject = subject.trim();
    const trimmedMessage = message.trim();
    if (!trimmedSubject || !trimmedMessage) {
      return res.status(400).json({
        success: false,
        message: "A subject and message are required.",
      });
    }
    if (/[\r\n]/.test(trimmedSubject)) {
      return res.status(400).json({
        success: false,
        message: "The subject must be a single line.",
      });
    }
    if (trimmedSubject.length > 200 || trimmedMessage.length > 10000) {
      return res.status(400).json({
        success: false,
        message: "The subject or message exceeds the allowed length.",
      });
    }

    const application = await Application.findOne({ id: req.params.id });
    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found.",
      });
    }

    const ownsInternship = await Internship.exists({
      id: application.internshipId,
      companyId: req.user.id,
    });
    if (!ownsInternship) {
      return res.status(403).json({
        success: false,
        message: "You cannot email this applicant.",
      });
    }

    if (!application.studentId) {
      return res.status(422).json({
        success: false,
        message: "The applicant's email address is unavailable.",
      });
    }

    const student = await Student.findById(application.studentId).select("email");
    const recipient =
      typeof student?.email === "string" ? student.email.trim().toLowerCase() : "";
    if (!recipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
      return res.status(422).json({
        success: false,
        message: "The applicant's email address is invalid or unavailable.",
      });
    }

    const result = await sendApplicantEmail({
      to: recipient,
      subject: trimmedSubject,
      message: trimmedMessage,
      companyName: req.user.name,
      companyEmail: req.user.email,
    });
    if (!result.success) {
      return res.status(502).json({
        success: false,
        message: result.message,
      });
    }

    return res.json({
      success: true,
      message: "Email sent successfully.",
    });
  }
);

router.patch(
  "/applications/:id/status",
  authenticate,
  authorizeRoles("company"),
  approvedCompanyOnly,
  async (req, res) => {
    const allowed = ["Pending", "Under Review", "Shortlisted", "Accepted", "Rejected"];
    const { status } = req.body;
    if (!allowed.includes(status)) {
      return res.status(400).json({ message: "Invalid application status." });
    }

    const application = await Application.findOne({ id: req.params.id });
    if (!application) return res.status(404).json({ message: "Application not found." });
    const ownsInternship = await Internship.exists({
      id: application.internshipId,
      companyId: req.user.id,
    });
    if (!ownsInternship) {
      return res.status(403).json({ message: "You cannot manage this application." });
    }

    const statusChanged = application.status !== status;
    if (statusChanged) {
      if (!Array.isArray(application.statusHistory)) {
        application.statusHistory = [];
      }

      application.status = status;
      application.statusEmailSentFor = undefined;
      application.statusHistory.push({
        status,
        changedAt: new Date(),
        changedBy: req.user.name || "Company",
      });
      await application.save();
    }

    let emailNotification;
    if (["Accepted", "Rejected"].includes(status)) {
      if (application.statusEmailSentFor === status) {
        emailNotification = { sent: true, alreadySent: true };
      } else {
        try {
          await sendApplicationDecisionEmail({
            to: application.studentEmail || application.contactEmail,
            applicantName: application.studentName,
            companyName: application.company,
            internshipTitle: application.internshipTitle,
            status,
          });
          application.statusEmailSentFor = status;
          await application.save();
          emailNotification = { sent: true };
        } catch (error) {
          console.error(
            "Application decision email error:",
            error.message || "Gmail API request failed."
          );
          emailNotification = {
            sent: false,
            message:
              "The application status was updated, but the automatic email could not be sent. Check the Gmail API OAuth2 configuration.",
          };
        }
      }
    }

    res.json({ success: true, application, emailNotification });
  }
);

// Admin company management
router.get(
  "/admin",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const companies = await Company.find().sort({ createdAt: -1 }).select("-password");
    res.json(companies);
  }
);

router.patch(
  "/admin/:id/status",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { status, rejectionReason } = req.body || {};
    if (!["approved", "rejected", "suspended", "pending"].includes(status)) {
      return res.status(400).json({ message: "Invalid company status." });
    }
    if (
      status === "rejected" &&
      (typeof rejectionReason !== "string" || !rejectionReason.trim())
    ) {
      return res.status(400).json({ message: "A rejection reason is required." });
    }
    const company = await Company.findByIdAndUpdate(
      req.params.id,
      {
        status,
        rejectionReason: status === "rejected" ? rejectionReason.trim() : "",
      },
      { new: true, runValidators: true }
    ).select("-password");
    if (!company) return res.status(404).json({ message: "Company not found." });
    res.json({ success: true, company });
  }
);

router.delete(
  "/admin/:id",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      if (!mongoose.isValidObjectId(req.params.id)) {
        return res.status(400).json({ message: "Invalid company ID." });
      }
      const company = await Company.findById(req.params.id).select("_id status");
      if (!company) {
        return res.status(404).json({ message: "Company not found." });
      }
      if (company.status !== "rejected") {
        return res.status(409).json({
          message: "Only rejected companies can be deleted.",
        });
      }

      const internships = await Internship.find({
        $or: [
          { companyId: company._id },
          { company: company.name },
        ],
      }).select("id");
      const applicationCount = await Application.countDocuments({
        $or: [
          { internshipId: { $in: internships.map((item) => item.id) } },
          { company: company.name },
        ],
      });

      if (applicationCount) {
        return res.status(409).json({
          message: "This company has internship applications. Preserve their history before deleting the company.",
        });
      }
      if (internships.length) {
        return res.status(409).json({
          message: "This company has associated internships. Remove or reassign them before deleting the company.",
        });
      }

      const result = await Company.deleteOne({
        _id: company._id,
        status: "rejected",
      });
      if (result.deletedCount !== 1) {
        return res.status(409).json({
          message: "Company status changed before deletion; refresh and try again.",
        });
      }

      return res.json({ success: true, message: "Rejected company deleted." });
    } catch (error) {
      console.error("Delete rejected company error:", error);
      return res.status(500).json({
        message: "Unable to delete rejected company.",
      });
    }
  }
);

module.exports = router;
