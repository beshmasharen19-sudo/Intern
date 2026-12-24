
import { useEffect, useState } from "react";
import { useLocation, useNavigate, Link, useParams } from "react-router-dom";
import { getCurrentUser } from "../../utils/internconnectStorage";
import { saveCourseMedia } from "../../utils/courseMediaStorage";
import { API_BASE_URL, apiFetch } from "../../utils/api";
import "./CareerApplication.css";

const API_URL = `${API_BASE_URL}/careers`;

export default function CareerApplication() {
  const location = useLocation();
  const navigate = useNavigate();
  const { jobId } = useParams();

  const [job, setJob] = useState(location.state?.job || null);
  const student = getCurrentUser();

  const [form, setForm] = useState({
    name: student?.name || "",
    email: student?.email || "",
    phone: "",
    skills: "",
    education: "",
    experience: "",
    coverLetter: "",
  });

  const [profileImage, setProfileImage] = useState(null);
  const [resume, setResume] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [jobLoading, setJobLoading] = useState(
    Boolean(jobId && !location.state?.job)
  );

  useEffect(() => {
    if (!jobId || job) return undefined;

    let active = true;

    async function loadJob() {
      try {
        const response = await apiFetch(`${API_URL}/opportunities`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load career opportunity."
          );
        }
        const found = (Array.isArray(data) ? data : []).find(
          (item) => item.id === jobId
        );
        if (!found) {
          throw new Error("This career opportunity is no longer available.");
        }
        if (active) setJob(found);
      } catch (loadError) {
        if (active) {
          setError(
            loadError.message || "Unable to load career opportunity."
          );
        }
      } finally {
        if (active) setJobLoading(false);
      }
    }

    loadJob();
    return () => {
      active = false;
    };
  }, [jobId, job]);

  if (!job) {
    return (
      <div className="career-application-page">
        <div className="career-application-card">
          <h2>{jobLoading ? "Loading opportunity..." : "Job details not found"}</h2>
          <p>{error || "Please select a career opportunity again."}</p>
          <Link to="/career-opportunities">
            Browse Careers
          </Link>
        </div>
      </div>
    );
  }

  if (!student || student.role !== "student") {
    return (
      <div className="career-application-page">
        <div className="career-application-card">
          <h2>Please log in as a student</h2>
          <p>You need a student account to apply for this opportunity.</p>
          <Link to="/student-login">Go to Student Login</Link>
        </div>
      </div>
    );
  }

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  const handleProfileImage = (e) => {
    const file = e.target.files[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      e.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Profile image must be below 5 MB.");
      e.target.value = "";
      return;
    }

    setError("");
    setProfileImage(file);
  };

  const handleResume = (e) => {
    const file = e.target.files[0];

    if (!file) return;

    const allowedTypes = [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Resume must be PDF, DOC, or DOCX.");
      e.target.value = "";
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setError("Resume must be below 10 MB.");
      e.target.value = "";
      return;
    }

    setError("");
    setResume(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!resume) {
      setError("Please upload your resume.");
      return;
    }

    if (!student || student.role !== "student") {
      setError("Please log in as a student before applying.");
      return;
    }

    if (
      !form.name.trim() ||
      !form.email.trim() ||
      !form.phone.trim()
    ) {
      setError("Please complete your name, email, and phone.");
      return;
    }

    try {
      setLoading(true);

      let imageMedia = null;
      let resumeMedia = null;

      if (profileImage) {
        imageMedia = await saveCourseMedia(profileImage);
      }

      resumeMedia = await saveCourseMedia(resume);

      const response = await apiFetch(`${API_URL}/applications`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jobId: job.id || jobId,
          phone: form.phone.trim(),
          skills: form.skills.trim(),
          education: form.education.trim(),
          experience: form.experience.trim(),
          coverLetter: form.coverLetter.trim(),
          profileImageId: imageMedia?.id || "",
          resumeId: resumeMedia?.id || "",
        }),
      });
      const result = await response.json();

      if (!response.ok || !result?.success) {
        throw new Error(result.message || "Could not submit your application.");
      }

      setSuccess(true);
    } catch (err) {
      console.error("Career application error:", err);
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="career-application-page">
        <div className="career-application-card success-card">
          <h2>Application Submitted!</h2>
          <p>
            Your application for {job.title || "this opportunity"} has
            been submitted successfully.
          </p>
          <button onClick={() => navigate("/career-opportunities")}>
            Back to Careers
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="career-application-page">
      <div className="career-application-card">
        <Link to="/career-opportunities" className="back-link">
          ← Back to Careers
        </Link>

        <h1>Career Application</h1>
        <p className="application-subtitle">
          Complete your details to apply for this opportunity.
        </p>

        <div className="selected-job">
          <h3>{job.title || job.role}</h3>
          <p>{job.company || "Company"}</p>
        </div>

        <form onSubmit={handleSubmit}>
          <h3>Personal Information</h3>

          <label>Full Name *</label>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            required
          />

          <label>Email Address *</label>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            required
          />

          <label>Phone Number *</label>
          <input
            type="tel"
            name="phone"
            value={form.phone}
            onChange={handleChange}
            required
          />

          <label>Profile Image (Optional)</label>
          <input
            type="file"
            accept="image/*"
            onChange={handleProfileImage}
          />

          <label>Resume (PDF, DOC, DOCX) *</label>
          <input
            type="file"
            accept=".pdf,.doc,.docx"
            onChange={handleResume}
            required
          />

          <h3>Professional Details</h3>

          <label>Skills</label>
          <textarea
            name="skills"
            value={form.skills}
            onChange={handleChange}
            placeholder="Example: React, JavaScript, HTML, CSS"
          />

          <label>Education</label>
          <textarea
            name="education"
            value={form.education}
            onChange={handleChange}
            placeholder="Your degree, college, and department"
          />

          <label>Experience</label>
          <textarea
            name="experience"
            value={form.experience}
            onChange={handleChange}
            placeholder="Your previous experience or projects"
          />

          <label>Why are you applying for this role?</label>
          <textarea
            name="coverLetter"
            value={form.coverLetter}
            onChange={handleChange}
            placeholder="Tell us why you are interested in this opportunity..."
            rows="5"
          />

          {error && <p className="application-error">{error}</p>}

          <button type="submit" disabled={loading}>
            {loading ? "Submitting..." : "Submit Application"}
          </button>
        </form>
      </div>
    </div>
  );
}
