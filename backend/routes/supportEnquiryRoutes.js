const express = require("express");
const { randomUUID } = require("crypto");
const SupportEnquiry = require("../models/SupportEnquiry");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();
const statuses = ["New", "In Progress", "Resolved"];

function validateEnquiry(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Enquiry details are required." };
  }

  const { name, email, subject, message } = input;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 100 ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    email.trim().length > 254 ||
    typeof subject !== "string" ||
    !subject.trim() ||
    subject.trim().length > 200 ||
    typeof message !== "string" ||
    !message.trim() ||
    message.trim().length > 5000
  ) {
    return {
      error: "Please provide a name, valid email, subject, and message.",
    };
  }

  return {
    data: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      subject: subject.trim(),
      message: message.trim(),
    },
  };
}

router.post("/", async (req, res) => {
  const { data, error } = validateEnquiry(req.body);
  if (error) return res.status(400).json({ message: error });

  try {
    const enquiry = await SupportEnquiry.create({
      ...data,
      id: randomUUID(),
    });
    res.status(201).json({
      success: true,
      enquiryId: enquiry.id,
    });
  } catch (createError) {
    console.error("Create support enquiry error:", createError);
    res.status(500).json({ message: "Unable to submit your enquiry." });
  }
});

router.get(
  "/admin",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const enquiries = await SupportEnquiry.find()
        .sort({ createdAt: -1 })
        .select("-__v");
      res.json(enquiries);
    } catch (error) {
      console.error("Fetch support enquiries error:", error);
      res.status(500).json({ message: "Unable to load support enquiries." });
    }
  }
);

router.patch(
  "/:id/status",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { status } = req.body || {};
    if (!statuses.includes(status)) {
      return res.status(400).json({ message: "A valid enquiry status is required." });
    }

    try {
      const enquiry = await SupportEnquiry.findOneAndUpdate(
        { id: req.params.id },
        { $set: { status } },
        { new: true, runValidators: true }
      ).select("-__v");
      if (!enquiry) {
        return res.status(404).json({ message: "Support enquiry not found." });
      }
      res.json(enquiry);
    } catch (error) {
      console.error("Update support enquiry status error:", error);
      res.status(500).json({ message: "Unable to update enquiry status." });
    }
  }
);

module.exports = router;
