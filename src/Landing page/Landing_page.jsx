
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import "./Landing_page.css";
import { useNavigate } from "react-router-dom";
import { apiFetch } from "../utils/api";
const INTERNSHIP_API_URL = "http://localhost:5000/api/internships";
const REVIEW_API_URL = "http://localhost:5000/api/reviews";
const SETTINGS_API_URL = "http://localhost:5000/api/settings/public";
const reveal = {
  hidden: { opacity: 0, y: 35 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.65, ease: "easeOut" },
  },
};

const stagger = {
  hidden: {},
  visible: {
    transition: {
      staggerChildren: 0.15,
    },
  },
};

function Reveal({ children, className = "" }) {
  return (
    <motion.div
      className={className}
      variants={reveal}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
    >
      {children}
    </motion.div>
  );
}


export default function LandingPage() {
  const [featuredInternships, setFeaturedInternships] = useState([]);
  const [internshipLoadError, setInternshipLoadError] = useState("");
  const [reviews, setReviews] = useState([]);
  const [reviewsError, setReviewsError] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [settingsError, setSettingsError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

   async function loadFeaturedInternships() {
  try {
    setInternshipLoadError("");

    const response = await apiFetch(INTERNSHIP_API_URL);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.message || "Unable to load internships.");
    }

    // Support different API response formats
    const internshipList = Array.isArray(data)
      ? data
      : Array.isArray(data.internships)
      ? data.internships
      : Array.isArray(data.data)
      ? data.data
      : [];

    if (active) {
      setFeaturedInternships(internshipList.slice(0, 3));
    }
  } catch (error) {
    console.error("Load featured internships error:", error);

    if (active) {
      setInternshipLoadError(
        error.message || "Unable to load featured internships."
      );
      setFeaturedInternships([]);
    }
  }
}
    async function loadReviews() {
      try {
        setReviewsError("");
        const response = await apiFetch(REVIEW_API_URL);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Unable to load reviews.");
        }
        if (active) setReviews(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Load published reviews error:", error);
        if (active) {
          setReviewsError(error.message || "Unable to load reviews.");
          setReviews([]);
        }
      }
    }

    async function loadAnnouncement() {
      try {
        setSettingsError("");
        const response = await apiFetch(SETTINGS_API_URL);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Unable to load announcement.");
        }
        if (active) setAnnouncement(data.announcement || "");
      } catch (error) {
        console.error("Load homepage announcement error:", error);
        if (active) {
          setSettingsError(
            error.message || "Unable to load homepage announcement."
          );
          setAnnouncement("");
        }
      }
    }

    loadFeaturedInternships();
    loadReviews();
    loadAnnouncement();

    window.addEventListener(
      "internconnect-update",
      loadFeaturedInternships
    );
    window.addEventListener("storage", loadFeaturedInternships);
    window.addEventListener("internconnect-update", loadReviews);
    window.addEventListener("storage", loadReviews);
    window.addEventListener("internconnect-update", loadAnnouncement);
    window.addEventListener("storage", loadAnnouncement);

    return () => {
      active = false;
      window.removeEventListener(
        "internconnect-update",
        loadFeaturedInternships
      );
      window.removeEventListener("storage", loadFeaturedInternships);
      window.removeEventListener("internconnect-update", loadReviews);
      window.removeEventListener("storage", loadReviews);
      window.removeEventListener("internconnect-update", loadAnnouncement);
      window.removeEventListener("storage", loadAnnouncement);
    };
  }, []);
  return (
    <main className="landing-page">
      {announcement && (
        <div className="page-container">
          <p className="demo-notice" role="status">{announcement}</p>
        </div>
      )}
      {settingsError && (
        <div className="page-container">
          <p className="demo-notice" role="alert">{settingsError}</p>
        </div>
      )}
      <div className="learning-content">

        {/* HERO SECTION - KEEP EXISTING DESIGN */}
        <section className="landing-hero">
          <motion.div
            className="hero-copy"
            initial="hidden"
            animate="visible"
            variants={stagger}
          >
            <motion.h1 id="landing-title" variants={reveal}>
              Find the internship
              <br />
              that moves you <span>forward.</span>
            </motion.h1>

            <motion.div className="hero-actions" variants={reveal}>
              <Link className="hero-cta" to="/internships">
                Browse internships <span aria-hidden="true">→</span>
              </Link>
            </motion.div>
          </motion.div>

          <motion.div
            className="hero-image"
            role="img"
            aria-label="Students collaborating on a project"
            initial={{ opacity: 0, scale: 1.08 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.1, ease: "easeOut" }}
          />
        </section>

        {/* WHY CHOOSE INTERNCONNECT */}
        <Reveal>
          <section className="learning-section why-section">
            <div className="section-heading">
              <div>
                <h2>Why InternConnect</h2>
                <h1>A better way to begin your career</h1>
              </div>
            </div>

            
            <div className="why-grid">
              <motion.div
                className="why-item"
                variants={reveal}
                whileHover={{ y: -5 }}
              >
                
                <h3>Discover Opportunities</h3>
                <p>
                  Explore internship opportunities across
                  different industries and career domains.
                </p>
              </motion.div>

              <motion.div
                className="why-item"
                variants={reveal}
                whileHover={{ y: -5 }}
              >
                
                <h3>Build Your Skills</h3>
                <p>
                  Access guidance and resources that support
                  your professional development.
                </p>
              </motion.div>

              <motion.div
                className="why-item"
                variants={reveal}
                whileHover={{ y: -5 }}
              >
                
                <h3>Apply with Ease</h3>
                <p>
                  Explore internship details and submit
                  applications through a simple process.
                </p>
              </motion.div>

              <motion.div
                className="why-item"
                variants={reveal}
                whileHover={{ y: -5 }}
              >
                
                <h3>Track Your Progress</h3>
                <p>
                  Stay informed about your applications
                  and follow their progress through your dashboard.
                </p>
              </motion.div>
            </div>
          </section>
        </Reveal>

{/* FEATURED INTERNSHIPS */}
<section className="learning-section featured-section">
  <div className="section-heading">
    <div>
      <h2>Featured Internships</h2>
      <h1>Find your next opportunity</h1>
    </div>

    <Link to="/internships" className="featured-explore">
      View All Internships →
    </Link>
  </div>

  {internshipLoadError && (
    <p className="demo-notice" role="alert">
      {internshipLoadError}
    </p>
  )}

  {featuredInternships.length > 0 ? (
    <motion.div
      className="featured-list"
      variants={stagger}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.1 }}
    >
      {featuredInternships.map((internship) => {
        const internshipId = internship.id || internship._id;

        return (
          <motion.article
            className="featured-row"
            key={internshipId}
            variants={reveal}
            whileHover={{ x: 5 }}
            transition={{ duration: 0.2 }}
          >
            <div className="featured-main">
              <span className="featured-category">
                {internship.category || "Internship"}
              </span>

              <h3>{internship.title}</h3>

              <p className="featured-company">
                {internship.company}
              </p>

              <div className="featured-tags">
                {(internship.tags || []).map((tag, index) => (
                  <span key={`${tag}-${index}`}>{tag}</span>
                ))}
              </div>
            </div>

            <div className="featured-info">
              <span>
                Location: {internship.location || "Not specified"}
              </span>

              <span>
                Duration: {internship.duration || "Not specified"}
              </span>

              <span>
                Mode: {internship.mode || "Not specified"}
              </span>
            </div>

            <div className="featured-end">
              <div className="featured-stipend">
                <small>Monthly stipend</small>
                <strong>{internship.stipend || "Not specified"}</strong>
              </div>

              <Link to={`/internships/${internshipId}`}>
                View Details →
              </Link>
            </div>
          </motion.article>
        );
      })}
    </motion.div>
  ) : (
    !internshipLoadError && (
      <div className="featured-empty">
        <h3>No featured internships available yet.</h3>
        <p>
          New opportunities will appear here when they are published.
        </p>
        <Link to="/internships">Explore All Internships →</Link>
      </div>
    )
  )}
