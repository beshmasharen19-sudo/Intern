
import { useEffect, useState, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { apiFetch } from "../../utils/api";
import "./ApplicationDetails.css";

const API_URL = "http://localhost:5000/api/applications";
const MESSAGE_API_URL = "http://localhost:5000/api/messages";
const COORDINATOR_API_URL = "http://localhost:5000/api/coordinator";

const statusOptions = [
  "Pending",
  "Under Review",
  "Details Required",
  "Contacting Student",
  "Verification in Progress",
  "Forwarded to Company",
  "Interview Scheduled",
  "Selected",
  "Not Selected",
  "Accepted",
  "Rejected",
];

function formatDate(value) {
  if (!value) return "Not provided";
  return new Date(value).toLocaleString();
}

export default function ApplicationDetails() {
  const { applicationId } = useParams();

  const [application, setApplication] = useState(null);
  const [messages, setMessages] = useState([]);
  const [notes, setNotes] = useState([]);
  const [contacts, setContacts] = useState([]);

  const [messageText, setMessageText] = useState("");
  const [noteText, setNoteText] = useState("");
  const [contactType, setContactType] = useState("Phone call");
  const [contactOutcome, setContactOutcome] = useState("Call completed");
  const [contactNotes, setContactNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [coordinatorError, setCoordinatorError] = useState("");
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState("");
  const [sendingMessage, setSendingMessage] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [savingContact, setSavingContact] = useState(false);

  // LOAD APPLICATION AND COORDINATOR DATA FROM MONGODB
  const loadDetails = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      setCoordinatorError("");

      const response = await apiFetch(API_URL);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to retrieve applications."
        );
      }

      const allApplications = Array.isArray(data)
        ? data
        : data.applications || [];

      const found = allApplications.find(
        (item) => String(item.id) === String(applicationId)
      );

      setApplication(found || null);

      if (!found) {
        setNotes([]);
        setContacts([]);
        return;
      }

      // Load coordinator notes and contact history from MongoDB.
      try {
        const [notesResponse, contactsResponse] = await Promise.all([
          apiFetch(
            `${COORDINATOR_API_URL}/notes/${encodeURIComponent(found.id)}`
          ),
          apiFetch(
            `${COORDINATOR_API_URL}/contacts/${encodeURIComponent(found.id)}`
          ),
        ]);

        const notesData = await notesResponse.json();
        const contactsData = await contactsResponse.json();

        if (!notesResponse.ok) {
          throw new Error(
            notesData.message || "Unable to load coordinator notes."
          );
        }

        if (!contactsResponse.ok) {
          throw new Error(
            contactsData.message || "Unable to load contact history."
          );
        }

        setNotes(Array.isArray(notesData) ? notesData : []);
        setContacts(Array.isArray(contactsData) ? contactsData : []);
      } catch (coordinatorErr) {
        console.error("Coordinator data loading error:", coordinatorErr);
        setCoordinatorError(
          coordinatorErr.message || "Unable to load coordinator data."
        );
        setNotes([]);
        setContacts([]);
      }
    } catch (err) {
      console.error("Application details loading error:", err);
      setError(
        "Unable to load application details. Please check whether the backend is running."
      );
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  // LOAD MESSAGES FROM MONGODB
  const loadMessages = useCallback(async () => {
    if (!applicationId) return;

    try {
      setMessagesLoading(true);
      setMessagesError("");

      const response = await apiFetch(
        `${MESSAGE_API_URL}/application/${encodeURIComponent(
          applicationId
        )}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load messages."
        );
      }

      const loadedMessages = Array.isArray(data) ? data : [];

      // Mark unread student messages as read.
      const unreadMessages = loadedMessages.filter(
        (item) => item.senderRole === "student" && !item.read
      );

      const readResults = await Promise.all(
        unreadMessages.map((item) =>
          apiFetch(
            `${MESSAGE_API_URL}/${encodeURIComponent(item.id)}/read`,
            { method: "PATCH" }
          )
        )
      );

      if (readResults.some((result) => !result.ok)) {
        throw new Error("Unable to update message read status.");
      }

      setMessages(
        loadedMessages.map((item) =>
          item.senderRole === "student"
            ? { ...item, read: true }
            : item
        )
      );
    } catch (err) {
      console.error("Message loading error:", err);
      setMessagesError(
        err.message || "Unable to load messages."
      );
      setMessages([]);
    } finally {
      setMessagesLoading(false);
    }
  }, [applicationId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  useEffect(() => {
    const handleUpdate = () => {
      loadDetails();
      loadMessages();
    };

    window.addEventListener("internconnect-update", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener("internconnect-update", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, [loadDetails, loadMessages]);

  // UPDATE APPLICATION STATUS
  async function handleStatusChange(event) {
    const newStatus = event.target.value;

    if (!application || statusUpdating) return;

    try {
      setStatusUpdating(true);
      setError("");

      const response = await apiFetch(
        `${API_URL}/${encodeURIComponent(application.id)}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            status: newStatus,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update application status."
        );
      }

      await loadDetails();

      window.dispatchEvent(new Event("internconnect-update"));
    } catch (err) {
      console.error("Status update error:", err);
      setError(err.message || "Unable to update application status.");
    } finally {
      setStatusUpdating(false);
    }
  }

  // SEND MESSAGE TO MONGODB
  async function handleSendMessage(event) {
    event.preventDefault();

    if (!messageText.trim() || sendingMessage || !application) {
      return;
    }

    try {
      setSendingMessage(true);
      setMessagesError("");

      const response = await apiFetch(MESSAGE_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          applicationId: application.id,
          message: messageText.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to send message."
        );
      }

      setMessages((previous) => [
        ...previous,
        data.message,
      ]);

      setMessageText("");
    } catch (err) {
      console.error("Send message error:", err);
      setMessagesError(
        err.message || "Unable to send message."
      );
    } finally {
      setSendingMessage(false);
    }
  }

  // SAVE PRIVATE COORDINATOR NOTE TO MONGODB
  async function handleAddNote(event) {
    event.preventDefault();

    if (!noteText.trim() || savingNote || !application) return;

    try {
      setSavingNote(true);
      setCoordinatorError("");

      const response = await apiFetch(
        `${COORDINATOR_API_URL}/notes`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            applicationId: application.id,
            note: noteText.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to save coordinator note."
        );
      }

      setNotes((previous) => [
        ...previous,
        data.note,
      ]);

      setNoteText("");
    } catch (err) {
      console.error("Save coordinator note error:", err);
      setCoordinatorError(
        err.message || "Unable to save coordinator note."
      );
    } finally {
      setSavingNote(false);
    }
  }

  // SAVE CONTACT HISTORY TO MONGODB
  async function handleAddContact(event) {
    event.preventDefault();

    if (!application || savingContact) return;

    try {
      setSavingContact(true);
      setCoordinatorError("");

      const response = await apiFetch(
        `${COORDINATOR_API_URL}/contacts`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            applicationId: application.id,
            contactType,
            outcome: contactOutcome,
            notes: contactNotes.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to save contact record."
        );
      }

      setContacts((previous) => [
        ...previous,
        data.record,
      ]);

      setContactNotes("");
    } catch (err) {
      console.error("Save contact history error:", err);
      setCoordinatorError(
        err.message || "Unable to save contact history."
      );
    } finally {
      setSavingContact(false);
    }
  }

  if (loading) {
    return (
      <main className="application-details-page">
        <div className="application-details-container">
          <h2>Loading application details...</h2>
          <p>Please wait while we retrieve the application.</p>
        </div>
      </main>
    );
  }

  if (error && !application) {
    return (
      <main className="application-details-page">
        <div className="application-details-container">
          <h2>Unable to load application</h2>
          <p>{error}</p>
          <button type="button" onClick={loadDetails}>
            Try Again
          </button>
          <br />
          <Link to="/admin">Back to Admin Dashboard</Link>
        </div>
      </main>
    );
  }

  if (!application) {
    return (
      <main className="application-details-page">
        <div className="application-details-container">
          <h2>Application not found</h2>
          <Link to="/admin">Back to Admin Dashboard</Link>
        </div>
      </main>
    );
  }

  const academicDetails = [
    ["College / University", application.college],
    ["Degree", application.degree],
    ["Department", application.department],
    ["Current Year", application.currentYear],
    ["Semester", application.semester],
    ["CGPA", application.cgpa],
  ];

  const additionalDetails = [
    ["Skills", application.skills],
    ["Previous Experience", application.experience],
    ["Projects", application.projects],
    ["Resume", application.resumeLink],
    ["Reason for Applying", application.reason],
    ["Availability", application.availability],
  ];

  return (
    <main className="application-details-page">
      <div className="application-details-container">
        <Link to="/admin" className="application-back-link">
          ← Back to Applications
        </Link>

        {error && (
          <p className="application-empty">{error}</p>
        )}

        {coordinatorError && (
          <p className="application-empty">{coordinatorError}</p>
        )}

        <header className="application-details-heading">
          <div>
            <p className="application-eyebrow">
              ADMINISTRATION / APPLICATIONS
            </p>
            <h1>Application Details</h1>
            <p>
              Review the student's information and manage communication.
            </p>
          </div>

          <div className="application-status-control">
            <label htmlFor="applicationStatus">
              Application Status
            </label>

            <select
              id="applicationStatus"
              value={application.status || "Pending"}
              onChange={handleStatusChange}
              disabled={statusUpdating}
            >
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>

            {statusUpdating && <small>Updating status...</small>}
          </div>
        </header>

        <section className="application-detail-card">
          <h2>Student Information</h2>

          <div className="application-detail-grid">
            <div>
              <span>Full Name</span>
              <strong>{application.studentName || "Not provided"}</strong>
            </div>

            <div>
              <span>Contact Email</span>
              <strong>
                {application.contactEmail || application.studentEmail ? (
                  <a
                    href={`mailto:${
                      application.contactEmail || application.studentEmail
                    }`}
                  >
                    {application.contactEmail || application.studentEmail}
                  </a>
                ) : (
                  "Not provided"
                )}
              </strong>
            </div>

            <div>
              <span>Phone Number</span>
              <strong>
                {application.studentPhone ? (
                  <a href={`tel:${application.studentPhone}`}>
                    {application.studentPhone}
                  </a>
                ) : (
                  "Not provided"
                )}
              </strong>
            </div>

            <div>
              <span>Applied On</span>
              <strong>{formatDate(application.appliedAt)}</strong>
            </div>
          </div>
        </section>

        <section className="application-detail-card">
          <h2>Internship Information</h2>

          <div className="application-detail-grid">
            <div>
              <span>Internship</span>
              <strong>
                {application.internshipTitle || "Not provided"}
              </strong>
            </div>

            <div>
              <span>Company</span>
              <strong>{application.company || "Not provided"}</strong>
            </div>

            <div>
              <span>Application Type</span>
              <strong>
                {application.applicationType || "Internship"}
              </strong>
            </div>
          </div>
        </section>

        <section className="application-detail-card">
          <h2>Academic Details</h2>

          <div className="application-detail-grid">
            {academicDetails.map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value || "Not provided"}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="application-detail-card">
          <h2>Additional Information</h2>

          <div className="application-detail-grid">
            {additionalDetails.map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>

                {label === "Resume" && value ? (
                  <a href={value} target="_blank" rel="noreferrer">
                    View Resume
                  </a>
                ) : (
                  <strong>{value || "Not provided"}</strong>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="application-detail-card">
          <h2>Communication with Student</h2>

          <p className="application-section-description">
            Messages exchanged with this student about this application.
          </p>

          <div className="application-message-list">
            {messagesLoading ? (
              <p className="application-empty">Loading messages...</p>
            ) : messagesError ? (
              <p className="application-empty">{messagesError}</p>
            ) : messages.length === 0 ? (
              <p className="application-empty">No messages yet.</p>
            ) : (
              messages.map((item) => (
                <div
                  key={item.id}
                  className={`application-message ${
                    item.senderRole === "admin"
                      ? "admin-message"
                      : "student-message"
                  }`}
                >
                  <strong>{item.senderName || item.senderRole}</strong>
                  <p>{item.message}</p>
                  <small>{formatDate(item.sentAt)}</small>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendMessage} className="application-form">
            <label htmlFor="coordinatorMessage">Send a message</label>

            <textarea
              id="coordinatorMessage"
              value={messageText}
              onChange={(event) => setMessageText(event.target.value)}
              placeholder="Write a message to the student..."
              rows="3"
              required
            />

            <button type="submit" disabled={sendingMessage}>
              {sendingMessage ? "Sending..." : "Send Message"}
            </button>
          </form>
        </section>

        <section className="application-detail-card">
          <h2>Call / Contact History</h2>

          {application.studentPhone && (
            <a
              className="application-call-link"
              href={`tel:${application.studentPhone}`}
            >
              Call Student: {application.studentPhone}
            </a>
          )}

          <div className="application-history-list">
            {contacts.length === 0 ? (
              <p className="application-empty">
                No contact records yet.
              </p>
            ) : (
              contacts.map((item) => (
                <div className="application-history-item" key={item.id}>
                  <strong>
                    {item.contactType} — {item.outcome}
                  </strong>
                  <p>{item.notes || "No additional notes."}</p>
                  <small>{formatDate(item.createdAt)}</small>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddContact} className="application-form">
            <label htmlFor="contactType">Contact Method</label>

            <select
              id="contactType"
              value={contactType}
              onChange={(event) => setContactType(event.target.value)}
            >
              <option>Phone call</option>
              <option>Email</option>
              <option>Other</option>
            </select>

            <label htmlFor="contactOutcome">Contact Outcome</label>

            <select
              id="contactOutcome"
              value={contactOutcome}
              onChange={(event) => setContactOutcome(event.target.value)}
            >
              <option>Call completed</option>
              <option>No answer</option>
              <option>Call back later</option>
              <option>Student requested clarification</option>
              <option>Email sent</option>
              <option>Other</option>
            </select>

            <label htmlFor="contactNotes">Contact Notes</label>

            <textarea
              id="contactNotes"
              value={contactNotes}
              onChange={(event) => setContactNotes(event.target.value)}
              placeholder="Record the outcome of the conversation..."
              rows="3"
            />

            <button type="submit" disabled={savingContact}>
              {savingContact ? "Saving..." : "Save Contact Record"}
            </button>
          </form>
        </section>

        <section className="application-detail-card private-notes-card">
          <h2>Private Coordinator Notes</h2>

          <p className="application-section-description">
            These notes are intended for coordinator reference and are not
            displayed in the student message conversation.
          </p>

          <div className="application-history-list">
            {notes.length === 0 ? (
              <p className="application-empty">
                No private notes added.
              </p>
            ) : (
              notes.map((item) => (
                <div className="application-history-item" key={item.id}>
                  <p>{item.note}</p>
                  <small>{formatDate(item.createdAt)}</small>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleAddNote} className="application-form">
            <label htmlFor="privateNote">Add a private note</label>

            <textarea
              id="privateNote"
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              placeholder="Write a note for coordinator reference..."
              rows="3"
              required
            />

            <button type="submit" disabled={savingNote}>
              {savingNote ? "Saving..." : "Save Private Note"}
            </button>
          </form>
        </section>
      </div>
    </main>
  );
}
