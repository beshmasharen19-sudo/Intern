
import "./StudentDashboard.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  getCurrentUser,
} from "../../utils/internconnectStorage";
import { apiFetch } from "../../utils/api";

const API_URL = "http://localhost:5000/api/applications";
const MESSAGE_API_URL = "http://localhost:5000/api/messages";
const CAREER_API_URL = "http://localhost:5000/api/careers";

export default function StudentDashboard() {
  const [currentStudent, setCurrentStudent] = useState(null);
  const [applications, setApplications] = useState([]);
  const [careerApplications, setCareerApplications] = useState([]);
  const [messageDrafts, setMessageDrafts] = useState({});
  const [messagesByApplication, setMessagesByApplication] = useState({});
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState("");
  const [sendingMessage, setSendingMessage] = useState({});
  const [expandedHistory, setExpandedHistory] = useState({});
  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsError, setApplicationsError] = useState("");
  const [careerApplicationsError, setCareerApplicationsError] = useState("");

  // LOAD DASHBOARD DATA
  async function loadDashboard(showLoading = false) {
    const student = getCurrentUser();

    setCurrentStudent(student);

    if (showLoading) {
      setApplicationsLoading(true);
    }

    if (!student) {
      setApplications([]);
      setCareerApplications([]);
      setCareerApplicationsError("");
      setApplicationsLoading(false);
      return;
    }

    if (student.role === "student") {
      try {
        setCareerApplicationsError("");
        const response = await apiFetch(
          `${CAREER_API_URL}/applications/mine`
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load your career applications."
          );
        }
        setCareerApplications(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Career applications loading error:", error);
        setCareerApplicationsError(
          error.message || "Unable to load your career applications."
        );
        setCareerApplications([]);
      }
    } else {
      setCareerApplications([]);
    }

    // Load internship applications from MongoDB
    try {
      setApplicationsError("");

      const response = await apiFetch(API_URL);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load applications.");
      }

      const allApplications = Array.isArray(data)
        ? data
        : Array.isArray(data.applications)
          ? data.applications
          : [];

      const studentApplications = allApplications.filter(
        (application) =>
          application.studentEmail?.toLowerCase() ===
          student.email?.toLowerCase()
      );

      setApplications(studentApplications);
    } catch (error) {
      console.error("Dashboard loading error:", error);

      setApplicationsError(
        "Unable to load your applications. Please check whether the backend is running."
      );

      setApplications([]);
    } finally {
      setApplicationsLoading(false);
    }
  }

  // INITIAL LOAD AND AUTOMATIC REFRESH
  useEffect(() => {
    loadDashboard(true);

    const handleUpdate = () => {
      loadDashboard();
    };

    window.addEventListener("internconnect-update", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener("internconnect-update", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  // LOAD MESSAGES FROM MONGODB
  useEffect(() => {
    if (!currentStudent || applications.length === 0) {
      setMessagesByApplication({});
      return;
    }

    let cancelled = false;

    async function loadMessages() {
      try {
        setMessagesLoading(true);
        setMessagesError("");

        const results = await Promise.all(
          applications.map(async (application) => {
            const response = await apiFetch(
              `${MESSAGE_API_URL}/application/${encodeURIComponent(application.id)}`
            );

            const data = await response.json();

            if (!response.ok) {
              throw new Error(
                data.message || "Unable to load messages."
              );
            }

            const conversation = Array.isArray(data)
              ? data
              : Array.isArray(data.messages)
                ? data.messages
                : [];

            // Mark unread coordinator messages as read
            const unreadAdminMessages = conversation.filter(
              (message) =>
                message.senderRole === "admin" &&
                message.read === false
            );

            await Promise.all(
              unreadAdminMessages.map(async (message) => {
                const readResponse = await apiFetch(
                  `${MESSAGE_API_URL}/${encodeURIComponent(message.id)}/read`,
                  {
                    method: "PATCH",
                  }
                );

                if (!readResponse.ok) {
                  throw new Error("Unable to update message read status.");
                }
              })
            );

            const updatedConversation = conversation.map((message) => {
              if (
                message.senderRole === "admin" &&
                message.read === false
              ) {
                return {
                  ...message,
                  read: true,
                };
              }

              return message;
            });

            return [application.id, updatedConversation];
          })
        );

        if (!cancelled) {
          setMessagesByApplication(
            Object.fromEntries(results)
          );
        }
      } catch (error) {
        console.error("Message loading error:", error);

        if (!cancelled) {
          setMessagesError(
            "Unable to load messages. Please refresh the dashboard."
          );
        }
      } finally {
        if (!cancelled) {
          setMessagesLoading(false);
        }
      }
    }

    loadMessages();

    return () => {
      cancelled = true;
    };
  }, [applications, currentStudent]);

  // LOADING SCREEN
  if (applicationsLoading) {
    return (
      <main className="app-page">
        <div className="page-container">
          <section className="admin-content-card">
            <h2>Loading your dashboard...</h2>
            <p>
              Please wait while we retrieve your applications.
            </p>
          </section>
        </div>
      </main>
    );
  }

  // LOGIN CHECK
  if (!currentStudent) {
    return (
      <main className="app-page">
        <div className="page-container">
          <section className="admin-content-card">
            <h2>Please log in</h2>

            <p>
              Log in to view your student dashboard and applications.
            </p>

            <Link
              to="/student-login"
              className="page-button page-button-primary"
            >
              Student Login
            </Link>
          </section>
        </div>
      </main>
    );
  }

  // APPLICATION STATISTICS
  const pendingCount = applications.filter((application) => {
    const status = application.status || "Pending";

    return ![
      "Accepted",
      "Rejected",
      "Selected",
      "Not Selected",
    ].includes(status);
  }).length;

  const acceptedCount = applications.filter((application) =>
    ["Accepted", "Selected"].includes(application.status)
  ).length;

  // APPLICATION PROGRESS
  function getApplicationProgress(status) {
    const normalizedStatus = (status || "Pending").toLowerCase();

    if (["rejected", "not selected"].includes(normalizedStatus)) {
      return {
        step: 3,
        percentage: 100,
        label: "Application Rejected",
        rejected: true,
      };
    }

    if (["accepted", "selected"].includes(normalizedStatus)) {
      return {
        step: 3,
        percentage: 100,
        label: "Application Accepted",
        rejected: false,
      };
    }

    if (
      [
        "under review",
        "reviewing",
        "shortlisted",
        "interview scheduled",
      ].includes(normalizedStatus)
    ) {
      return {
        step: 2,
        percentage: 66,
        label: "Under Review",
        rejected: false,
      };
    }

    return {
      step: 1,
      percentage: 33,
      label: "Application Submitted",
      rejected: false,
    };
  }

  // SEND MESSAGE TO COORDINATOR
  async function sendReply(application) {
    const message = messageDrafts[application.id] || "";

    if (!message.trim()) return;

    try {
      setSendingMessage((previous) => ({
        ...previous,
        [application.id]: true,
      }));

      const response = await apiFetch(MESSAGE_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          applicationId: application.id,
          message: message.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to send your message."
        );
      }

      if (!data.message) {
        throw new Error("The server did not return the saved message.");
      }

      setMessagesByApplication((previous) => ({
        ...previous,
        [application.id]: [
          ...(previous[application.id] || []),
          data.message,
        ],
      }));

      setMessageDrafts((previous) => ({
        ...previous,
        [application.id]: "",
      }));

      setMessagesError("");

      window.dispatchEvent(new Event("internconnect-update"));
    } catch (error) {
      console.error("Message sending error:", error);
      alert(error.message || "Unable to send your message.");
    } finally {
      setSendingMessage((previous) => ({
        ...previous,
        [application.id]: false,
      }));
    }
  }

  // DATE FORMAT
  function formatDate(value) {
    if (!value) return "Date unavailable";

    return new Date(value).toLocaleString();
  }

  // STATUS HISTORY
  function getStatusHistory(application) {
    if (application.statusHistory?.length) {
      return application.statusHistory;
    }

    return [
      {
        status: application.status || "Pending",
        changedAt:
          application.appliedAt ||
          application.createdAt ||
          null,
        changedBy: "System",
      },
    ];
  }

  return (
    <main className="app-page">
      <div className="page-container">

        {/* APPLICATION LOADING ERROR */}
        {applicationsError && (
          <div className="admin-empty-state">
            <h3>Unable to load applications</h3>

            <p>{applicationsError}</p>

            <button
              type="button"
              className="page-button page-button-primary"
              onClick={() => loadDashboard(true)}
            >
              Try Again
            </button>
          </div>
        )}

        {/* WELCOME SECTION */}
        <header className="dashboard-welcome">
          <div>
            <p className="page-eyebrow">STUDENT WORKSPACE</p>

            <h1>
              Welcome back, {currentStudent.name}!
            </h1>

            <p>
              Track your applications and stay connected
              with your InternConnect coordinator.
            </p>
          </div>

          <Link
            to="/profile"
            className="page-button page-button-primary"
          >
            View Profile
          </Link>
        </header>

        {/* APPLICATION STATISTICS */}
        <section className="dashboard-stats">

          <article className="dashboard-stat-card">
            <span>Total Applications</span>
            <h2>{applications.length}</h2>
          </article>

          <article className="dashboard-stat-card">
            <span>In Progress</span>
            <h2>{pendingCount}</h2>
          </article>

          <article className="dashboard-stat-card">
            <span>Selected</span>
            <h2>{acceptedCount}</h2>
          </article>

        </section>

        {/* APPLICATIONS */}
        <section className="student-applications-section">

          <div className="admin-section-heading">
            <div>
              <p className="page-eyebrow">YOUR ACTIVITY</p>

              <h2>My Applications</h2>

              <p>
                View your application progress and coordinator updates.
              </p>
            </div>

            {careerApplicationsError && (
              <p className="demo-notice" role="alert">
                {careerApplicationsError}
              </p>
            )}

            <Link
              to="/internships"
              className="page-button page-button-primary"
            >
              Explore Internships
            </Link>
          </div>

          {applicationsError ? null : applications.length === 0 ? (
            <div className="admin-empty-state">

              <h3>No applications yet</h3>

              <p>
                You haven't applied for any internships yet.
                Explore available opportunities to get started.
              </p>

              <Link
                to="/internships"
                className="page-button page-button-primary"
              >
                Browse Internships
              </Link>

            </div>
          ) : (
            <div className="student-application-list">

              {applications.map((application) => {
                const messages =
                  messagesByApplication[application.id] || [];

                const history = getStatusHistory(application);

                const progress = getApplicationProgress(
                  application.status
                );

                return (
                  <article
                    className="student-application-card"
                    key={application.id}
                  >

                    {/* APPLICATION HEADER */}
                    <div className="student-application-header">

                      <div>
                        <p className="page-eyebrow">
                          {application.applicationType || "INTERNSHIP"}
                        </p>

                        <h3>
                          {application.internshipTitle ||
                            application.title ||
                            "Application"}
                        </h3>

                        <p>
                          {application.company || "Company not specified"}
                        </p>
                      </div>

                      <span className="application-status">
                        {application.status || "Pending"}
                      </span>

                    </div>

                    {/* APPLICATION PROGRESS */}
                    <div className="student-application-progress">

                      <div className="application-progress-heading">
                        <strong>Application Progress</strong>

                        <span>{progress.label}</span>
                      </div>

                      <div className="application-progress-track">
                        <div
                          className={`application-progress-fill ${
                            progress.rejected ? "rejected" : ""
                          }`}
                          style={{
                            width: `${progress.percentage}%`,
                          }}
                        />
                      </div>

                      <div className="application-progress-steps">

                        <span className="active">
                          Submitted
                        </span>

                        <span
                          className={
                            progress.step >= 2 ? "active" : ""
                          }
                        >
                          Under Review
                        </span>

                        <span
                          className={
                            progress.step >= 3 ? "active" : ""
                          }
                        >
                          {progress.rejected ? "Rejected" : "Decision"}
                        </span>

                      </div>

                    </div>

                    {/* APPLICATION META */}
                    <div className="student-application-meta">

                      <span>
                        Applied:{" "}
                        {application.appliedAt
                          ? new Date(
                              application.appliedAt
                            ).toLocaleDateString()
                          : "Date unavailable"}
                      </span>

                      {application.location && (
                        <span>
                          Location: {application.location}
                        </span>
                      )}

                    </div>

                    {/* APPLICATION DETAILS LINK */}
                    {application.internshipId && (
                      <Link
                        to={`/internships/${application.internshipId}`}
                        className="admin-edit-button"
                      >
                        View opportunity
                      </Link>
                    )}

                    {/* STATUS HISTORY */}
                    <div className="student-application-history">

                      <button
                        type="button"
                        className="history-toggle-button"
                        onClick={() =>
                          setExpandedHistory((previous) => ({
                            ...previous,
                            [application.id]: !previous[application.id],
                          }))
                        }
                      >
                        {expandedHistory[application.id]
                          ? "Hide application progress"
                          : "View application progress"}
                      </button>

                      {expandedHistory[application.id] && (
                        <div className="application-history-list">

                          {history.map((item, index) => (
                            <div
                              className="application-history-item"
                              key={`${item.changedAt}-${index}`}
                            >

                              <strong>{item.status}</strong>

                              <span>
                                Updated by: {item.changedBy || "Coordinator"}
                              </span>

                              <small>
                                {formatDate(item.changedAt)}
                              </small>

                            </div>
                          ))}

                        </div>
                      )}

                    </div>

                    {/* MESSAGES */}
                    <div className="student-application-messages">

                      <h3>Messages with coordinator</h3>

                      <div className="application-chat">

                        {messagesLoading && messages.length === 0 ? (
                          <p>Loading messages...</p>
                        ) : messages.length > 0 ? (
                          messages.map((item) => (
                            <div
                              key={item.id}
                              className={`application-chat-message ${
                                item.senderRole === "student"
                                  ? "admin-message"
                                  : "student-message"
                              }`}
                            >

                              <strong>
                                {item.senderName ||
                                  (item.senderRole === "admin"
                                    ? "InternConnect Coordinator"
                                    : "You")}
                              </strong>

                              <p>{item.message}</p>

                              <small>
                                {formatDate(item.sentAt)}
                              </small>

                            </div>
                          ))
                        ) : (
                          <p>
                            No messages yet. Your coordinator can contact
                            you here about this application.
                          </p>
                        )}

                      </div>

                      {messagesError && (
                        <p className="admin-error-message">
                          {messagesError}
                        </p>
                      )}

                      {/* STUDENT REPLY FORM */}
                      <form
                        className="application-message-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          sendReply(application);
                        }}
                      >

                        <textarea
                          value={messageDrafts[application.id] || ""}
                          onChange={(event) =>
                            setMessageDrafts((previous) => ({
                              ...previous,
                              [application.id]: event.target.value,
                            }))
                          }
                          placeholder="Write a message to your coordinator..."
                          required
                        />

                        <button
                          type="submit"
                          className="page-button page-button-primary"
                          disabled={!!sendingMessage[application.id]}
                        >
                          {sendingMessage[application.id]
                            ? "Sending..."
                            : "Send reply"}
                        </button>

                      </form>

                    </div>

                  </article>
                );
              })}

            </div>
          )}

        </section>

        {/* MY CAREER APPLICATIONS */}
        <section className="student-applications-section">

          <div className="admin-section-heading">
            <div>
              <p className="page-eyebrow">CAREER UPDATES</p>

              <h2>My Career Applications</h2>

              <p>
                Track your job applications and read responses from the admin.
              </p>
            </div>

            <Link
              to="/career-opportunities"
              className="page-button page-button-primary"
            >
              Explore Careers
            </Link>
          </div>

          {careerApplications.length === 0 ? (
            <div className="admin-empty-state">
              <h3>No career applications yet</h3>

              <p>
                Apply for a career opportunity to see your application updates here.
              </p>

              <Link
                to="/career-opportunities"
                className="page-button page-button-primary"
              >
                Browse Careers
              </Link>
            </div>
          ) : (
            <div className="student-application-list">

              {careerApplications.map((application) => (
                <article
                  className="student-application-card"
                  key={application.id}
                >

                  <div className="student-application-header">
                    <div>
                      <p className="page-eyebrow">JOB APPLICATION</p>
                      <h3>{application.jobTitle}</h3>
                      <p>{application.company}</p>
                    </div>

                    <span className="application-status">
                      {application.status || "New"}
                    </span>
                  </div>

                  <div className="student-application-meta">
                    <span>
                      Applied:{" "}
                      {application.createdAt
                        ? new Date(application.createdAt).toLocaleDateString()
                        : "Date unavailable"}
                    </span>
                  </div>

                  <div className="application-admin-section">
                    <h3>Application Status</h3>
                    <p>
                      {application.status || "New"}
                    </p>
                  </div>

                  <div className="application-admin-section">
                    <h3>Admin Response</h3>

                    {application.response ? (
                      <div className="application-history-item">
                        <strong>Message from InternConnect Admin</strong>
                        <p>{application.response}</p>
                        <small>
                          {application.respondedAt
                            ? new Date(application.respondedAt).toLocaleString()
                            : ""}
                        </small>
                      </div>
                    ) : (
                      <p>
                        Your application has been received. No response has been
                        added yet.
                      </p>
                    )}
                  </div>

                </article>
              ))}

            </div>
          )}

        </section>

      </div>
    </main>
  );
}