</section>


{/* STUDENT REVIEWS */}
<section className="reviews-section">
  <div className="reviews-container">

    <div className="reviews-header">
      <div>
        <h1 className="reviews-subtitle">STUDENT EXPERIENCES</h1>
        <h2 className="reviews-heading">
          Real Stories. Real Experiences.
        </h2>
       
      </div>

      <button
        type="button"
        className="write-review-btn"
        onClick={() => navigate("/review")}
      >
        Share Your Experience →
      </button>
    </div>

    <div className="reviews-grid">
      {reviewsError && (
        <p className="demo-notice" role="alert">{reviewsError}</p>
      )}
      {reviews.length > 0 ? (
        reviews.map((review) => {
          const maskedEmail = review.maskedEmail || "Email not provided";

          return (
            <motion.div
              className="review-item"
              key={review.id}
              whileHover={{ y: -7 }}
              transition={{ duration: 0.25 }}
            >
              <div className="review-card-top">
                <span className="review-quote">“</span>
                <div className="review-stars">
                  {"★".repeat(Number(review.rating))}
                  {"☆".repeat(5 - Number(review.rating))}
                </div>
              </div>

              <p className="review-text">
                {review.message}
              </p>

              <div className="review-profile">
                <div className="review-avatar">
                  {review.name?.charAt(0).toUpperCase() || "S"}
                </div>

                <div className="review-user-details">
                  <h3>{review.name || "Student"}</h3>
                  <p>{maskedEmail}</p>
                </div>
              </div>
            </motion.div>
          );
        })
      ) : (
        <div className="no-reviews">
          <h3>Be the first to share your experience!</h3>
          <p>Your feedback helps us make InternConnect better.</p>
        </div>
      )}
    </div>

  </div>
</section>

         
       {/* KICKSTART YOUR CAREER / ENQUIRY */}
<Reveal>
  <section className="learning-section kickstart-section">

    <div className="kickstart-content">
      <p className="kickstart-label">WE ARE HERE TO HELP</p>

      <h2>
        Have questions?
        <br />
        Let's talk.
      </h2>

      <p className="kickstart-description">
        Need help understanding internships, applications
        or the opportunities available on InternConnect?
        Get in touch with us. We would be happy to help.
      </p>
<Link
  to="/enquiry#send-enquiry"
  className="enquiry-button"
>
  Send an Enquiry
</Link>
    </div>

    <div className="kickstart-image">
      <img
        src="/images/kickstart-help.webp.jpeg"
        alt="Student thinking and working on a laptop"
      />
    </div>

  </section>
</Reveal>
      </div>
    </main>
  );
}
