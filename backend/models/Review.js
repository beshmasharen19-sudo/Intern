const mongoose = require("mongoose");

const reviewSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
      select: false,
    },
    rating: { type: Number, required: true, min: 1, max: 5 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    status: {
      type: String,
      enum: ["Published"],
      default: "Published",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Review", reviewSchema);
