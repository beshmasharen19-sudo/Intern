
const mongoose = require("mongoose");

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      required: true,
    },
    changedAt: {
      type: Date,
      default: Date.now,
    },
    changedBy: {
      type: String,
      default: "System",
    },
    date: Date,
    note: String,
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },
    studentId: String,
    studentName: String,
    studentEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    resumeLink: {
  type: String,
  required: true,
  trim: true,
},
    internshipId: {
      type: String,
      required: true,
    },
    internshipTitle: String,
    company: String,
    status: {
      type: String,
      default: "Pending",
    },
    statusEmailSentFor: String,
    appliedAt: {
      type: Date,
      default: Date.now,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
    strict: false,
  }
);

applicationSchema.index(
  { studentEmail: 1, internshipId: 1 },
  { unique: true }
);

module.exports = mongoose.model("Application", applicationSchema);
