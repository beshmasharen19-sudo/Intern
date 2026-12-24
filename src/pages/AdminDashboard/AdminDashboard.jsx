
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import CareerEnquiry from "./CareerEnquiry";
import SupportEnquiries from "./SupportEnquiries";
import { apiFetch, apiJson } from "../../utils/api";

import {
  getPlatformSettings,
} from "../../utils/internconnectStorage";
import "./AdminDashboard.css";

const API_URL = "http://localhost:5000/api/applications";
const COORDINATOR_API_URL = "http://localhost:5000/api/coordinator";
const INTERNSHIP_API_URL = "http://localhost:5000/api/internships";
const CAREER_API_URL = "http://localhost:5000/api/careers";
const STUDENT_API_URL = "http://localhost:5000/api/students";
const COMPANY_API_URL = "http://localhost:5000/api/companies/admin";




function readLegacyArray(key) {
  const saved = localStorage.getItem(key);
  if (saved === null) return [];

  const data = JSON.parse(saved);
  if (!Array.isArray(data)) {
    throw new Error(`Saved browser data in ${key} is not a list.`);
  }
  return data;
}

const statuses = [
  "Under Review",
  "Details Required",
  "Contacting Student",
  "Verification in Progress",
  "Forwarded to Company",
  "Interview Scheduled",
  "Selected",
  "Not Selected",
  "Rejected",
];

function formatDate(value) {
  if (!value) return "Not available";
  return new Date(value).toLocaleString();
}

