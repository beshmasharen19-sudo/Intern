const express = require("express");
const PlatformSettings = require("../models/PlatformSettings");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();
const defaultSettings = {
  platformName: "InternConnect",
  announcement: "",
};
const editableFields = [
  "platformName",
  "contactEmail",
  "adminName",
  "adminEmail",
  "announcement",
  "notifications",
];

function validateSettings(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Platform settings must be an object." };
  }
  const data = {};
  for (const field of editableFields) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    if (field === "notifications") {
      if (typeof input[field] !== "boolean") {
        return { error: "notifications must be true or false." };
      }
      data[field] = input[field];
      continue;
    }
    if (typeof input[field] !== "string") {
      return { error: `${field} must be text.` };
    }
    data[field] = input[field].trim();
  }
  if (
    (data.platformName && data.platformName.length > 100) ||
    (data.adminName && data.adminName.length > 100) ||
    (data.contactEmail && data.contactEmail.length > 254) ||
    (data.adminEmail && data.adminEmail.length > 254) ||
    (data.announcement && data.announcement.length > 1000)
  ) {
    return { error: "A platform setting is too long." };
  }
  for (const field of ["contactEmail", "adminEmail"]) {
    if (
      data[field] &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data[field])
    ) {
      return { error: `${field} must be a valid email address.` };
    }
  }
  if (Object.keys(data).length === 0) {
    return { error: "No editable settings provided." };
  }
  return { data };
}

router.get("/public", async (req, res) => {
  try {
    const settings = await PlatformSettings.findOne({ key: "platform" })
      .select("platformName announcement");
    res.json(
      settings
        ? {
            platformName: settings.platformName,
            announcement: settings.announcement,
          }
        : defaultSettings
    );
  } catch (error) {
    console.error("Fetch public platform settings error:", error);
    res.status(500).json({ message: "Unable to load platform announcement." });
  }
});

router.get(
  "/admin",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const settings = await PlatformSettings.findOne({ key: "platform" });
      res.json(
        settings || {
          key: "platform",
          ...defaultSettings,
          contactEmail: "",
          adminName: "Administrator",
          adminEmail: "",
          notifications: true,
        }
      );
    } catch (error) {
      console.error("Fetch admin platform settings error:", error);
      res.status(500).json({ message: "Unable to load platform settings." });
    }
  }
);

router.patch(
  "/admin",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { data, error } = validateSettings(req.body);
    if (error) return res.status(400).json({ message: error });
    try {
      const settings = await PlatformSettings.findOneAndUpdate(
        { key: "platform" },
        { $set: data, $setOnInsert: { key: "platform" } },
        { new: true, upsert: true, runValidators: true }
      );
      res.json({ success: true, settings });
    } catch (saveError) {
      console.error("Save platform settings error:", saveError);
      res.status(500).json({ message: "Unable to save platform settings." });
    }
  }
);

router.post(
  "/admin/import",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { data, error } = validateSettings(req.body);
    if (error) return res.status(400).json({ message: error });
    try {
      const existing = await PlatformSettings.findOne({ key: "platform" });
      if (existing) {
        const same = Object.entries(data).every(
          ([field, value]) => existing[field] === value
        );
        return res.json({
          success: true,
          imported: false,
          alreadyPresent: same,
          conflict: !same,
        });
      }
      await PlatformSettings.create({ key: "platform", ...data });
      res.status(201).json({
        success: true,
        imported: true,
        alreadyPresent: false,
        conflict: false,
      });
    } catch (error) {
      console.error("Import platform settings error:", error);
      res.status(500).json({ message: "Unable to import platform settings." });
    }
  }
);

module.exports = router;
