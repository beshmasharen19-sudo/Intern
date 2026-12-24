const express = require("express");
const { randomUUID } = require("crypto");
const Internship = require("../models/Internship");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();
const editableFields = [
  "company",
  "title",
  "location",
  "duration",
  "mode",
  "stipend",
  "category",
  "categoryKey",
  "description",
  "tags",
  "requirements",
  "status",
  "initials",
  "previewTitle",
];
const requiredFields = ["company", "title"];

function validateInternship(input, partial = false) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Internship details must be an object." };
  }

  const data = {};

  for (const field of editableFields) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;

    if (field === "tags" || field === "requirements") {
      if (
        !Array.isArray(input[field]) ||
        input[field].some((item) => typeof item !== "string")
      ) {
        return { error: `${field} must be a list of text values.` };
      }

      data[field] = input[field].map((item) => item.trim()).filter(Boolean);
      continue;
    }

    if (typeof input[field] !== "string") {
      return { error: `${field} must be text.` };
    }

    data[field] = input[field].trim();
  }

  if (!partial) {
    for (const field of requiredFields) {
      if (!data[field]) {
        return { error: `${field} is required.` };
      }
    }
  } else if (Object.keys(data).length === 0) {
    return { error: "At least one editable field is required." };
  }

  return { data };
}

router.get("/", async (req, res) => {
  try {
    const internships = await Internship.find({
      isHidden: false,
      status: { $ne: "Closed" },
      $or: [{ approvalStatus: "approved" }, { isDefault: true }],
    })
      .sort({ createdAt: 1 })
      .select("-__v");

    res.json(internships);
  } catch (error) {
    console.error("Fetch internships error:", error);
    res.status(500).json({ message: "Unable to load internships." });
  }
});

router.get(
  "/admin",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const internships = await Internship.find()
        .sort({ createdAt: 1 })
        .select("-__v");

      res.json(internships);
    } catch (error) {
      console.error("Fetch managed internships error:", error);
      res.status(500).json({
        message: "Unable to load managed internships.",
      });
    }
  }
);

router.patch(
  "/:id/approval",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { status, rejectionReason } = req.body || {};
    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({ message: "Status must be approved or rejected." });
    }
    if (
      status === "rejected" &&
      (typeof rejectionReason !== "string" || !rejectionReason.trim())
    ) {
      return res.status(400).json({ message: "A rejection reason is required." });
    }

    const filter = {
      id: req.params.id,
      companyId: { $exists: true, $ne: null },
      isDefault: { $ne: true },
    };
    const existing = await Internship.findOne(filter);
    if (!existing) {
      return res.status(404).json({
        message: "Company-submitted internship not found.",
      });
    }
    if (existing.approvalStatus !== "pending") {
      return res.status(409).json({
        message: "Only pending internships can be approved or rejected.",
      });
    }

    const internship = await Internship.findOneAndUpdate(
      { ...filter, approvalStatus: "pending" },
      {
        approvalStatus: status,
        rejectionReason: status === "rejected" ? rejectionReason.trim() : "",
        isHidden: status !== "approved",
        status: status === "approved" ? "Approved" : "Rejected",
      },
      { new: true, runValidators: true }
    );
    if (!internship) {
      return res.status(409).json({
        message: "Internship status changed before this decision; refresh and try again.",
      });
    }
    res.json({ success: true, internship });
  }
);

router.post(
  "/",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { data, error } = validateInternship(req.body);

    if (error) {
      return res.status(400).json({ message: error });
    }

    const id =
      typeof req.body.id === "string" && req.body.id.trim()
        ? req.body.id.trim()
        : randomUUID();

    try {
      const internship = await Internship.create({
        ...data,
        id,
        applicants: 0,
        isDefault: false,
        isHidden: false,
      });

      res.status(201).json({ success: true, internship });
    } catch (createError) {
      if (createError.code === 11000) {
        return res.status(409).json({
          message: "An internship with this ID already exists.",
        });
      }

      console.error("Create internship error:", createError);
      res.status(500).json({ message: "Unable to create internship." });
    }
  }
);

router.get("/:id", async (req, res) => {
  try {
    const internship = await Internship.findOne({
      id: req.params.id,
      isHidden: false,
      status: { $ne: "Closed" },
      $or: [{ approvalStatus: "approved" }, { isDefault: true }],
    }).select("-__v");

    if (!internship) {
      return res.status(404).json({ message: "Internship not found." });
    }

    res.json(internship);
  } catch (error) {
    console.error("Fetch internship error:", error);
    res.status(500).json({ message: "Unable to load internship." });
  }
});

router.patch(
  "/:id/visibility",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    if (typeof req.body?.isHidden !== "boolean") {
      return res.status(400).json({
        message: "isHidden must be true or false.",
      });
    }

    try {
      const internship = await Internship.findOneAndUpdate(
        { id: req.params.id, isDefault: true },
        { isHidden: req.body.isHidden },
        { new: true, runValidators: true }
      ).select("-__v");

      if (!internship) {
        return res.status(404).json({
          message: "Built-in internship not found.",
        });
      }

      res.json({ success: true, internship });
    } catch (error) {
      console.error("Update internship visibility error:", error);
      res.status(500).json({
        message: "Unable to update internship visibility.",
      });
    }
  }
);

router.patch(
  "/:id",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { data, error } = validateInternship(req.body, true);

    if (error) {
      return res.status(400).json({ message: error });
    }

    try {
      const internship = await Internship.findOneAndUpdate(
        { id: req.params.id },
        { $set: data },
        { new: true, runValidators: true }
      ).select("-__v");

      if (!internship) {
        return res.status(404).json({ message: "Internship not found." });
      }

      res.json({ success: true, internship });
    } catch (updateError) {
      console.error("Update internship error:", updateError);
      res.status(500).json({ message: "Unable to update internship." });
    }
  }
);

router.delete(
  "/:id",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const internship = await Internship.findOne({ id: req.params.id });

      if (!internship) {
        return res.status(404).json({ message: "Internship not found." });
      }

      if (internship.isDefault) {
        internship.isHidden = true;
        await internship.save();
      } else {
        await internship.deleteOne();
      }

      res.json({ success: true });
    } catch (error) {
      console.error("Delete internship error:", error);
      res.status(500).json({ message: "Unable to delete internship." });
    }
  }
);

module.exports = router;
