
const express = require("express");
const { randomUUID } = require("crypto");

const Message = require("../models/Message");
const Application = require("../models/Application");
const Internship = require("../models/Internship");

const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

async function findAccessibleApplication(applicationId, user) {
  const application = await Application.findOne({
    id: applicationId,
  });

  if (!application) {
    return null;
  }

  // Admin can access all application conversations.
  if (user.role === "admin") {
    return application;
  }

  // Student can access only their own application.
  if (
    user.role === "student" &&
    application.studentEmail.toLowerCase() === user.email.toLowerCase()
  ) {
    return application;
  }

  // Company can access only applications for its own internships.
  if (user.role === "company" && user.status === "approved") {
    const ownsInternship = await Internship.exists({
      id: application.internshipId,
      companyId: user.id,
    });

    if (ownsInternship) {
      return application;
    }
  }

  return null;
}

// GET all messages for one application.
router.get(
  "/application/:applicationId",
  authenticate,
  async (req, res) => {
    try {
      const application = await findAccessibleApplication(
        req.params.applicationId,
        req.user
      );

      if (!application) {
        return res.status(404).json({
          success: false,
          message: "Application not found.",
        });
      }

      const messages = await Message.find({
        applicationId: application.id,
      }).sort({ sentAt: 1 });

      return res.json(messages);
    } catch (error) {
      console.error("Get application messages error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to load messages.",
      });
    }
  }
);

// GET all messages for a student.
// Admin can view any student's messages.
// A student can view only their own messages.
router.get(
  "/student/:studentEmail",
  authenticate,
  async (req, res) => {
    try {
      const email = String(req.params.studentEmail)
        .toLowerCase()
        .trim();

      if (
        req.user.role !== "admin" &&
        !(
          req.user.role === "student" &&
          email === req.user.email.toLowerCase()
        )
      ) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to view these messages.",
        });
      }

      const messages = await Message.find({
        studentEmail: email,
      }).sort({ sentAt: 1 });

      return res.json(messages);
    } catch (error) {
      console.error("Get student messages error:", error);

      return res.status(500).json({
        success: false,
        message: "Unable to load messages.",
      });
    }
  }
);

// SEND a message.
router.post("/", authenticate, async (req, res) => {
  try {
    const { applicationId, message } = req.body || {};

    if (
      typeof applicationId !== "string" ||
      !applicationId.trim() ||
      typeof message !== "string" ||
      !message.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide an application ID and message.",
      });
    }

    if (message.trim().length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message cannot exceed 5000 characters.",
      });
    }

    if (!["student", "admin", "company"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You cannot send messages.",
      });
    }

    if (
      req.user.role === "company" &&
      req.user.status !== "approved"
    ) {
      return res.status(403).json({
        success: false,
        message: "Only approved companies can send messages.",
      });
    }

    const application = await findAccessibleApplication(
      applicationId.trim(),
      req.user
    );

    if (!application) {
      return res.status(404).json({
        success: false,
        message: "Application not found or you do not have access.",
      });
    }

    const newMessage = await Message.create({
      id: randomUUID(),
      applicationId: application.id,
      studentEmail: application.studentEmail,
      senderRole: req.user.role,
      senderName: req.user.name || "InternConnect User",
      message: message.trim(),
    });

    return res.status(201).json({
      success: true,
      message: newMessage,
    });
  } catch (error) {
    console.error("Send message error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send message.",
    });
  }
});

// MARK an incoming message as read.
router.patch("/:id/read", authenticate, async (req, res) => {
  try {
    const message = await Message.findOne({
      id: req.params.id,
    });

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found.",
      });
    }

    const application = await findAccessibleApplication(
      message.applicationId,
      req.user
    );

    if (!application || message.senderRole === req.user.role) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to update this message.",
      });
    }

    if (!message.read) {
      message.read = true;
      message.readAt = new Date();
      await message.save();
    }

    return res.json({
      success: true,
      message,
    });
  } catch (error) {
    console.error("Mark message as read error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update message.",
    });
  }
});

module.exports = router;