function formatApprovalStatus(value) {
  if (!value) return "Not available";
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function DetailField({ label, value }) {
  if (value === undefined || value === null || value === "") return null;

  const displayValue = Array.isArray(value)
    ? value.join(", ")
    : typeof value === "object"
      ? JSON.stringify(value)
      : String(value);

  return (
    <div className="application-detail-field">
      <span>{label}</span>
      <strong>{displayValue}</strong>
    </div>
  );
}

export default function AdminDashboard() {
  const menu = [
    "Overview",
    "Companies",
    "Internships",
    "Careers",
    "Students",
    "Internship Enquiry",
    "Career Enquiry",
    "Support Enquiry",
    "Settings",
  ];

  const [tab, setTab] = useState("Overview");
  const navigate = useNavigate();

  const [students, setStudents] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [apps, setApps] = useState([]);
  const [addedInternships, setAddedInternships] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [catalogError, setCatalogError] = useState("");
  const [studentsError, setStudentsError] = useState("");
  const [deletingCompanyId, setDeletingCompanyId] = useState(null);
  const [internshipActionId, setInternshipActionId] = useState(null);
  const [expandedInternshipId, setExpandedInternshipId] = useState(null);
 
  const [kind, setKind] = useState("");
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");

  const [selectedAppId, setSelectedAppId] = useState(null);
  const [reply, setReply] = useState("");
  const [messages, setMessages] = useState([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
const [messagesError, setMessagesError] = useState("");
const [sendingMessage, setSendingMessage] = useState(false);

const MESSAGE_API_URL = "http://localhost:5000/api/messages";
  const [notes, setNotes] = useState([]);
  const [contactHistory, setContactHistory] = useState([]);
  const [coordinatorLoading, setCoordinatorLoading] = useState(false);
  const [coordinatorError, setCoordinatorError] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [privateNote, setPrivateNote] = useState("");
  const [contactType, setContactType] = useState("Phone call");
  const [contactOutcome, setContactOutcome] = useState("Call completed");
  const [contactNotes, setContactNotes] = useState("");

  const [applicationsLoading, setApplicationsLoading] = useState(true);
  const [applicationsError, setApplicationsError] = useState("");
  const [statusUpdating, setStatusUpdating] = useState(false);

  // LOAD DATA
  async function load() {
    try {
      setApplicationsError("");
      setCatalogError("");
      setStudentsError("");

      const [
        applicationsResponse,
        internshipsResponse,
        careersResponse,
        studentsResponse,
        companiesResponse,
      ] = await Promise.all([
          apiFetch(API_URL),
          apiFetch(`${INTERNSHIP_API_URL}/admin`),
          apiFetch(`${CAREER_API_URL}/opportunities/admin`),
          apiFetch(STUDENT_API_URL),
          apiFetch(COMPANY_API_URL),
        ]);
      const [
        applicationsData,
        internshipsData,
        careersData,
        studentsData,
        companiesData,
      ] = await Promise.all([
          applicationsResponse.json(),
          internshipsResponse.json(),
          careersResponse.json(),
          studentsResponse.json(),
          companiesResponse.json(),
        ]);

      if (!applicationsResponse.ok) {
        throw new Error(
          applicationsData.message || "Unable to load applications."
        );
      }

      if (
        !internshipsResponse.ok ||
        !careersResponse.ok ||
        !companiesResponse.ok
      ) {
        throw new Error(
          internshipsData.message ||
            careersData.message ||
            studentsData.message ||
            companiesData.message ||
            "Unable to load managed records."
        );
      }

      setApps(
        Array.isArray(applicationsData)
          ? applicationsData
          : applicationsData.applications || []
      );
      setAddedInternships(
        Array.isArray(internshipsData) ? internshipsData : []
      );
      setJobs(Array.isArray(careersData) ? careersData : []);
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      setCompanies(Array.isArray(companiesData) ? companiesData : []);
    } catch (error) {
      console.error("Admin data loading error:", error);

      setApplicationsError(
        error.message || "Unable to load admin dashboard records."
      );
      setStudentsError(error.message || "Unable to load student directory.");
      setCatalogError(error.message || "Unable to load admin records.");
    } finally {
      setApplicationsLoading(false);
    }
  }

 

  useEffect(() => {
    load();

    const handleUpdate = () => {
      load();
    };

    window.addEventListener("internconnect-update", handleUpdate);
    window.addEventListener("storage", handleUpdate);

    return () => {
      window.removeEventListener("internconnect-update", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  const allInternships = addedInternships.filter(
    (internship) => !internship.isDefault || !internship.isHidden
  );

 const selectedApp = apps.find(
  (app) => app.id === selectedAppId
);

// LOAD MESSAGES FROM MONGODB
useEffect(() => {
  if (!selectedApp) {
    setMessages([]);
    setMessagesError("");
    return;
  }

  let cancelled = false;

  async function loadMessages() {
    try {
      setMessagesLoading(true);
      setMessagesError("");

      const response = await apiFetch(
        `${MESSAGE_API_URL}/application/${encodeURIComponent(
          selectedApp.id
        )}`
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load messages."
        );
      }

      const loadedMessages = Array.isArray(data)
        ? data
        : [];

      // Mark unread student messages as read.
      const unreadMessages = loadedMessages.filter(
        (item) =>
          item.senderRole === "student" && !item.read
      );

      await Promise.all(
        unreadMessages.map((item) =>
          apiFetch(
            `${MESSAGE_API_URL}/${encodeURIComponent(item.id)}/read`,
            { method: "PATCH" }
          )
        )
      );

      if (!cancelled) {
        setMessages(
          loadedMessages.map((item) =>
            item.senderRole === "student"
              ? { ...item, read: true }
              : item
          )
        );
      }
    } catch (error) {
      console.error("Message loading error:", error);

      if (!cancelled) {
        setMessagesError(
          error.message || "Unable to load messages."
        );
        setMessages([]);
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
}, [selectedApp?.id]);

  useEffect(() => {
    const applicationId = selectedApp?.id;

    if (!applicationId) {
      setNotes([]);
      setContactHistory([]);
      setCoordinatorError("");
      return;
    }

    const controller = new AbortController();

    async function loadCoordinatorHistory() {
      try {
        setCoordinatorLoading(true);
        setCoordinatorError("");

        const [notesResponse, contactsResponse] = await Promise.all([
          apiFetch(
            `${COORDINATOR_API_URL}/notes/${encodeURIComponent(applicationId)}`,
            { signal: controller.signal }
          ),
          apiFetch(
            `${COORDINATOR_API_URL}/contacts/${encodeURIComponent(applicationId)}`,
            { signal: controller.signal }
          ),
        ]);
        const [notesData, contactsData] = await Promise.all([
          notesResponse.json(),
          contactsResponse.json(),
        ]);

        if (!notesResponse.ok || !contactsResponse.ok) {
          throw new Error(
            notesData.message ||
              contactsData.message ||
              "Unable to load coordinator history."
          );
        }

        setNotes(Array.isArray(notesData) ? notesData : []);
        setContactHistory(
          Array.isArray(contactsData) ? contactsData : []
        );
      } catch (error) {
        if (error.name === "AbortError") return;

        console.error("Coordinator history loading error:", error);
        setCoordinatorError(
          error.message || "Unable to load coordinator history."
        );
        setNotes([]);
        setContactHistory([]);
      } finally {
        if (!controller.signal.aborted) {
          setCoordinatorLoading(false);
        }
      }
    }

    loadCoordinatorHistory();

    return () => controller.abort();
  }, [selectedApp?.id]);

  function openForm(type, item = null) {
    setKind(type);
    setEditing(item);
    setMessage("");
  }

  function closeForm() {
    setKind("");
    setEditing(null);
  }

  async function submit(event) {
    event.preventDefault();

    const d = new FormData(event.currentTarget);
    let result;

    if (kind === "internship") {
      const company = d.get("company").trim();
      const title = d.get("title").trim();

      const data = {
        company,
        title,
        initials: company
          .split(" ")
          .map((x) => x[0])
          .join("")
          .slice(0, 2)
          .toUpperCase(),
        location: d.get("location"),
        duration: d.get("duration"),
        mode: d.get("mode"),
        stipend: d.get("salary"),
        category: d.get("category"),
        categoryKey: "engineering",
        tags: d.get("tags")
          .split(",")
          .map((x) => x.trim())
          .filter(Boolean),
        description: d.get("description"),
        requirements: d.get("requirements")
          .split("\n")
          .filter(Boolean),
      };

      try {
        const response = await apiFetch(
          editing
            ? `${INTERNSHIP_API_URL}/${encodeURIComponent(editing.id)}`
            : INTERNSHIP_API_URL,
          {
            method: editing ? "PATCH" : "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
          }
        );
        const responseData = await response.json();

        if (!response.ok) {
          throw new Error(
            responseData.message || "Unable to save internship."
          );
        }
      } catch (error) {
        console.error("Save internship error:", error);
        setMessage(error.message || "Unable to save internship.");
        return;
      }

      result = editing
        ? "Internship updated."
        : "Internship published.";
    } else if (kind === "job") {
      const data = {
        company: d.get("company").trim(),
        title: d.get("title").trim(),
        location: d.get("location").trim(),
        workMode: d.get("workMode").trim(),
        jobType: d.get("jobType").trim(),
        salary: d.get("salary").trim(),
        description: d.get("description").trim(),
        status: d.get("status") || "Published",
      };

      try {
        const response = await apiFetch(
          editing
            ? `${CAREER_API_URL}/opportunities/${encodeURIComponent(editing.id)}`
            : `${CAREER_API_URL}/opportunities`,
          {
            method: editing ? "PATCH" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
        );
        const responseData = await response.json();
        if (!response.ok) {
          throw new Error(
            responseData.message || "Unable to save career opportunity."
          );
        }
      } catch (error) {
        console.error("Save career opportunity error:", error);
        setMessage(error.message || "Unable to save career opportunity.");
        return;
      }

      result = editing
        ? "Career opportunity updated."
        : "Career opportunity published.";
    }

    closeForm();
    await load();
    setMessage(result);
  }

  async function remove(type, id) {
    if (
      !window.confirm(
        "Are you sure you want to delete this item?"
      )
    ) {
      return;
    }

    try {
      if (type === "internship") {
        const response = await apiFetch(
          `${INTERNSHIP_API_URL}/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        );
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to delete internship.");
        }
      } else if (type === "job") {
        const response = await apiFetch(
          `${CAREER_API_URL}/opportunities/${encodeURIComponent(id)}`,
          { method: "DELETE" }
        );
        const data = await response.json();
        if (!response.ok) {
          throw new Error(
            data.message || "Unable to delete career opportunity."
          );
        }
      }

      await load();
      setMessage("Item deleted.");
    } catch (error) {
      console.error("Delete admin record error:", error);
      setMessage(error.message || "Unable to delete item.");
    }
  }

  function formFields() {
    if (kind === "internship") {
      return (
        <>
          <label>
            Company
            <input
              name="company"
              defaultValue={editing?.company || ""}
              required
            />
          </label>

          <label>
            Internship title
            <input
              name="title"
              defaultValue={editing?.title || ""}
              required
            />
          </label>

          <label>
            Location
            <input
              name="location"
              defaultValue={editing?.location || ""}
              required
            />
          </label>

          <label>
            Duration
            <input
              name="duration"
              defaultValue={editing?.duration || "12 weeks"}
              required
            />
          </label>

          <label>
            Work mode
            <select
              name="mode"
              defaultValue={editing?.mode || "Hybrid"}
            >
              <option>Remote</option>
              <option>Hybrid</option>
              <option>On-site</option>
            </select>
          </label>

          <label>
            Stipend
            <input
              name="salary"
              defaultValue={editing?.stipend || ""}
            />
          </label>

          <label>
            Category
            <input
              name="category"
              defaultValue={editing?.category || "Engineering"}
            />
          </label>

          <label>
            Tags (comma separated)
            <input
              name="tags"
              defaultValue={(editing?.tags || []).join(", ")}
            />
          </label>

          <label>
            Description
            <textarea
              name="description"
              defaultValue={editing?.description || ""}
              required
            />
          </label>

          <label>
            Requirements (one per line)
            <textarea
              name="requirements"
              defaultValue={(editing?.requirements || []).join("\n")}
            />
          </label>

        </>
      );
    }

    return (
      <>
        <label>
          Company name
          <input
            name="company"
            defaultValue={editing?.company || ""}
            required
          />
        </label>

        <label>
          Job title
          <input
            name="title"
            defaultValue={editing?.title || ""}
            required
          />
        </label>

        <label>
          Location
          <input
            name="location"
            defaultValue={editing?.location || ""}
            required
          />
        </label>

        <label>
          Work mode
          <select
            name="workMode"
            defaultValue={editing?.workMode || "Hybrid"}
          >
            <option>Remote</option>
            <option>Hybrid</option>
            <option>On-site</option>
          </select>
        </label>

        <label>
          Job type
          <select
            name="jobType"
            defaultValue={editing?.jobType || "Full-time"}
          >
            <option>Full-time</option>
            <option>Part-time</option>
            <option>Contract</option>
          </select>
        </label>

        <label>
          Salary
          <input
            name="salary"
            defaultValue={editing?.salary || ""}
          />
        </label>

        <label>
          Description
          <textarea
            name="description"
            defaultValue={editing?.description || ""}
            required
          />
        </label>

        <label>
          Publication status
          <select
            name="status"
            defaultValue={editing?.status || "Published"}
          >
            <option>Published</option>
            <option>Unpublished</option>
          </select>
        </label>
      </>
    );
  }

  function managedList(items, type, title) {
    return (
      <section className="admin-content-card">
        <div className="admin-section-heading">
          <div>
            <h2>{title}</h2>
            <p>
              Add, edit or remove listings shown to students.
            </p>
          </div>

          <button
            className="page-button page-button-primary"
            onClick={() => openForm(type)}
            type="button"
          >
            + Add{" "}
            {type === "job" ? "Career Opportunity" : type}
          </button>
        </div>

         {catalogError && (
  <p className="demo-notice" role="alert">
    {catalogError}
  </p>
)}

{message && (
  <p className="demo-notice">{message}</p>
)}

        {catalogError && (
          <p className="demo-notice" role="alert">
            {catalogError}
          </p>
        )}

        {message && (
          <p className="demo-notice">{message}</p>
        )}

        {kind === type && (
          <form
            className="admin-internship-form"
            onSubmit={submit}
          >
            <h3>
              {editing ? "Edit" : "Add"}{" "}
              {type === "job" ? "Career Opportunity" : type}
            </h3>

            <div className="admin-form-grid">
              {formFields()}
            </div>

            <div className="admin-form-actions">
              <button className="page-button page-button-primary">
                {editing ? "Save Changes" : "Publish"}
              </button>

              <button
                className="admin-delete-button"
                type="button"
                onClick={closeForm}
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {items.length === 0 ? (
          <div className="admin-empty-state">
            <h3>No {title.toLowerCase()} yet</h3>
            <p>
              Use the button above to add the first one.
            </p>
          </div>
        ) : (
          items.map((item) => (
            <div key={item.id}>
            <div className="dashboard-row">
              <div className="dashboard-row-copy">
                <div className="dashboard-row-details">
                  <strong>{item.title || item.name}</strong>

                  <span className="dashboard-company-name">
                    {item.company || item.category || ""}
                  </span>

                  <span className="dashboard-location">
                    {item.location || ""}
                  </span>

                  {item.description && (
                    <p className="dashboard-item-description">
                      {item.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="admin-actions">
                {type === "internship" &&
                  item.companyId &&
                  !item.isDefault &&
                  item.approvalStatus === "pending" && (
                  <button
                    className="page-button page-button-primary"
                    type="button"
                    disabled={Boolean(internshipActionId)}
                    onClick={() => updateInternshipApproval(item.id, "approved")}
                  >
                    {internshipActionId === item.id ? "Saving..." : "Approve"}
                  </button>
                )}
                {type === "internship" &&
                  item.companyId &&
                  !item.isDefault &&
                  item.approvalStatus === "pending" && (
                  <button
                    className="admin-delete-button"
                    type="button"
                    disabled={Boolean(internshipActionId)}
                    onClick={() => updateInternshipApproval(item.id, "rejected")}
                  >
                    Reject
                  </button>
                )}
                {type === "internship" && (
                  <button
                    className="admin-edit-button"
                    type="button"
                    aria-expanded={expandedInternshipId === item.id}
                    onClick={() =>
                      setExpandedInternshipId((current) =>
                        current === item.id ? null : item.id
                      )
                    }
                  >
                    {expandedInternshipId === item.id
                      ? "Hide Details"
                      : "View Details"}
                  </button>
                )}
                <button
                  className="admin-edit-button"
                  type="button"
                  onClick={() => {
                    if (type === "internship") {
                      navigate(`/admin/internships/edit/${item.id}`);
                    } else {
                      openForm(type, item);
                    }
                  }}
                >
                  Edit
                </button>

                <button
                  className="admin-delete-button"
                  type="button"
                  onClick={() => remove(type, item.id)}
                >
                  Delete
                </button>
              </div>
              {type === "internship" &&
                expandedInternshipId === item.id && (
                  <div className="admin-internship-details">
                    <h3>Internship details</h3>
                    <div className="application-details-grid">
                      <DetailField label="Title" value={item.title} />
                      <DetailField label="Company" value={item.company} />
                      <DetailField label="Category" value={item.category} />
                      <DetailField label="Description" value={item.description} />
                      <DetailField
                        label="Required skills"
                        value={item.tags || item.requiredSkills}
                      />
                      <DetailField
                        label="Responsibilities"
                        value={item.responsibilities}
                      />
                      <DetailField label="Requirements" value={item.requirements} />
                      <DetailField
                        label="Payment"
                        value={
                          item.paid === undefined
                            ? undefined
                            : item.paid
                              ? "Paid"
                              : "Unpaid"
                        }
                      />
                      <DetailField
                        label="Stipend"
                        value={item.stipendAmount || item.stipend}
                      />
                      <DetailField label="Duration" value={item.duration} />
                      <DetailField label="Location" value={item.location} />
                      <DetailField
                        label="Work mode"
                        value={item.workMode || item.mode}
                      />
                      <DetailField label="Vacancies" value={item.vacancies} />
                      <DetailField
                        label="Application deadline"
                        value={
                          item.applicationDeadline
                            ? formatDate(item.applicationDeadline)
                            : undefined
                        }
                      />
                      <DetailField
                        label="Eligibility criteria"
                        value={item.eligibilityCriteria}
                      />
                      <DetailField
                        label="Submission date"
                        value={item.createdAt ? formatDate(item.createdAt) : undefined}
                      />
                      <DetailField
                        label="Approval status"
                        value={formatApprovalStatus(item.approvalStatus)}
                      />
                      <DetailField
                        label="Rejection reason"
                        value={item.rejectionReason}
                      />
                    </div>
                  </div>
                )}
            </div>
            </div>
          ))
        )}
      </section>
    );
  }

 // SEND MESSAGE TO MONGODB
async function sendMessage(event) {
  event.preventDefault();

  if (!selectedApp || !reply.trim() || sendingMessage) {
    return;
  }

  try {
    setSendingMessage(true);
    setMessage("");

    const response = await apiFetch(MESSAGE_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        applicationId: selectedApp.id,
        message: reply.trim(),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to send message."
      );
    }

    setMessages((previousMessages) => [
      ...previousMessages,
      data.message,
    ]);

    setReply("");
    setMessage("Message sent successfully.");
  } catch (error) {
    console.error("Send message error:", error);
    setMessage(error.message || "Unable to send message.");
  } finally {
    setSendingMessage(false);
  }
}

  // SAVE COORDINATOR NOTE
  async function saveNote(event) {
    event.preventDefault();

    if (!selectedApp || !privateNote.trim() || savingNote) return;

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
            applicationId: selectedApp.id,
            note: privateNote.trim(),
          }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save coordinator note.");
      }

      setNotes((previous) => [...previous, data.note]);
      setPrivateNote("");
    } catch (error) {
      console.error("Save coordinator note error:", error);
      setCoordinatorError(
        error.message || "Unable to save coordinator note."
      );
    } finally {
      setSavingNote(false);
    }
  }

  // SAVE CONTACT HISTORY
  async function saveContact(event) {
    event.preventDefault();

    if (!selectedApp || savingContact) return;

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
            applicationId: selectedApp.id,
            contactType,
            outcome: contactOutcome,
            notes: contactNotes.trim(),
          }),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save contact record.");
      }

      setContactHistory((previous) => [...previous, data.record]);
      setContactNotes("");
    } catch (error) {
      console.error("Save contact record error:", error);
      setCoordinatorError(
        error.message || "Unable to save contact record."
      );
    } finally {
      setSavingContact(false);
    }
  }

  // UPDATE STATUS IN MONGODB
  async function changeStatus(status) {
    if (!selectedApp || statusUpdating) return;

    try {
      setStatusUpdating(true);
      setMessage("");

      const response = await apiFetch(
        `${API_URL}/${encodeURIComponent(selectedApp.id)}/status`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ status }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to update application status."
        );
      }

      await load();

      setMessage("Application status updated successfully.");

      window.dispatchEvent(
        new Event("internconnect-update")
      );
    } catch (error) {
      console.error("Status update error:", error);
      setMessage(error.message || "Unable to update application status.");
    } finally {
      setStatusUpdating(false);
    }
  }


async function updateCompanyStatus(companyId, status) {
  const rejectionReason =
    status === "rejected"
      ? window.prompt("Enter rejection reason:")
      : "";

  if (status === "rejected" && !rejectionReason?.trim()) return;

  try {
    const response = await apiFetch(
      `${COMPANY_API_URL}/${encodeURIComponent(companyId)}/status`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, rejectionReason }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      setMessage(data.message || "Unable to update company.");
      return;
    }

    setMessage("Company status updated.");
    await load();
  } catch (error) {
    console.error("Update company status error:", error);
    setMessage(error.message || "Unable to update company.");
  }
}

async function deleteRejectedCompany(company) {
  if (
    !window.confirm(
      "Are you sure you want to permanently delete this rejected company?"
    )
  ) {
    return;
  }

  setDeletingCompanyId(company._id);
  setMessage("");
  try {
    await apiJson(`${COMPANY_API_URL}/${encodeURIComponent(company._id)}`, {
      method: "DELETE",
    });
    setCompanies((current) =>
      current.filter((item) => item._id !== company._id)
    );
    setMessage("Rejected company permanently deleted.");
  } catch (error) {
    console.error("Delete rejected company error:", error);
    setMessage(error.message || "Unable to delete rejected company.");
  } finally {
    setDeletingCompanyId(null);
  }
}

  async function updateInternshipApproval(internshipId, status) {
    const rejectionReason =
      status === "rejected"
        ? window.prompt("Enter rejection reason:")
        : "";
    if (status === "rejected" && !rejectionReason?.trim()) return;
    if (internshipActionId) return;

    setInternshipActionId(internshipId);
    setMessage("");
    try {
      const response = await apiFetch(
        `${INTERNSHIP_API_URL}/${encodeURIComponent(internshipId)}/approval`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, rejectionReason }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to update internship.");
      }
      await load();
      setMessage(
        status === "approved"
          ? "Internship approved and published to students."
          : "Internship rejected and kept unpublished."
      );
    } catch (error) {
      console.error("Update internship approval error:", error);
      setMessage(error.message || "Unable to update internship.");
    } finally {
      setInternshipActionId(null);
    }
  }

  // APPLICATION DETAILS
  function renderApplicationDetails() {
    if (!selectedApp) return null;

    const hiddenKeys = [
      "id",
      "statusHistory",
      "createdAt",
      "updatedAt",
      "__v",
    ];

    const details = Object.entries(selectedApp).filter(
      ([key, value]) =>
        !hiddenKeys.includes(key) &&
        value !== undefined &&
        value !== null &&
        value !== ""
    );

    const history = selectedApp.statusHistory || [
      {
        status: selectedApp.status || "Pending",
        changedAt:
          selectedApp.appliedAt || selectedApp.createdAt,
        changedBy: "System",
      },
    ];

    return (
      <section className="admin-content-card application-detail-panel">
        <div className="admin-section-heading">
          <div>
            <p>APPLICATION DETAILS</p>
            <h2>
              {selectedApp.studentName || "Student application"}
            </h2>
            <span>{selectedApp.studentEmail}</span>
          </div>

          <button
            className="admin-delete-button"
            onClick={() => setSelectedAppId(null)}
          >
            Close details
          </button>
        </div>

        <h3>Submitted information</h3>

        <div className="application-details-grid">
          {details.map(([key, value]) => (
            <DetailField
              key={key}
              label={key
                .replace(/([A-Z])/g, " $1")
                .replace(/_/g, " ")
                .replace(/^./, (letter) =>
                  letter.toUpperCase()
                )}
              value={value}
            />
          ))}
        </div>

        {(selectedApp.studentPhone || selectedApp.phone) && (
          <p>
            <strong>Phone:</strong>{" "}
            <a href={`tel:${selectedApp.studentPhone || selectedApp.phone}`}>
              {selectedApp.studentPhone || selectedApp.phone}
            </a>
          </p>
        )}

        <div className="application-admin-section">
          <h3>Update application status</h3>

          <p>
            Current status:{" "}
            <strong>
              {selectedApp.status || "Pending"}
            </strong>
          </p>

          <select
            value={selectedApp.status || "Pending"}
            disabled={statusUpdating}
            onChange={(event) =>
              changeStatus(event.target.value)
            }
          >
            {!statuses.includes(selectedApp.status) &&
              selectedApp.status &&
              selectedApp.status !== "Pending" && (
                <option>{selectedApp.status}</option>
              )}

            <option>Pending</option>

            {statuses.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>

          {statusUpdating && (
            <p>Updating application status...</p>
          )}
        </div>

        <div className="application-admin-section">
          <h3>Status history</h3>

          {history.length ? (
            <div className="application-history-list">
              {history.map((item, index) => (
                <div
                  key={`${item.changedAt}-${index}`}
                  className="application-history-item"
                >
                  <strong>{item.status}</strong>
                  <span>
                    {item.changedBy || "Administrator"}
                  </span>
                  <small>
                    {formatDate(item.changedAt)}
                  </small>
                </div>
              ))}
            </div>
          ) : (
            <p>No status changes recorded yet.</p>
          )}
        </div>

        <div className="application-admin-section">
          <h3>Messages with student</h3>

        <div className="application-chat">
  {messagesLoading ? (
    <p>Loading messages...</p>
  ) : messagesError ? (
    <p>{messagesError}</p>
  ) : messages.length ? (
    messages.map((item) => (
      <div
        key={item.id}
        className={`application-chat-message ${
          item.senderRole === "admin"
            ? "admin-message"
            : "student-message"
        }`}
      >
        <strong>
          {item.senderName || item.senderRole}
        </strong>

        <p>{item.message}</p>

        <small>{formatDate(item.sentAt)}</small>
      </div>
    ))
  ) : (
    <p>No messages yet for this application.</p>
  )}
</div>

          <form
            onSubmit={sendMessage}
            className="application-message-form"
          >
            <textarea
              value={reply}
              onChange={(event) =>
                setReply(event.target.value)
              }
              placeholder="Write a message to the student..."
              required
            />

           <button
  className="page-button page-button-primary"
  disabled={sendingMessage || !reply.trim()}
>
  {sendingMessage ? "Sending..." : "Send message"}
</button>
          </form>
        </div>

        <div className="application-admin-section">
          <h3>Contact / call history</h3>

          {coordinatorError && (
            <p className="demo-notice" role="alert">
              {coordinatorError}
            </p>
          )}

          {coordinatorLoading ? (
            <p>Loading coordinator history...</p>
          ) : contactHistory.map((item) => (
            <div
              className="application-history-item"
              key={item.id}
            >
              <strong>
                {item.contactType} — {item.outcome}
              </strong>

              {item.notes && <p>{item.notes}</p>}

              <small>{formatDate(item.createdAt)}</small>
            </div>
          ))}

          <form
            onSubmit={saveContact}
            className="admin-internship-form"
          >
            <label>
              Contact method
              <select
                value={contactType}
                onChange={(e) =>
                  setContactType(e.target.value)
                }
              >
                <option>Phone call</option>
                <option>Email</option>
                <option>Website message</option>
              </select>
            </label>

            <label>
              Contact outcome
              <select
                value={contactOutcome}
                onChange={(e) =>
                  setContactOutcome(e.target.value)
                }
              >
                <option>Call completed</option>
                <option>No answer</option>
                <option>Call back later</option>
                <option>
                  Student requested clarification
                </option>
                <option>Email sent</option>
                <option>Other</option>
              </select>
            </label>

            <label>
              Additional notes
              <textarea
                value={contactNotes}
                onChange={(e) =>
                  setContactNotes(e.target.value)
                }
                placeholder="Record the outcome of the conversation..."
              />
            </label>

            <button
              className="page-button page-button-primary"
              disabled={savingContact}
            >
              {savingContact ? "Saving..." : "Save contact record"}
            </button>
          </form>
        </div>

        <div className="application-admin-section">
          <h3>Private coordinator notes</h3>

          <p>
            These notes are intended for coordinator follow-up,
            not student messages.
          </p>

          {notes.map((item) => (
            <div
              className="application-history-item private-note"
              key={item.id}
            >
              <p>{item.note}</p>
              <small>{formatDate(item.createdAt)}</small>
            </div>
          ))}

          <form
            onSubmit={saveNote}
            className="application-message-form"
          >
            <textarea
              value={privateNote}
              onChange={(e) =>
                setPrivateNote(e.target.value)
              }
              placeholder="Add a private follow-up note..."
              required
            />

            <button
              className="page-button page-button-primary"
              disabled={savingNote || !privateNote.trim()}
            >
              {savingNote ? "Saving..." : "Save private note"}
            </button>
          </form>
        </div>
      </section>
    );
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <Link to="/" className="admin-logo">
          <img src="/images/interconnect-logo-trimmed.png" alt="InternConnect" />
        </Link>

        <p className="admin-menu-label">ADMIN MENU</p>

        {menu.map((item) => (
          <button
            key={item}
            className={`admin-menu-item ${
              tab === item ? "active" : ""
            }`}
            onClick={() => {
              setTab(item);
              closeForm();
              setMessage("");
              setSelectedAppId(null);
            }}
          >
            {item}
          </button>
        ))}

        <Link to="/" className="admin-back-link">
          ← Back to Website
        </Link>
      </aside>

      <main className="admin-main">
        <header className="admin-header">
          <div>
            <p>Administration / {tab}</p>
            <h1>{tab}</h1>
          </div>

          <div className="admin-profile">
            <span>AD</span>
            <div>
              <strong>Administrator</strong>
              <small>Platform Manager</small>
            </div>
          </div>
        </header>

        {message && (
          <p className="demo-notice" role="status">
            {message}
          </p>
        )}
        {catalogError && (
          <p className="demo-notice" role="alert">
            {catalogError}
          </p>
        )}

        {tab === "Overview" && (
          <>
            <section className="admin-welcome">
              <div>
                <p>WELCOME BACK</p>
                <h2>Manage InternConnect</h2>
                <span>
                  Manage internships, career opportunities and student applications.
                </span>
              </div>
            </section>

            <section className="admin-stats">
              {[
                {
                  label: "Internships",
                  value: allInternships.length,
                  icon: "💼",
                },
                {
                  label: "Students",
                  value: students.length,
                  icon: "🎓",
                },
                {
                  label: "Applications",
                  value: apps.length,
                  icon: "📄",
                },
              ].map((item) => (
                <article
                  className="admin-stat-card"
                  key={item.label}
                >
                  <p>{item.label}</p>
                  <h2>{item.value}</h2>
                </article>
              ))}
            </section>

            <section className="admin-content-card">
              <h2>Career Opportunities</h2>
              <p>
                {jobs.length} job vacancies currently listed.
              </p>

              <button
                className="page-button page-button-primary"
                onClick={() => setTab("Careers")}
              >
                Manage Career Opportunities
              </button>
            </section>
          </>
        )}

        {tab === "Companies" && (
          <section className="admin-content-card">
            <h2>Company Management</h2>
            {companies.length ? (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead><tr><th>Company</th><th>Email</th><th>Industry</th><th>Status</th><th>Actions</th></tr></thead>
                  <tbody>
                    {companies.map((company) => (
                      <tr key={company._id}>
                        <td>{company.name}<br /><small>{company.contactPersonName} · {company.contactNumber}</small></td>
                        <td>{company.email}</td>
                        <td>{company.industry}</td>
                        <td>{company.status}{company.rejectionReason ? ` — ${company.rejectionReason}` : ""}</td>
                        <td>
                          {company.status !== "approved" && <button type="button" className="page-button page-button-primary" disabled={Boolean(deletingCompanyId)} onClick={() => updateCompanyStatus(company._id, "approved")}>Approve</button>}
                          {company.status !== "rejected" && <button type="button" className="admin-delete-button" disabled={Boolean(deletingCompanyId)} onClick={() => updateCompanyStatus(company._id, "rejected")}>Reject</button>}
                          {company.status === "approved" && <button type="button" className="admin-delete-button" disabled={Boolean(deletingCompanyId)} onClick={() => updateCompanyStatus(company._id, "suspended")}>Suspend</button>}
                          {company.status === "rejected" && (
                            <button
                              type="button"
                              className="admin-delete-button"
                              disabled={Boolean(deletingCompanyId)}
                              onClick={() => deleteRejectedCompany(company)}
                            >
                              {deletingCompanyId === company._id
                                ? "Deleting..."
                                : "Delete"}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p>No companies registered yet.</p>}
          </section>
        )}

        {tab === "Internships" &&
          managedList(
            allInternships,
            "internship",
            "Internship Listings"
          )}

        {tab === "Careers" &&
          managedList(
            jobs,
            "job",
            "Careers"
          )}

        {tab === "Students" && (
          <section className="admin-content-card">
            <h2>Registered Students</h2>
            {studentsError && (
              <p className="demo-notice" role="alert">
                {studentsError}
              </p>
            )}

            {students.length ? (
              <div className="admin-table-wrapper">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Registered</th>
                    </tr>
                  </thead>

                  <tbody>
                    {students.map((student) => (
                      <tr key={student.id || student.email}>
                        <td>{student.name}</td>
                        <td>{student.email}</td>
                        <td>
                          {student.createdAt
                            ? new Date(
                                student.createdAt
                              ).toLocaleDateString()
                            : "Previously registered"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p>No students registered yet.</p>
            )}
          </section>
        )}

        {tab === "Internship Enquiry" && (
          <>
            <section className="admin-content-card">
              <h2>Internship Enquiry</h2>
              <p>
                Open an application to review details and manage
                communication.
              </p>

              {applicationsLoading ? (
                <p>Loading applications from MongoDB...</p>
              ) : applicationsError ? (
                <div className="admin-empty-state">
                  <h3>Unable to load applications</h3>
                  <p>{applicationsError}</p>

                  <button
                    type="button"
                    className="page-button page-button-primary"
                    onClick={() => {
                      setApplicationsLoading(true);
                      load();
                    }}
                  >
                    Try Again
                  </button>
                </div>
              ) : apps.length ? (
                <div className="admin-table-wrapper">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>Student</th>
                        <th>Opportunity</th>
                        <th>Company</th>
                        <th>Type</th>
                        <th>Status</th>
                        <th>Action</th>
                      </tr>
                    </thead>

                    <tbody>
                      {apps.map((app) => (
                        <tr key={app.id}>
                          <td>
                            {app.studentName || "Student"}
                            <br />
                            <small>{app.studentEmail}</small>
                          </td>

                          <td>
                            {app.internshipTitle ||
                              app.title ||
                              "Opportunity"}
                          </td>

                          <td>{app.company || "—"}</td>
                          <td>
                            {app.applicationType || "Internship"}
                          </td>
                          <td>{app.status || "Pending"}</td>

                          <td>
                            <button
                              type="button"
                              className="admin-edit-button"
                              onClick={() => setSelectedAppId(app.id)}
                            >
                              View Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p>No applications received yet.</p>
              )}
            </section>

            {renderApplicationDetails()}
          </>
        )}

        {tab === "Career Enquiry" && <CareerEnquiry />}
        {tab === "Support Enquiry" && <SupportEnquiries />}

        {tab === "Settings" && <SettingsPanel />}
      </main>
    </div>
  );
}

function SettingsPanel() {
  const [settings, setSettings] = useState({
    adminName: "Administrator",
    adminEmail: "",
    platformName: "InternConnect",
    contactEmail: "",
    announcement: "",
    notifications: true,
  });
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
 

  async function loadSettings() {
    try {
      const response = await apiFetch("http://localhost:5000/api/settings/admin");
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to load platform settings.");
      }
      setSettings((previous) => ({ ...previous, ...data }));
    } catch (error) {
      console.error("Platform settings loading error:", error);
      setNotice(error.message || "Unable to load platform settings.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSettings();
  }, []);

  async function saveProfile(event) {
    event.preventDefault();

    try {
      const response = await apiFetch(
        "http://localhost:5000/api/settings/admin",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            adminName: settings.adminName,
            adminEmail: settings.adminEmail,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to save profile preferences.");
      }
      setSettings((previous) => ({ ...previous, ...data.settings }));
      setNotice("Profile preferences saved.");
    } catch (error) {
      console.error("Save admin preferences error:", error);
      setNotice(error.message || "Unable to save profile preferences.");
    }
  }

  function savePassword(event) {
    event.preventDefault();

    setNotice(
    "Password change is a demo-only interface and is not saved."
    );
  }

  async function savePlatformPreferences(event) {
    event.preventDefault();
    try {
      const announcement = new FormData(event.currentTarget).get("announcement");
      const response = await apiFetch(
        "http://localhost:5000/api/settings/admin",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ announcement }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to save platform preferences.");
      }
      setSettings((previous) => ({ ...previous, ...data.settings }));
      setNotice("Platform announcement saved.");
      window.dispatchEvent(new Event("internconnect-update"));
    } catch (error) {
      console.error("Save platform announcement error:", error);
      setNotice(error.message || "Unable to save platform preferences.");
    }
  }

 
 

  return (
    <section className="admin-content-card">
      <h2>Settings</h2>
      <p>
        Manage administrator profile and platform preferences.
      </p>

      <form
        className="admin-internship-form"
        onSubmit={saveProfile}
      >
        <h3>Profile Settings</h3>

        <label>
          Admin name
          <input
            value={settings.adminName}
            onChange={(e) =>
              setSettings((previous) => ({
                ...previous,
                adminName: e.target.value,
              }))
            }
          />
        </label>

        <label>
          Admin email
          <input
            type="email"
            value={settings.adminEmail}
            onChange={(e) =>
              setSettings((previous) => ({
                ...previous,
                adminEmail: e.target.value,
              }))
            }
          />
        </label>

        <button className="page-button page-button-primary">
          Save Profile
        </button>
      </form>

      <form
        className="admin-internship-form"
        onSubmit={savePassword}
      >
        <h3>Change Password</h3>

        <label>
          Current password
          <input
            type="password"
            required
            minLength="8"
          />
        </label>

        <label>
          New password
          <input
            type="password"
            required
            minLength="8"
          />
        </label>

        <label>
          Confirm new password
          <input
            type="password"
            required
            minLength="8"
          />
        </label>

        <button className="page-button page-button-primary">
          Update Password
        </button>

        <small>
          This demo does not securely store or change passwords.
        </small>
      </form>

      <form
        className="admin-internship-form"
        onSubmit={savePlatformPreferences}
      >
        <h3>Platform Preferences</h3>

        <label>
          Homepage announcement
          <textarea
            name="announcement"
            value={settings.announcement}
            onChange={(event) =>
              setSettings((previous) => ({
                ...previous,
                announcement: event.target.value,
              }))
            }
          />
        </label>

        <button className="page-button page-button-primary">
          Save Preferences
        </button>
      </form>

     

      {loading && <p>Loading platform settings...</p>}

      {notice && (
        <p className="demo-notice" role="status">
          {notice}
        </p>
      )}
    </section>
  );
}
