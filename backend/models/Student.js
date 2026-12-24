
const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      default: "student",
      enum: ["student", "admin"],
    },
    phone: { type: String, default: "", trim: true },
    location: { type: String, default: "", trim: true },
    college: { type: String, default: "", trim: true },
    degree: { type: String, default: "", trim: true },
    department: { type: String, default: "", trim: true },
    graduationYear: { type: String, default: "", trim: true },
    about: { type: String, default: "", trim: true },
    skills: { type: String, default: "", trim: true },
    preferredDomain: { type: String, default: "", trim: true },
    workMode: {
      type: String,
      enum: ["", "Remote", "On-site", "Hybrid", "Any"],
      default: "",
    },
    github: { type: String, default: "", trim: true },
    linkedin: { type: String, default: "", trim: true },
    portfolio: { type: String, default: "", trim: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Student", studentSchema);
