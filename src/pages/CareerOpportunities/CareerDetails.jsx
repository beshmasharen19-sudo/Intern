
import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { getCurrentUser } from "../../utils/internconnectStorage";
import { API_BASE_URL, apiFetch } from "../../utils/api";
import "./CareerDetails.css";

const API_URL = `${API_BASE_URL}/careers/opportunities`;

export default function CareerDetails() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [job, setJob] = useState(location.state?.job || null);
  const [loading, setLoading] = useState(!location.state?.job);
  const [error, setError] = useState("");

  useEffect(() => {
    if (job) return;

    async function loadJob() {
      try {
        const response = await apiFetch(API_URL);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load career details.");
        }

        const found = Array.isArray(data)
          ? data.find((item) => String(item.id) === String(id))
          : null;

        if (!found) {
          throw new Error("Career opportunity not found.");
        }

        setJob(found);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    loadJob();
  }, [id, job]);

  function apply() {
    const student = getCurrentUser();

    if (!student || student.role !== "student") {
      alert("Please log in as a student before applying.");
      navigate("/student-login");
      return;
    }

    navigate(`/career-application/${encodeURIComponent(job.id)}`, {
      state: { job },
    });
  }

  if (loading) {
    return <main className="career-details-page">Loading career details...</main>;
  }

  if (error || !job) {
    return (
      <main className="career-details-page">
        <div className="career-details-container">
          <h2>{error || "Career opportunity not found."}</h2>
          <button onClick={() => navigate("/career-opportunities")}>
            Back to Careers
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="career-details-page">
      <div className="career-details-container">

        <button
          className="career-back-btn"
          onClick={() => navigate("/career-opportunities")}
        >
          ← Back to Careers
        </button>

        <section className="career-details-hero">
          <span className="career-details-label">CAREER OPPORTUNITY</span>
          <p className="career-details-company">{job.company}</p>
          <h1>{job.title}</h1>

          <div className="career-details-meta">
            <span>{job.location}</span>
            <span>{job.workMode}</span>
            <span>{job.jobType}</span>
          </div>

          <button className="career-details-apply" onClick={apply}>
            Apply Now
          </button>
        </section>

        <section className="career-details-content">
          <div className="career-details-main">
            <article className="career-info-section">
              <h2>Job Description</h2>
              <p>{job.description || "No description provided."}</p>
            </article>

            {job.responsibilities && (
              <article className="career-info-section">
                <h2>Roles and Responsibilities</h2>

                {Array.isArray(job.responsibilities) ? (
                  <ul>
                    {job.responsibilities.map((item, index) => (
                      <li key={index}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p>{job.responsibilities}</p>
                )}
              </article>
            )}
          </div>

          <aside className="career-details-sidebar">
            <h2>Job Overview</h2>

            <div className="career-overview-item">
              <span>Company</span>
              <strong>{job.company || "Not specified"}</strong>
            </div>

            <div className="career-overview-item">
              <span>Location</span>
              <strong>{job.location || "Not specified"}</strong>
            </div>

            <div className="career-overview-item">
              <span>Work Mode</span>
              <strong>{job.workMode || "Not specified"}</strong>
            </div>

            <div className="career-overview-item">
              <span>Employment Type</span>
              <strong>{job.jobType || "Not specified"}</strong>
            </div>

            <div className="career-overview-item">
              <span>Salary</span>
              <strong>{job.salary || "Not specified"}</strong>
            </div>

            <button className="career-details-apply" onClick={apply}>
              Apply for this Position
            </button>
          </aside>
        </section>
      </div>
    </main>
  );
}
