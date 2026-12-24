const express = require("express");
const { randomUUID } = require("crypto");
const Review = require("../models/Review");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();

function maskedEmail(email) {
  const [name, domain] = email.split("@");
  if (!name || !domain) return "";
  return `${name[0]}${"*".repeat(Math.min(Math.max(name.length - 1, 1), 5))}@${domain}`;
}

function validateReview(review) {
  if (!review || typeof review !== "object" || Array.isArray(review)) {
    return { error: "Review details are required." };
  }
  const { name, email, rating, message } = review;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 60 ||
    typeof email !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
    typeof message !== "string" ||
    !message.trim() ||
    message.trim().length > 500 ||
    !Number.isInteger(Number(rating)) ||
    Number(rating) < 1 ||
    Number(rating) > 5
  ) {
    return { error: "Please provide a name, valid email, rating, and review." };
  }
  return {
    data: {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      rating: Number(rating),
      message: message.trim(),
    },
  };
}

router.get("/", async (req, res) => {
  try {
    const reviews = await Review.find({ status: "Published" })
      .select("id name rating message createdAt +email")
      .sort({ createdAt: -1 })
      .limit(12);
    res.json(
      reviews.map((review) => ({
        id: review.id,
        name: review.name,
        rating: review.rating,
        message: review.message,
        maskedEmail: maskedEmail(review.email),
        createdAt: review.createdAt,
      }))
    );
  } catch (error) {
    console.error("Fetch reviews error:", error);
    res.status(500).json({ message: "Unable to load reviews." });
  }
});

router.post("/", async (req, res) => {
  const { data, error } = validateReview(req.body);
  if (error) return res.status(400).json({ message: error });
  try {
    const review = await Review.create({
      ...data,
      id: randomUUID(),
    });
    res.status(201).json({ success: true, id: review.id });
  } catch (createError) {
    if (createError.code === 11000) {
      return res.status(409).json({ message: "Review ID already exists." });
    }
    console.error("Create review error:", createError);
    res.status(500).json({ message: "Unable to submit review." });
  }
});

router.post(
  "/import",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const legacyReviews = req.body?.reviews;
    if (!Array.isArray(legacyReviews) || legacyReviews.length > 500) {
      return res.status(400).json({
        message: "Import must contain up to 500 reviews.",
      });
    }
    const result = { imported: 0, alreadyPresent: 0, conflicts: 0, failed: 0 };
    for (const legacy of legacyReviews) {
      const { data, error } = validateReview(legacy);
      if (
        error ||
        (typeof legacy.id !== "string" && typeof legacy.id !== "number")
      ) {
        result.conflicts += 1;
        continue;
      }
      try {
        const id = String(legacy.id);
        const existing = await Review.findOne({ id }).select("+email");
        if (existing) {
          const same =
            existing.name === data.name &&
            existing.email === data.email &&
            existing.rating === data.rating &&
            existing.message === data.message;
          result[same ? "alreadyPresent" : "conflicts"] += 1;
          continue;
        }
        await Review.create({
          ...data,
          id,
          createdAt:
            legacy.createdAt && !Number.isNaN(Date.parse(legacy.createdAt))
              ? new Date(legacy.createdAt)
              : new Date(),
        });
        result.imported += 1;
      } catch (importError) {
        console.error("Import legacy review error:", importError);
        result.failed += 1;
      }
    }
    res.json({ success: true, ...result });
  }
);

module.exports = router;
