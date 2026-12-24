
import { useEffect, useState } from "react";
import { API_BASE_URL, apiFetch } from "../../utils/api";

import { getCourseMedia } from "../../utils/courseMediaStorage";

const API_URL = `${API_BASE_URL}/careers`;

function formatDate(value) {
  if (!value) return "Not available";
  return new Date(value).toLocaleString();
}

export default function CareerEnquiry() {
  const [enquiries, setEnquiries] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [response, setResponse] = useState("");
  const [privateNote, setPrivateNote] = useState("");
  const [notes, setNotes] = useState([]);
  const [profileUrl, setProfileUrl] = useState("");
  const [resumeUrl, setResumeUrl] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  

  const selected = enquiries.find((item) => item.id === selectedId);

  async function loadEnquiries(isActive = () => true) {
    try {
      setLoading(true);
      const response = await apiFetch(`${API_URL}/applications`);
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to load career applications.");
      }
      if (isActive()) setEnquiries(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Career applications loading error:", error);
      if (isActive()) {
        setMessage(error.message || "Unable to load career applications.");
        setEnquiries([]);
      }
    } finally {
      if (isActive()) setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    const reload = () => loadEnquiries(() => active);

    reload();

    window.addEventListener("internconnect-update", reload);
    window.addEventListener("storage", reload);

    return () => {
      active = false;
      window.removeEventListener("internconnect-update", reload);
      window.removeEventListener("storage", reload);
    };
  }, []);

  useEffect(() => {
    let active = true;
    let profileObjectUrl = "";
    let resumeObjectUrl = "";

    async function loadFiles() {
      setProfileUrl("");
      setResumeUrl("");

      if (!selected) return;

      if (selected.profileImageId) {
        const file = await getCourseMedia(selected.profileImageId);
        if (file && active) {
          profileObjectUrl = URL.createObjectURL(file);
          setProfileUrl(profileObjectUrl);
        }
      }

      if (selected.resumeId) {
        const file = await getCourseMedia(selected.resumeId);
        if (file && active) {
          resumeObjectUrl = URL.createObjectURL(file);
          setResumeUrl(resumeObjectUrl);
        }
      }
    }

    loadFiles();

    return () => {
      active = false;
      if (profileObjectUrl) URL.revokeObjectURL(profileObjectUrl);
      if (resumeObjectUrl) URL.revokeObjectURL(resumeObjectUrl);
    };
  }, [selectedId, selected?.profileImageId, selected?.resumeId]);

  useEffect(() => {
    let active = true;

    async function loadNotes() {
      if (!selectedId) {
        setNotes([]);
        return;
      }

      try {
        const response = await apiFetch(
          `${API_URL}/applications/${encodeURIComponent(selectedId)}/notes`
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Unable to load private notes.");
        }
        if (active) setNotes(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Private career notes loading error:", error);
        if (active) {
          setNotes([]);
          setMessage(error.message || "Unable to load private notes.");
        }
      }
    }

    if (!selectedId) {
      setNotes([]);
    }
    setResponse("");
    setPrivateNote("");
    setMessage("");

    loadNotes();
    return () => {
      active = false;
    };
  }, [selectedId]);

  async function handleResponse(event) {
    event.preventDefault();

    try {
      setSaving(true);
      const result = await apiFetch(
        `${API_URL}/applications/${encodeURIComponent(selectedId)}/response`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ response }),
        }
      );
      const data = await result.json();
      if (!result.ok) {
        throw new Error(data.message || "Unable to save response.");
      }
      setResponse("");
      setMessage("Response saved successfully.");
      await loadEnquiries();
    } catch (error) {
      console.error("Career response save error:", error);
      setMessage(error.message || "Unable to save response.");
    } finally {
      setSaving(false);
    }
  }

  async function handleNote(event) {
    event.preventDefault();

    try {
      setSaving(true);
      const result = await apiFetch(
        `${API_URL}/applications/${encodeURIComponent(selectedId)}/notes`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ note: privateNote }),
        }
      );
      const data = await result.json();
      if (!result.ok) {
        throw new Error(data.message || "Unable to save private note.");
      }
      setPrivateNote("");
      setNotes((previous) => [...previous, data.note]);
      setMessage("Private note saved.");
    } catch (error) {
      console.error("Private career note save error:", error);
      setMessage(error.message || "Unable to save private note.");
    } finally {
      setSaving(false);
    }
  }

  async function handleStatusChange(status) {
    try {
      const response = await apiFetch(
        `${API_URL}/applications/${encodeURIComponent(selectedId)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to update application status.");
      }
      await loadEnquiries();
    } catch (error) {
      console.error("Career status update error:", error);
      setMessage(error.message || "Unable to update application status.");
    }
  }

  async function handleDelete(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this career enquiry?"
    );

    if (!confirmed) return;

    try {
      const response = await apiFetch(
        `${API_URL}/applications/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to delete career application.");
      }
      setSelectedId(null);
      await loadEnquiries();
      setMessage("Career application deleted.");
    } catch (error) {
      console.error("Career application deletion error:", error);
      setMessage(error.message || "Unable to delete career application.");
    }
  }

 
  return (
    <section className="admin-content-card career-enquiry-page">
      <div className="admin-section-heading">
        <div>
          <h2>Career Enquiries</h2>
          <p>Review job applications submitted by candidates.</p>
        </div>
       <div>
  <strong>{enquiries.length} Enquiries</strong>
</div>
      </div>

      {message && (
        <p className="demo-notice" role="status">
          {message}
        </p>
      )}

      {loading && <p>Loading career applications...</p>}

      {loading ? null : !enquiries.length ? (
        <div className="admin-empty-state">
          <h3>No career enquiries received yet</h3>
          <p>New job applications will appear here.</p>
        </div>
      ) : (
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Applicant</th>
                <th>Job Position</th>
                <th>Company</th>
                <th>Submitted</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.name}</strong>
                    <br />
                    <small>{item.email}</small>
                  </td>
                  <td>{item.jobTitle}</td>
                  <td>{item.company}</td>
                  <td>{formatDate(item.createdAt)}</td>
                  <td>{item.status}</td>
                  <td>
                    <button
                      type="button"
                      className="admin-edit-button"
                      onClick={() => setSelectedId(item.id)}
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {selected && (
        <div className="career-enquiry-details">
          <div className="admin-section-heading">
            <div>
              <p>CAREER APPLICATION DETAILS</p>
              <h2>{selected.name}</h2>
              <span>{selected.email}</span>
            </div>

            <button
              type="button"
              className="admin-delete-button"
              onClick={() => setSelectedId(null)}
            >
              Close
            </button>
          </div>

        {profileUrl && (
  <img
    src={profileUrl}
    alt="Applicant profile"
    className="career-applicant-image"
    style={{
      width: "140px",
      height: "140px",
      objectFit: "cover",
      borderRadius: "12px",
      display: "block",
      margin: "15px 0",
    }}
  />
)}

          <h3>Applicant Information</h3>
          <div className="application-details-grid">
            {[
              ["Name", selected.name],
              ["Email", selected.email],
              ["Phone", selected.phone],
              ["Job Title", selected.jobTitle],
              ["Company", selected.company],
              ["Skills", selected.skills],
              ["Education", selected.education],
              ["Experience", selected.experience],
              ["Submitted", formatDate(selected.createdAt)],
            ].map(([label, value]) =>
              value ? (
                <div className="application-detail-field" key={label}>
                  <span>{label}</span>
                  <strong>{value}</strong>
                </div>
              ) : null
            )}
          </div>

          {selected.coverLetter && (
            <div className="application-admin-section">
              <h3>Cover Letter / Reason for Applying</h3>
              <p>{selected.coverLetter}</p>
            </div>
          )}

          <div className="application-admin-section">
            <h3>Uploaded Documents</h3>

            {profileUrl && (
              <p>
                <a href={profileUrl} target="_blank" rel="noreferrer">
                  View Profile Image
                </a>
              </p>
            )}

            {resumeUrl ? (
              <p>
                <a href={resumeUrl} target="_blank" rel="noreferrer">
                  View / Download Resume
                </a>
              </p>
            ) : (
              <p>No resume uploaded.</p>
            )}
          </div>

          <div className="application-admin-section">
            <h3>Enquiry Status</h3>
            <select
              value={selected.status || "New"}
              onChange={(event) => handleStatusChange(event.target.value)}
            >
              <option>New</option>
              <option>Responded</option>
              <option>Completed</option>
            </select>
          </div>

          <div className="application-admin-section">
            <h3>Send Response</h3>
            <form
              className="application-message-form"
              onSubmit={handleResponse}
            >
              <textarea
                value={response}
                onChange={(event) => setResponse(event.target.value)}
                placeholder="Write a response to the applicant..."
                required
              />
              <button
                className="page-button page-button-primary"
                disabled={saving}
              >
                Save Response
              </button>
            </form>

            {selected.response && (
              <div className="application-history-item">
                <strong>Saved response</strong>
                <p>{selected.response}</p>
                <small>{formatDate(selected.respondedAt)}</small>
              </div>
            )}
          </div>

          <div className="application-admin-section">
            <h3>Private Admin Notes</h3>
            <p>These notes are for admin reference only.</p>

            {notes.map((item) => (
              <div className="application-history-item private-note" key={item.id}>
                <p>{item.note}</p>
                <small>{formatDate(item.createdAt)}</small>
              </div>
            ))}

            <form className="application-message-form" onSubmit={handleNote}>
              <textarea
                value={privateNote}
                onChange={(event) => setPrivateNote(event.target.value)}
                placeholder="Add a private note..."
                required
              />
              <button
                className="page-button page-button-primary"
                disabled={saving}
              >
                Save Private Note
              </button>
            </form>
          </div>

          <div className="application-admin-section">
            <button
              type="button"
              className="admin-delete-button"
              onClick={() => handleDelete(selected.id)}
            >
              Delete Career Enquiry
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
