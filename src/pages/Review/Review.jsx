
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { API_BASE_URL, apiFetch } from "../../utils/api";
import "./Review.css";

const API_URL = `${API_BASE_URL}/reviews`;

export default function Review() {
  const navigate = useNavigate();

  const [review, setReview] = useState({
    name: "",
    email: "",
    rating: "5",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      const response = await apiFetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: review.name.trim(),
          email: review.email.trim(),
          rating: Number(review.rating),
          message: review.message.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to submit your review.");
      }

      alert("Thank you! Your review has been submitted.");
      navigate("/");
    } catch (submitError) {
      console.error("Review submission error:", submitError);
      setError(submitError.message || "Unable to submit your review.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="review-page">

      <div className="review-page-header">
        <button
          className="review-back-btn"
          onClick={() => navigate("/")}
        >
          ← Back to Home
        </button>

        <span>INTERNCONNECT</span>
      </div>

      <div className="review-page-content">

        <div className="review-intro">
          <p className="review-tag">YOUR FEEDBACK MATTERS</p>

          <h1>Share Your Experience</h1>

          <p>
            Your feedback helps us improve InternConnect
            and helps other students discover better opportunities.
          </p>

          <div className="review-benefits">
            <div>
              <span>01</span>
              <p>Share your experience</p>
            </div>

            <div>
              <span>02</span>
              <p>Help other students</p>
            </div>

            <div>
              <span>03</span>
              <p>Help us improve</p>
            </div>
          </div>
        </div>

        <form className="review-form-page" onSubmit={handleSubmit}>

          <h2>Write Your Review</h2>

          <p className="review-form-description">
            Fill in the details below to submit your feedback.
          </p>

          <div className="review-input-group">
            <label>Your Name</label>
            <input
              type="text"
              placeholder="Enter your full name"
              value={review.name}
              maxLength={60}
              onChange={(e) =>
                setReview({ ...review, name: e.target.value })
              }
              required
            />
          </div>

          <div className="review-input-group">
            <label>Email Address</label>
            <input
              type="email"
              placeholder="Enter your email address"
              value={review.email}
              onChange={(e) =>
                setReview({ ...review, email: e.target.value })
              }
              required
            />
            <small>Your email will not be displayed publicly.</small>
          </div>

          <div className="review-input-group">
            <label>Your Rating</label>

            <select
              value={review.rating}
              onChange={(e) =>
                setReview({ ...review, rating: e.target.value })
              }
            >
              <option value="5">★★★★★ - Excellent</option>
              <option value="4">★★★★☆ - Very Good</option>
              <option value="3">★★★☆☆ - Good</option>
              <option value="2">★★☆☆☆ - Fair</option>
              <option value="1">★☆☆☆☆ - Needs Improvement</option>
            </select>
          </div>

          <div className="review-input-group">
            <label>Your Experience</label>

            <textarea
  rows="5"
  maxLength={500}
  placeholder="Tell us about your experience with InternConnect..."
  value={review.message}
  onChange={(e) =>
    setReview({ ...review, message: e.target.value })
  }
  required
/>
          </div>

          {error && <p className="demo-notice" role="alert">{error}</p>}

          <button
            type="submit"
            className="review-submit-page"
            disabled={submitting}
          >
            {submitting ? "Submitting..." : "Submit Review"}
            <span> →</span>
          </button>

        </form>
      </div>
    </div>
  );
}
