const mongoose = require("mongoose");

const quizAttemptSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    score: { type: Number, required: true, min: 0, max: 100 },
    passingScore: { type: Number, required: true, min: 1, max: 100 },
    passed: { type: Boolean, required: true },
    answers: { type: [Number], default: [] },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const courseEnrollmentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    courseId: { type: String, required: true, index: true },
    studentId: { type: String, required: true, index: true },
    studentName: { type: String, required: true, trim: true },
    studentEmail: { type: String, required: true, lowercase: true, trim: true },
    completedLessons: { type: [String], default: [] },
    quizAttempts: { type: [quizAttemptSchema], default: [] },
    enrolledAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

courseEnrollmentSchema.index(
  { courseId: 1, studentId: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "CourseEnrollment",
  courseEnrollmentSchema
);
