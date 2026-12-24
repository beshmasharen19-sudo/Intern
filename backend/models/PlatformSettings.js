const mongoose = require("mongoose");

const platformSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: "platform",
    },
    platformName: {
      type: String,
      default: "InternConnect",
      trim: true,
      maxlength: 100,
    },
    contactEmail: {
      type: String,
      default: "",
      trim: true,
      maxlength: 254,
    },
    adminName: {
      type: String,
      default: "Administrator",
      trim: true,
      maxlength: 100,
    },
    adminEmail: {
      type: String,
      default: "",
      trim: true,
      maxlength: 254,
    },
    announcement: {
      type: String,
      default: "",
      trim: true,
      maxlength: 1000,
    },
    notifications: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("PlatformSettings", platformSettingsSchema);
