
import { Link, useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { getCurrentUser } from "../../utils/internconnectStorage";
import { apiFetch } from "../../utils/api";

const APPLICATION_API_URL = "http://localhost:5000/api/applications";
const INTERNSHIP_API_URL = "http://localhost:5000/api/internships";

export default function InternshipDetails() {
  const { internshipId } = useParams();
  const navigate = useNavigate();

  const [internship, setInternship] = useState(null);
  const [internshipLoading, setInternshipLoading] = useState(true);
  const [internshipError, setInternshipError] = useState("");
  const [applications, setApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsError, setApplicationsError] = useState("");

  const currentUser = getCurrentUser();

  async function loadApplications(isActive = () => true) {
    if (!currentUser || currentUser.role !== "student") {
      if (isActive()) {
        setApplications([]);
        setApplicationsLoading(false);
      }
      return;
    }

    try {
      setApplicationsLoading(true);
      setApplicationsError("");

      const response = await apiFetch(APPLICATION_API_URL);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load applications."
        );
      }

      const allApplications = Array.isArray(data)
        ? data
        : data.applications || [];

      if (isActive()) setApplications(allApplications);
    } catch (error) {
      console.error("Application loading error:", error);
      if (isActive()) {
        setApplicationsError(
          "Unable to check your application status. Please check whether the backend is running."
        );
        setApplications([]);
      }
    } finally {
      if (isActive()) setApplicationsLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadInternship() {
      try {
        setInternshipLoading(true);
        setInternshipError("");
        const response = await apiFetch(
          `${INTERNSHIP_API_URL}/${encodeURIComponent(internshipId)}`
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load internship.");
        }

        if (active) setInternship(data);
      } catch (error) {
        console.error("Internship details loading error:", error);
        if (active) {
          setInternship(null);
          setInternshipError(
            error.message || "Unable to load internship details."
          );
        }
      } finally {
        if (active) setInternshipLoading(false);
      }
    }

    loadInternship();
    const handleApplicationsUpdate = () => loadApplications(() => active);
    loadApplications(() => active);

    window.addEventListener("internconnect-update", loadInternship);
    window.addEventListener(
      "internconnect-update",
      handleApplicationsUpdate
    );
    window.addEventListener("storage", loadInternship);
    window.addEventListener("storage", handleApplicationsUpdate);

    return () => {
      active = false;
      window.removeEventListener("internconnect-update", loadInternship);
      window.removeEventListener(
        "internconnect-update",
        handleApplicationsUpdate
      );
      window.removeEventListener("storage", loadInternship);
      window.removeEventListener("storage", handleApplicationsUpdate);
    };
  }, [internshipId]);

  const alreadyApplied = applications.some(
    (application) =>
      application.studentEmail?.toLowerCase() ===
        currentUser?.email?.toLowerCase() &&
      String(application.internshipId) === String(internship?.id)
  );

 function handleApplyClick() {
  if (alreadyApplied) return;

  const applicationPath = `/internships/${internship.id || internship._id}/apply`;

  if (!currentUser) {
    navigate("/student-login", {
      state: { from: applicationPath },
    });
    return;
  }

  navigate(applicationPath);
}

  if (internshipLoading) {
    return (
      <main className="app-page">
        <section className="page-container">
          <p>Loading internship details...</p>
        </section>
      </main>
    );
  }

  if (!internship) {
    return (
      <main className="app-page">
        <section className="page-container empty-state">
          <p className="page-eyebrow">
            {internshipError || "Internship not found"}
          </p>
          <h1>This internship listing is unavailable.</h1>

          <Link
            className="page-button page-button-primary"
            to="/internships"
          >
            Browse internships
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="app-page">
      <article className="page-container detail-layout">
        <div>
          <Link className="back-link" to="/internships">
            ← Back to internships
          </Link>

          <section className="detail-card">
            <div className="listing-card-heading">
              <span className="listing-company-mark" aria-hidden="true">
                {internship.initials ||
                  internship.company?.slice(0, 2).toUpperCase()}
              </span>

              <span className="listing-category">
                {internship.category}
              </span>
            </div>

            <p className="listing-company">{internship.company}</p>
            <h1>{internship.title}</h1>

            <div className="listing-tags">
              <span>{internship.location}</span>
              <span>{internship.mode}</span>
              <span>{internship.duration}</span>
            </div>

            <p className="detail-description">
              {internship.description}
            </p>

            <h2>What you’ll work on</h2>
            <p>
              Collaborate with a team, contribute to projects,
              and gain practical experience.
            </p>

            <h2>What helps you succeed</h2>

            <ul className="detail-list">
              {(internship.requirements || []).map((requirement) => (
                <li key={requirement}>{requirement}</li>
              ))}
            </ul>
          </section>
        </div>

        <aside className="detail-summary">
          <p className="page-eyebrow">InternConnect opportunity</p>
          <h2>Internship overview</h2>

          <dl>
            <div>
              <dt>Duration</dt>
              <dd>{internship.duration}</dd>
            </div>

            <div>
              <dt>Work mode</dt>
              <dd>{internship.mode}</dd>
            </div>

            <div>
              <dt>Location</dt>
              <dd>{internship.location}</dd>
            </div>

            <div>
              <dt>Stipend</dt>
              <dd>{internship.stipend}</dd>
            </div>
          </dl>

          {applicationsLoading ? (
            <p>Checking application status...</p>
          ) : applicationsError ? (
            <div>
              <p className="application-empty">{applicationsError}</p>
              <button
                className="page-button page-button-primary detail-apply"
                type="button"
                onClick={loadApplications}
              >
                Try Again
              </button>
            </div>
          ) : alreadyApplied ? (
            <p className="application-success">
              You have already applied for this internship.
            </p>
          ) : (
            <button
              className="page-button page-button-primary detail-apply"
              onClick={handleApplyClick}
              type="button"
            >
              Apply Now
            </button>
          )}

          <p className="demo-notice">
            Submit your application through InternConnect.
          </p>
        </aside>
      </article>
    </main>
  );
}
