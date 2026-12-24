
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import {
  getCurrentUser,
} from "../../utils/internconnectStorage";
import { apiFetch } from "../../utils/api";

import "./ApplyInternship.css";

const APPLICATION_API_URL = "http://localhost:5000/api/applications";
const INTERNSHIP_API_URL = "http://localhost:5000/api/internships";

function ApplyInternship() {
  const navigate = useNavigate();
  
  const { internshipId } = useParams();

  const currentUser = getCurrentUser();

  const [internship, setInternship] = useState(null);
  const [checkingInternship, setCheckingInternship] = useState(true);
  const [serverApplications, setServerApplications] = useState([]);
  const [checkingApplications, setCheckingApplications] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [formData, setFormData] = useState({
    email: currentUser?.email || "",
    phone: "",
    college: "",
    degree: "",
    department: "",
    currentYear: "",
    cgpa: "",
    skills: "",
    projects: "",
    resumeLink: "",
    reason: "",
    availability: "",
  });

  useEffect(() => {
    let isMounted = true;

    async function loadInternship() {
      try {
        setCheckingInternship(true);
        const response = await apiFetch(
          `${INTERNSHIP_API_URL}/${encodeURIComponent(internshipId)}`
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load internship.");
        }

        if (isMounted) setInternship(data);
      } catch (error) {
        console.error("Load internship error:", error);
        if (isMounted) {
          setInternship(null);
          setErrorMessage(
            error.message || "Unable to load internship details."
          );
        }
      } finally {
        if (isMounted) setCheckingInternship(false);
      }
    }

    async function loadApplications() {
      try {
        setCheckingApplications(true);
        setErrorMessage("");

        const response = await apiFetch(APPLICATION_API_URL);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to check applications."
          );
        }

        if (isMounted) {
          setServerApplications(
            Array.isArray(data)
              ? data
              : data.applications || []
          );
        }
      } catch (error) {
        if (isMounted) {
          console.error("Load applications error:", error);
          setErrorMessage(
            "Could not connect to the server. Please check whether the backend is running."
          );
        }
      } finally {
        if (isMounted) {
          setCheckingApplications(false);
        }
      }
    }

    loadInternship();

if (currentUser) {
  loadApplications();
} else {
  setCheckingApplications(false);
}

    return () => {
      isMounted = false;
    };
  }, [internshipId]);

  const alreadyApplied = currentUser
    ? serverApplications.some(
        (application) =>
          application.studentEmail?.toLowerCase() ===
            currentUser.email?.toLowerCase() &&
          String(application.internshipId) ===
            String(internshipId)
      )
    : false;

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  // Submit application to MongoDB.
  async function handleSubmit(event) {
    event.preventDefault();

    if (!currentUser) {
      alert("Please log in before applying.");
      navigate("/student-login");
      return;
    }

    if (!internship) {
      setErrorMessage("Internship not found.");
      return;
    }

    if (alreadyApplied) {
      setErrorMessage(
        "You have already applied for this internship."
      );
      return;
    }

    const application = {
      contactEmail: formData.email.trim(),
      studentPhone: formData.phone.trim(),

      internshipId: internship.id,
      internshipTitle: internship.title,
      company: internship.company,

      applicationType: "Internship",

      college: formData.college.trim(),
      degree: formData.degree.trim(),
      department: formData.department.trim(),
      currentYear: formData.currentYear,
      cgpa: formData.cgpa,
      skills: formData.skills.trim(),
      projects: formData.projects.trim(),
      resumeLink: formData.resumeLink.trim(),
      reason: formData.reason.trim(),
      availability: formData.availability,

    };

    try {
      setSubmitting(true);
      setErrorMessage("");

      const response = await apiFetch(APPLICATION_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(application),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Application submission failed."
        );
      }

      const savedApplication =
        data.application || application;

      setServerApplications((previous) => [
        ...previous,
        savedApplication,
      ]);

      window.dispatchEvent(
        new Event("internconnect-update")
      );

      alert("Your application has been submitted successfully!");

      navigate("/student-dashboard");
    } catch (error) {
      setErrorMessage(
        error.message || "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

// Redirect directly to login if the student is not logged in.
if (!currentUser) {
  return (
    <Navigate
      to="/student-login"
      replace
      state={{
        from: `/internships/${internshipId}/apply`,
      }}
    />
  );
}
  // Checking applications.
  if (checkingApplications || checkingInternship) {
    return (
      <main className="apply-page">
        <section className="apply-empty-state">
          <h1>Checking application status...</h1>
          <p>Please wait a moment.</p>
        </section>
      </main>
    );
  }

  // Internship not found.
  if (!internship) {
    return (
      <main className="apply-page">
        <section className="apply-empty-state">
          <h1>{errorMessage || "Internship not found"}</h1>
          <p>This internship may no longer be available.</p>

          <button
            className="apply-primary-button"
            onClick={() => navigate("/internships")}
          >
            Browse Internships
          </button>
        </section>
      </main>
    );
  }

  // Already applied.
  if (alreadyApplied) {
    return (
      <main className="apply-page">
        <section className="apply-empty-state">
          <h1>You have already applied!</h1>

          <p>
            You cannot submit another application for this internship.
          </p>

          <button
            className="apply-primary-button"
            onClick={() => navigate("/student-dashboard")}
          >
            Go to Dashboard
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="apply-page">
      <section className="apply-container">

        <Link
          to="/internships"
          className="apply-back-link"
        >
          ← Back to Internships
        </Link>

        {/* Page heading */}
        <div className="apply-heading">
          <span className="apply-eyebrow">
            INTERNCONNECT APPLICATION
          </span>

          <h1>Apply for Internship</h1>

          <p>
            Complete your details to apply for{" "}
            <strong>{internship.title}</strong> at{" "}
            <strong>{internship.company}</strong>.
          </p>
        </div>

      <form
  onSubmit={handleSubmit}
  className="apply-form-card"
>

          {/* Applicant information */}
          <div className="apply-applicant-info">
            <div className="apply-avatar">
              {(currentUser.name || "S")
                .charAt(0)
                .toUpperCase()}
            </div>

            <div>
              <span>Applying as</span>
              <strong>{currentUser.name}</strong>
              <small>{currentUser.email}</small>
            </div>
          </div>

          {/* Section 1 */}
          <section className="apply-form-section">
            <div className="apply-section-heading">
              <div className="apply-section-number">01</div>

              <div>
                <h2>Personal Information</h2>
                <p>
                  Provide your contact details.
                </p>
              </div>
            </div>

            <div className="apply-form-grid">

              <label className="apply-field">
                <span>Full Name</span>
                <input
                  type="text"
                  value={currentUser.name || ""}
                  readOnly
                />
              </label>

              <label className="apply-field">
                <span>
                  Contact Email <b>*</b>
                </span>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="Enter your email"
                  required
                />
              </label>

              <label className="apply-field">
                <span>
                  Phone Number <b>*</b>
                </span>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Enter your phone number"
                  required
                />
              </label>

            </div>
          </section>

          {/* Section 2 */}
          <section className="apply-form-section">
            <div className="apply-section-heading">
              <div className="apply-section-number">02</div>

              <div>
                <h2>Academic Information</h2>
                <p>
                  Tell us about your current education.
                </p>
              </div>
            </div>

            <div className="apply-form-grid">

              <label className="apply-field">
                <span>
                  College Name <b>*</b>
                </span>
                <input
                  type="text"
                  name="college"
                  value={formData.college}
                  onChange={handleChange}
                  placeholder="Enter your college name"
                  required
                />
              </label>

              <label className="apply-field">
                <span>
                  Degree <b>*</b>
                </span>
                <input
                  type="text"
                  name="degree"
                  value={formData.degree}
                  onChange={handleChange}
                  placeholder="Example: B.E / B.Tech"
                  required
                />
              </label>

              <label className="apply-field">
                <span>
                  Department <b>*</b>
                </span>
                <input
                  type="text"
                  name="department"
                  value={formData.department}
                  onChange={handleChange}
                  placeholder="Enter your department"
                  required
                />
              </label>

              <label className="apply-field">
                <span>
                  Current Year <b>*</b>
                </span>
                <select
                  name="currentYear"
                  value={formData.currentYear}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Year</option>
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
              </label>


              <label className="apply-field">
                <span>
                  CGPA <b>*</b>
                </span>
                <input
                  type="number"
                  name="cgpa"
                  value={formData.cgpa}
                  onChange={handleChange}
                  min="0"
                  max="10"
                  step="0.01"
                  placeholder="Enter your CGPA"
                  required
                />
              </label>

            </div>
          </section>

          {/* Section 3 */}
          <section className="apply-form-section">
            <div className="apply-section-heading">
              <div className="apply-section-number">03</div>

              <div>
                <h2>Skills and Experience</h2>
                <p>
                  Share your skills and previous work.
                </p>
              </div>
            </div>

            <div className="apply-form-grid">

              <label className="apply-field">
                <span>
                  Technical Skills <b>*</b>
                </span>
                <textarea
                  name="skills"
                  value={formData.skills}
                  onChange={handleChange}
                  placeholder="Example: HTML, CSS, JavaScript, React"
                  required
                />
              </label>

              

              <label className="apply-field">
                <span>Projects</span>
                <textarea
                  name="projects"
                  value={formData.projects}
                  onChange={handleChange}
                  placeholder="Describe your projects"
                />
              </label>

              <label className="apply-field">
               
  Resume Link *
  <input
    type="url"
    name="resumeLink"
    value={formData.resumeLink}
    onChange={handleChange}
    placeholder="Paste your Google Drive resume link"
    required
  />
</label>

            </div>
          </section>

          {/* Section 4 */}
          <section className="apply-form-section">
            <div className="apply-section-heading">
              <div className="apply-section-number">04</div>

              <div>
                <h2>Application Details</h2>
                <p>
                  Tell us why you are interested in this opportunity.
                </p>
              </div>
            </div>

            <div className="apply-form-grid">

              <label className="apply-field">
                <span>
                  Why do you want to join this internship? <b>*</b>
                </span>
                <textarea
                  name="reason"
                  value={formData.reason}
                  onChange={handleChange}
                  placeholder="Explain your interest in this internship"
                  required
                />
              </label>

              <label className="apply-field">
                <span>
                  Availability <b>*</b>
                </span>
                <select
                  name="availability"
                  value={formData.availability}
                  onChange={handleChange}
                  required
                >
                  <option value="">Select Availability</option>
                  <option value="Immediately">Immediately</option>
                  <option value="Within 1 Week">Within 1 Week</option>
                  <option value="Within 2 Weeks">Within 2 Weeks</option>
                  <option value="Flexible">Flexible</option>
                </select>
              </label>

            </div>
          </section>

          {/* Footer */}
          {errorMessage && (
            <p className="apply-error-message">
              {errorMessage}
            </p>
          )}

          <div className="apply-form-footer">
            <p>
              Fields marked with <b>*</b> are required.
            </p>

            <div className="apply-form-actions">
              <button
                type="button"
                className="apply-cancel-button"
                onClick={() => navigate(-1)}
                disabled={submitting}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="apply-primary-button"
                disabled={submitting}
              >
                {submitting
                  ? "Submitting..."
                  : "Submit Application"}

                {!submitting && <span>→</span>}
              </button>
            </div>
          </div>

        </form>
      </section>
    </main>
  );
}

export default ApplyInternship;
