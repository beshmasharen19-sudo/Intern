
const express = require("express");
const { randomUUID } = require("crypto");

const CoordinatorNote = require("../models/CoordinatorNote");
const ContactRecord = require("../models/ContactRecord");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticate, authorizeRoles("admin"));

// =====================================
// GET COORDINATOR NOTES
// =====================================

router.get("/notes/:applicationId", async (req, res) => {
  try {
    const notes = await CoordinatorNote.find({
      applicationId: req.params.applicationId,
    }).sort({ createdAt: 1 });

    res.json(notes);
  } catch (error) {
    console.error("Get coordinator notes error:", error);
    res.status(500).json({
      message: "Unable to load coordinator notes.",
    });
  }
});

// =====================================
// ADD COORDINATOR NOTE
// =====================================

router.post("/notes", async (req, res) => {
  try {
    const { applicationId, note } = req.body;

    if (!applicationId || !note?.trim()) {
      return res.status(400).json({
        message: "Application ID and note are required.",
      });
    }

    const newNote = await CoordinatorNote.create({
      id: randomUUID(),
      applicationId,
      note: note.trim(),
    });

    res.status(201).json({
      success: true,
      note: newNote,
    });
  } catch (error) {
    console.error("Add coordinator note error:", error);
    res.status(500).json({
      message: "Unable to save coordinator note.",
    });
  }
});

// =====================================
// GET CONTACT HISTORY
// =====================================

router.get("/contacts/:applicationId", async (req, res) => {
  try {
    const records = await ContactRecord.find({
      applicationId: req.params.applicationId,
    }).sort({ createdAt: 1 });

    res.json(records);
  } catch (error) {
    console.error("Get contact history error:", error);
    res.status(500).json({
      message: "Unable to load contact history.",
    });
  }
});

// =====================================
// ADD CONTACT RECORD
// =====================================

router.post("/contacts", async (req, res) => {
  try {
    const {
      applicationId,
      contactType,
      outcome,
      notes = "",
    } = req.body;

    if (
      !applicationId ||
      !contactType?.trim() ||
      !outcome?.trim()
    ) {
      return res.status(400).json({
        message: "Application ID, contact type and outcome are required.",
      });
    }

    const newRecord = await ContactRecord.create({
      id: randomUUID(),
      applicationId,
      contactType: contactType.trim(),
      outcome: outcome.trim(),
      notes: notes.trim(),
    });

    res.status(201).json({
      success: true,
      record: newRecord,
    });
  } catch (error) {
    console.error("Add contact record error:", error);
    res.status(500).json({
      message: "Unable to save contact record.",
    });
  }
});

module.exports = router;
