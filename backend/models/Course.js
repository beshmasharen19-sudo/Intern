const mongoose = require("mongoose");

const materialSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: "" },
    url: { type: String, default: "" },
    fileId: { type: String, default: "" },
    fileName: { type: String, default: "" },
    type: { type: String, default: "" },
  },
  { _id: false }
);

const lessonSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    videoUrl: { type: String, default: "" },
    videoFileId: { type: String, default: "" },
    videoFileName: { type: String, default: "" },
    materials: { type: [materialSchema], default: [] },
    materialUrl: { type: String, default: "" },
  },
  { _id: false }
);

const quizQuestionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    question: { type: String, required: true, trim: true },
    options: { type: [String], required: true },
    correctAnswer: { type: Number, required: true, min: 0, max: 3 },
  },
  { _id: false }
);

const courseSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: { type: String, required: true, trim: true },
    category: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    duration: { type: String, default: "", trim: true },
    thumbnail: { type: String, default: "", trim: true },
    thumbnailFileId: { type: String, default: "", trim: true },
    thumbnailFileName: { type: String, default: "", trim: true },
    lessons: { type: [lessonSchema], default: [] },
    quiz: {
      passingScore: { type: Number, default: 70, min: 1, max: 100 },
      questions: { type: [quizQuestionSchema], default: [] },
    },
    status: {
      type: String,
      enum: ["Published", "Unpublished"],
      default: "Published",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Course", courseSchema);
