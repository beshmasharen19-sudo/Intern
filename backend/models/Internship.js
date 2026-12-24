const mongoose = require("mongoose");

const internshipSchema = new mongoose.Schema(
  {
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      default: null,
      index: true,
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected", "closed"],
      default: "approved",
      index: true,
    },
    rejectionReason: { type: String, default: "", trim: true },
    paid: { type: Boolean, default: false },
    stipendAmount: { type: String, default: "", trim: true },
    responsibilities: { type: [String], default: [] },
    vacancies: { type: Number, default: 1, min: 1 },
    applicationDeadline: { type: Date, default: null },
    eligibilityCriteria: { type: [String], default: [] },
    workMode: { type: String, default: "", trim: true },
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    duration: {
      type: String,
      default: "",
      trim: true,
    },
    mode: {
      type: String,
      default: "",
      trim: true,
    },
    stipend: {
      type: String,
      default: "",
      trim: true,
    },
    category: {
      type: String,
      default: "",
      trim: true,
    },
    categoryKey: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    requirements: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      default: "Accepting applications",
      trim: true,
    },
    applicants: {
      type: Number,
      default: 0,
      min: 0,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
    isHidden: {
      type: Boolean,
      default: false,
    },
    initials: {
      type: String,
      default: "",
      trim: true,
    },
    previewTitle: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true, strict: false }
);

module.exports = mongoose.model("Internship", internshipSchema);
