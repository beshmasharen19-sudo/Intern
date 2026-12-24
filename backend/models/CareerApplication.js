const mongoose = require("mongoose");

const privateNoteSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
    },
    note: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    createdBy: {
      type: String,
      default: "",
    },
  },
  { _id: false }
);

const careerApplicationSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },
    studentId: {
      type: String,
      required: true,
      index: true,
    },
    studentName: {
      type: String,
      required: true,
      trim: true,
    },
    studentEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    jobId: {
      type: String,
      required: true,
    },
    jobTitle: {
      type: String,
      required: true,
      trim: true,
    },
    company: {
      type: String,
      default: "",
      trim: true,
    },
    skills: {
      type: String,
      default: "",
      trim: true,
    },
    education: {
      type: String,
      default: "",
      trim: true,
    },
    experience: {
      type: String,
      default: "",
      trim: true,
    },
    coverLetter: {
      type: String,
      default: "",
      trim: true,
    },
    profileImageId: {
      type: String,
      default: "",
      trim: true,
    },
    resumeId: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["New", "Responded", "Completed"],
      default: "New",
    },
    response: {
      type: String,
      default: "",
      trim: true,
      maxlength: 10000,
    },
    respondedAt: Date,
    privateNotes: {
      type: [privateNoteSchema],
      default: [],
    },
  },
  { timestamps: true }
);

careerApplicationSchema.index(
  { studentId: 1, jobId: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "CareerApplication",
  careerApplicationSchema
);
