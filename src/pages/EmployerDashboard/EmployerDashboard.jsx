import { useEffect, useState } from "react";
import { API_BASE_URL, apiJson } from "../../utils/api";
import "./EmployerDashboard.css";
const BASE = `${API_BASE_URL}/companies`;

export default function EmployerDashboard() {
  const [tab, setTab] = useState("Overview");
  const [stats, setStats] = useState(null);
  const [internships, setInternships] = useState([]);
  const [applications, setApplications] = useState([]);
  const [selectedApplication, setSelectedApplication] = useState(null);
  const [profile, setProfile] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [emailApplication, setEmailApplication] = useState(null);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [emailError, setEmailError] = useState("");
  const [emailSending, setEmailSending] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const [statsData, internshipsData, applicationsData, profileData] = await Promise.all([
        apiJson(`${BASE}/dashboard`),
        apiJson(`${BASE}/internships`),
        apiJson(`${BASE}/applications`),
        apiJson(`${BASE}/me`),
      ]);
      setStats(statsData);
      setInternships(Array.isArray(internshipsData) ? internshipsData : []);
      setApplications(Array.isArray(applicationsData) ? applicationsData : []);
      setProfile(profileData);
    } catch (error) {
      console.error("Company dashboard loading error:", error);
      setMessage(error.message || "Unable to load company dashboard.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function postInternship(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = {
      title: form.get("title"),
      category: form.get("category"),
      description: form.get("description"),
      requiredSkills: form.get("requiredSkills"),
      responsibilities: form.get("responsibilities"),
      requirements: form.get("requirements"),
      paid: form.get("paid") === "paid",
      stipendAmount: form.get("stipendAmount"),
      duration: form.get("duration"),
      location: form.get("location"),
      workMode: form.get("workMode"),
      vacancies: form.get("vacancies"),
      applicationDeadline: form.get("applicationDeadline"),
      eligibilityCriteria: form.get("eligibilityCriteria"),
    };
    try {
      await apiJson(`${BASE}/internships`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setMessage("Internship submitted for administrator approval.");
      event.target.reset();
      load();
    } catch (error) {
      setMessage(error.message || "Unable to submit internship.");
    }
  }

  async function updateStatus(applicationId, status) {
    try {
      const result = await apiJson(`${BASE}/applications/${encodeURIComponent(applicationId)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (result.emailNotification && !result.emailNotification.sent) {
        setMessage(result.emailNotification.message);
      } else if (result.emailNotification && !result.emailNotification.alreadySent) {
        setMessage(`Application ${status.toLowerCase()} and applicant email sent.`);
      } else {
        setMessage("Application status updated.");
      }
      load();
    } catch (error) {
      setMessage(error.message || "Unable to update application.");
    }
  }

  function openEmailComposer(application) {
    setEmailApplication(application);
    setEmailSubject(
      `Application update: ${application.internshipTitle || "your application"}`
    );
    setEmailMessage("");
    setEmailError("");
  }

  function closeEmailComposer() {
    if (emailSending) return;
    setEmailApplication(null);
    setEmailError("");
  }

  async function sendEmail(event) {
    event.preventDefault();
    if (!emailApplication || emailSending) return;

    setEmailSending(true);
    setEmailError("");
    try {
      const result = await apiJson(
        `${BASE}/applications/${encodeURIComponent(
          emailApplication.id || emailApplication._id
        )}/email`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            subject: emailSubject,
            message: emailMessage,
          }),
        }
      );
      setMessage(result.message || "Email sent successfully.");
      setEmailApplication(null);
    } catch (error) {
      setEmailError(error.message || "Unable to send email to applicant.");
    } finally {
      setEmailSending(false);
    }
  }

  async function closeInternship(id) {
    try {
      await apiJson(`${BASE}/internships/${encodeURIComponent(id)}/close`, { method: "PATCH" });
      setMessage("Internship closed.");
      load();
    } catch (error) {
      setMessage(error.message || "Unable to close internship.");
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const data = await apiJson(`${BASE}/me`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      setMessage("Company profile updated.");
      setProfile(data);
    } catch (error) {
      setMessage(error.message || "Unable to save profile.");
    }
  }

 
  return (
    <main className="company-dashboard">
      <aside className="company-sidebar">
        <div className="company-sidebar-brand">
          <img
            src="/images/interconnect-logo-trimmed.png"
            alt="InternConnect"
          />
        </div>

        <p className="company-sidebar-label">COMPANY WORKSPACE</p>

        <nav className="company-sidebar-nav" aria-label="Company dashboard">
          {[
            { name: "Overview", icon: "⌂", value: "Overview" },
            { name: "My Internships", icon: "▤", value: "Manage Internships" },
            { name: "Post Internship", icon: "+", value: "Post Internship" },
            { name: "Applications", icon: "♙", value: "Applications" },
            { name: "Company Profile", icon: "◎", value: "Profile" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              className={`company-sidebar-link ${
                tab === item.value ? "active" : ""
              }`}
              onClick={() => {
                setTab(item.value);
                setMessage("");
              }}
              aria-current={tab === item.value ? "page" : undefined}
            >
              <span className="company-sidebar-icon">{item.icon}</span>
              <span>{item.name}</span>
            </button>
          ))}
        </nav>
         <button
  type="button"
  className="company-back-website"
  onClick={() => window.location.href = "/"}
>
  <span>←</span>
  Back to Website
</button>
        <div className="company-sidebar-bottom">
          <div className="company-sidebar-user">
            <div className="company-user-avatar">
              {(profile?.name || "C").charAt(0).toUpperCase()}
            </div>
            <div>
              <strong>{profile?.name || "Company"}</strong>
              <span>Company Account</span>
            </div>
          </div>
        </div>
      </aside>

      <section className="company-dashboard-main">
        <header className="company-dashboard-header">
          <div>
            <p className="page-eyebrow">COMPANY WORKSPACE</p>
            <h1>
              {tab === "Overview"
                ? "Dashboard Overview"
                : tab === "Manage Internships"
                  ? "My Internships"
                  : tab === "Post Internship"
                    ? "Post an Internship"
                    : tab === "Applications"
                      ? "Applications"
                      : "Company Profile"}
            </h1>
            <p className="company-dashboard-subtitle">
              {tab === "Overview"
                ? "Monitor your internship opportunities and hiring activity."
                : tab === "Manage Internships"
                  ? "View and manage your submitted internship opportunities."
                  : tab === "Post Internship"
                    ? "Share a new internship opportunity with students."
                    : tab === "Applications"
                      ? "Review applicants and manage their application status."
                      : "Manage your company information."}
            </p>
          </div>
        </header>

        {message && (
          <p className="demo-notice" role="status">
            {message}
          </p>
        )}

        {loading && <p>Loading company data...</p>}

        {!loading && tab === "Overview" && stats && (
          <>
            <div className="company-stats-grid">
              <article className="company-stat-card">
                <span>Total internships</span>
                <strong>{stats.totalInternships}</strong>
              </article>
              <article className="company-stat-card">
                <span>Pending approvals</span>
                <strong>{stats.pendingInternships}</strong>
              </article>
              <article className="company-stat-card">
                <span>Approved internships</span>
                <strong>{stats.approvedInternships}</strong>
              </article>
              <article className="company-stat-card">
                <span>Rejected internships</span>
                <strong>{stats.rejectedInternships}</strong>
              </article>
              <article className="company-stat-card">
                <span>Closed internships</span>
                <strong>{stats.closedInternships}</strong>
              </article>
              <article className="company-stat-card">
                <span>Total applications</span>
                <strong>{stats.totalApplications}</strong>
              </article>
              <article className="company-stat-card">
                <span>Selected candidates</span>
                <strong>{stats.selectedCandidates}</strong>
              </article>
            </div>

            <section className="company-dashboard-panel">
              <div className="company-panel-heading">
                <h2>Recent internships</h2>
                <button
                  className="company-text-button"
                  type="button"
                  onClick={() => setTab("Manage Internships")}
                >
                  View all
                </button>
              </div>

              {internships.length ? (
                internships.slice(0, 5).map((item) => (
                  <article className="company-dashboard-row" key={item.id}>
                    <div>
                      <strong>{item.title}</strong>
                      <span>
                        {item.location} · {item.workMode}
                      </span>
                    </div>
                    <span className="company-status">
                      {item.approvalStatus
                        ? item.approvalStatus.charAt(0).toUpperCase() +
                          item.approvalStatus.slice(1)
                        : "Pending"}
                    </span>
                  </article>
                ))
              ) : (
                <p>No internships submitted yet.</p>
              )}
            </section>
          </>
        )}

        {!loading && tab === "Post Internship" && (
          <section className="company-dashboard-panel">
            <h2>Internship details</h2>
            <form className="page-form" onSubmit={postInternship}>
              <label>Internship title<input name="title" required /></label>
              <label>Category<input name="category" required /></label>
              <label>Description<textarea name="description" required /></label>
              <label>Required skills<input name="requiredSkills" placeholder="Comma-separated" /></label>
              <label>Responsibilities<textarea name="responsibilities" /></label>
              <label>Requirements<textarea name="requirements" /></label>
              <label>Payment
                <select name="paid">
                  <option value="paid">Paid</option>
                  <option value="unpaid">Unpaid</option>
                </select>
              </label>
              <label>Stipend amount<input name="stipendAmount" /></label>
              <label>Duration<input name="duration" /></label>
              <label>Location<input name="location" required /></label>
              <label>Work mode
                <select name="workMode">
                  <option>Remote</option>
                  <option>Hybrid</option>
                  <option>On-site</option>
                </select>
              </label>
              <label>Vacancies<input name="vacancies" type="number" min="1" defaultValue="1" /></label>
              <label>Application deadline<input name="applicationDeadline" type="date" /></label>
              <label>Eligibility criteria<textarea name="eligibilityCriteria" /></label>
              <button className="page-button page-button-primary" type="submit">
                Submit for Approval
              </button>
            </form>
          </section>
        )}

        {!loading && tab === "Manage Internships" && (
          <section className="company-dashboard-panel">
            <h2>My internship opportunities</h2>
            <div className="dashboard-list">
              {internships.map((item) => (
                <article className="dashboard-row" key={item.id}>
                  <div className="dashboard-row-copy">
                    <strong>{item.title}</strong>
                    <span>
                      {item.approvalStatus
                        ? item.approvalStatus.charAt(0).toUpperCase() +
                          item.approvalStatus.slice(1)
                        : "Pending"}{" "}
                      · {item.location} · {item.workMode}
                    </span>
                    {item.approvalStatus === "rejected" &&
                      item.rejectionReason && (
                        <span>Rejection reason: {item.rejectionReason}</span>
                      )}
                  </div>
                  {item.approvalStatus === "approved" && (
                    <button
                      type="button"
                      className="page-button page-button-secondary"
                      onClick={() => closeInternship(item.id)}
                    >
                      Close
                    </button>
                  )}
                </article>
              ))}
              {!internships.length && <p>No internships submitted yet.</p>}
            </div>
          </section>
        )}

       {!loading && tab === "Applications" && (
  <section className="company-dashboard-panel">
    <h2>Received applications</h2>

    {/* Selected student details */}
    {selectedApplication && (
      <div className="applicant-details">
        <div className="applicant-details-header">
          <div>
            <h2>{selectedApplication.studentName}</h2>
            <p>{selectedApplication.internshipTitle}</p>
          </div>

          <div className="applicant-details-actions">
            {(selectedApplication.studentEmail || selectedApplication.contactEmail) && (
              <button
                type="button"
                className="page-button page-button-secondary"
                onClick={() => openEmailComposer(selectedApplication)}
              >
                Email Applicant
              </button>
            )}
            <button
              type="button"
              className="page-button page-button-secondary"
              onClick={() => setSelectedApplication(null)}
            >
              Close Details
            </button>
          </div>
        </div>

        <h3>Personal Information</h3>
        <div className="applicant-details-grid">
          <div>
            <strong>Email</strong>
            <p>{selectedApplication.studentEmail || selectedApplication.contactEmail || "Not provided"}</p>
          </div>
          <div>
            <strong>Phone</strong>
            <p>{selectedApplication.studentPhone || "Not provided"}</p>
          </div>
        </div>

        <h3>Education</h3>
        <div className="applicant-details-grid">
          <div>
            <strong>College</strong>
            <p>{selectedApplication.college || "Not provided"}</p>
          </div>
          <div>
            <strong>Degree</strong>
            <p>{selectedApplication.degree || "Not provided"}</p>
          </div>
          <div>
            <strong>Department</strong>
            <p>{selectedApplication.department || "Not provided"}</p>
          </div>
          <div>
            <strong>Current Year</strong>
            <p>{selectedApplication.currentYear || "Not provided"}</p>
          </div>
          <div>
            <strong>CGPA</strong>
            <p>{selectedApplication.cgpa || "Not provided"}</p>
          </div>
        </div>

        <h3>Skills and Projects</h3>
        <div className="applicant-details-grid">
          <div>
            <strong>Technical Skills</strong>
            <p>{selectedApplication.skills || "Not provided"}</p>
          </div>
          <div>
            <strong>Projects</strong>
            <p>{selectedApplication.projects || "Not provided"}</p>
          </div>
        </div>

        <h3>Application Information</h3>
        <div className="applicant-details-grid">
          <div>
            <strong>Reason for Applying</strong>
            <p>{selectedApplication.reason || "Not provided"}</p>
          </div>
          <div>
            <strong>Availability</strong>
            <p>{selectedApplication.availability || "Not provided"}</p>
          </div>
          <div>
            <strong>Application Status</strong>
            <p>{selectedApplication.status || "Pending"}</p>
          </div>
        </div>

        <div className="applicant-resume">
          <strong>Resume</strong>
          {selectedApplication.resumeLink ? (
            <a
              href={selectedApplication.resumeLink}
              target="_blank"
              rel="noopener noreferrer"
            >
              View Student Resume ↗
            </a>
          ) : (
            <p>No resume provided.</p>
          )}
        </div>
      </div>
    )}

    {/* Applicants list */}
    <div className="dashboard-list">
      
     {applications.map((item) => (
  <article className="dashboard-row applicant-card" key={item.id || item._id}>
    <div className="dashboard-row-copy applicant-info">
      <strong>{item.studentName}</strong>
      <span>
        {item.internshipTitle} · {item.status}
      </span>
      <small>
        {item.college} · {item.degree} · {item.department}
      </small>
    </div>

    <div className="applicant-actions">
      <button
        type="button"
        className="page-button page-button-secondary view-details-btn"
        onClick={() => setSelectedApplication(item)}
      >
        View Details
      </button>

      <select
        value={item.status}
        onChange={(event) =>
          updateStatus(item.id || item._id, event.target.value)
        }
      >
        {[
          "Pending",
          "Under Review",
          "Shortlisted",
          "Accepted",
          "Rejected",
        ].map((status) => (
          <option key={status} value={status}>
            {status}
          </option>
        ))}
      </select>
    </div>
  </article>
))}
       
    </div>
  </section>
)}

        {!loading && tab === "Profile" && profile && (
          <section className="company-dashboard-panel">
            <h2>Company information</h2>
            <form className="page-form" onSubmit={saveProfile}>
              <label>Company name<input name="name" defaultValue={profile.name} /></label>
              <label>Contact number<input name="contactNumber" defaultValue={profile.contactNumber} /></label>
              <label>Website<input name="website" defaultValue={profile.website} /></label>
              <label>Industry<input name="industry" defaultValue={profile.industry} /></label>
              <label>Address<input name="address" defaultValue={profile.address} /></label>
              <label>Contact person<input name="contactPersonName" defaultValue={profile.contactPersonName} /></label>
              <label>Description<textarea name="description" defaultValue={profile.description} /></label>
              <button className="page-button page-button-primary" type="submit">
                Save Profile
              </button>
            </form>
          </section>
        )}
      </section>
      {emailApplication && (
        <div className="applicant-email-backdrop">
          <section
            className="applicant-email-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="applicant-email-title"
          >
            <h2 id="applicant-email-title">Email Applicant</h2>
            <p className="applicant-email-recipient">
              <strong>{emailApplication.studentName}</strong>
              <span>
                {emailApplication.studentEmail || emailApplication.contactEmail}
              </span>
            </p>
            <form className="applicant-email-form" onSubmit={sendEmail}>
              <label>
                Subject
                <input
                  type="text"
                  value={emailSubject}
                  onChange={(event) => setEmailSubject(event.target.value)}
                  maxLength={200}
                  required
                />
              </label>
              <label>
                Message
                <textarea
                  value={emailMessage}
                  onChange={(event) => setEmailMessage(event.target.value)}
                  maxLength={10000}
                  rows={8}
                  required
                />
              </label>
              {emailError && (
                <p className="applicant-email-error" role="alert">
                  {emailError}
                </p>
              )}
              <div className="applicant-email-actions">
                <button
                  type="button"
                  className="page-button page-button-secondary"
                  onClick={closeEmailComposer}
                  disabled={emailSending}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="page-button page-button-primary"
                  disabled={emailSending}
                >
                  {emailSending ? "Sending..." : "Send Email"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </main>
  );
}
