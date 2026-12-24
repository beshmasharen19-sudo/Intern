
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { getCurrentUser } from "../../utils/internconnectStorage";
import { API_BASE_URL, apiFetch } from "../../utils/api";
import "./CareerOpportunities.css";
const API_URL = `${API_BASE_URL}/careers/opportunities`;

export default function CareerOpportunities() {
  const [jobs, setJobs] = useState([]);
  const [loadError, setLoadError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;

    async function load() {
      try {
        setLoadError("");
        const response = await apiFetch(API_URL);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load career opportunities."
          );
        }

        if (active) setJobs(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Career opportunities loading error:", error);
        if (active) {
          setLoadError(
            error.message || "Unable to load career opportunities."
          );
          setJobs([]);
        }
      }
    }

    load();
    window.addEventListener("internconnect-update", load);
    window.addEventListener("storage", load);

    return () => {
      active = false;
      window.removeEventListener("internconnect-update", load);
      window.removeEventListener("storage", load);
    };
  }, []);

  function apply(job) {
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

  return (
    <main className="app-page">
      <div className="page-container">
        <header className="page-heading">
          <p className="page-eyebrow">Build your future</p>
          <h1>Career Opportunities</h1>
          <p>
            Explore full-time and part-time job vacancies
            published on InternConnect.
          </p>
        </header>

        {loadError && (
          <p className="demo-notice" role="alert">
            {loadError}
          </p>
        )}

        {jobs.length ? (
          <div className="listing-grid">
            {jobs.map((job) => (
              <article className="detail-card" key={job.id}>
                <p className="listing-company">{job.company}</p>

                <h2>{job.title}</h2>

                <div className="listing-tags">
                  <span>{job.location}</span>
                  <span>{job.workMode}</span>
                  <span>{job.jobType}</span>
                </div>

                <p>{job.description}</p>

                <p>
                  <strong>Salary:</strong>{" "}
                  {job.salary || "Not specified"}
                </p>
                 
<div className="career-card-actions">
  <button
    className="career-view-btn"
    type="button"
    onClick={() =>
      navigate(
        `/career-opportunity/${encodeURIComponent(job.id)}`,
        { state: { job } }
      )
    }
  >
    View Details
  </button>

  <button
    className="page-button page-button-primary"
    type="button"
    onClick={() => apply(job)}
  >
    Apply Now
  </button>
</div>

              </article>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h2>No job vacancies published yet</h2>
            <p>
              New career opportunities added by the admin
              will appear here.
            </p>
            <Link to="/internships">Explore internships</Link>
          </div>
        )}
      </div>
    </main>
  );
}
