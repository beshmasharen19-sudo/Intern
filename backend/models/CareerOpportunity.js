const mongoose = require("mongoose");

const careerOpportunitySchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
    },
    location: {
      type: String,
      default: "",
      trim: true,
    },
    workMode: {
      type: String,
      default: "",
      trim: true,
    },
    jobType: {
      type: String,
      default: "",
      trim: true,
    },
    salary: {
      type: String,
      default: "",
      trim: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    responsibilities: {
      type: String,
      default: "",
      trim: true,
    },
    status: {
      type: String,
      enum: ["Published", "Unpublished"],
      default: "Published",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model(
  "CareerOpportunity",
  careerOpportunitySchema
);
