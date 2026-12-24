
import { useEffect, useState } from "react";
import { getCurrentUser } from "../../utils/internconnectStorage";
import { API_BASE_URL, apiFetch } from "../../utils/api";
import "./Profile.css";

const API_URL = `${API_BASE_URL}/students/me`;
const profileFields = [
  "name",
  "email",
  "phone",
  "location",
  "college",
  "degree",
  "department",
  "graduationYear",
  "about",
  "skills",
  "preferredDomain",
  "workMode",
  "github",
  "linkedin",
  "portfolio",
];

function profileFormData(student) {
  return Object.fromEntries(
    profileFields.map((field) => [field, student?.[field] || ""])
  );
}

export default function Profile() {
  const student = getCurrentUser();

  const [formData, setFormData] = useState(() => profileFormData(student));
  const [savedProfile, setSavedProfile] = useState(null);

  const [editing, setEditing] = useState(true);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      try {
        const response = await apiFetch(API_URL);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Unable to load your profile.");
        }
        if (active) {
          setSavedProfile(data);
          setFormData(profileFormData(data));
        }
      } catch (error) {
        console.error("Student profile loading error:", error);
        if (active) {
          setMessage(error.message || "Unable to load your profile.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    if (student?.role === "student") loadProfile();
    else setLoading(false);

    return () => {
      active = false;
    };
  }, []);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));
  }
async function importSavedProfile() {
  const currentUser = getCurrentUser();

  const legacyProfile = Object.fromEntries(
    profileFields
      .filter(
        (field) =>
          typeof currentUser?.[field] === "string" &&
          currentUser[field].trim()
      )
      .map((field) => [field, currentUser[field]])
  );

  if (Object.keys(legacyProfile).length === 0) {
    setMessage("No saved browser profile details were found to import.");
    return;
  }

  try {
    setImporting(true);
    setMessage("");

    const response = await apiFetch(`${API_URL}/import`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(legacyProfile),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.message || "Unable to import saved profile details."
      );
    }

    setSavedProfile(data.student);
    setFormData(profileFormData(data.student));

    setMessage(
      data.imported
        ? "Saved browser profile details were imported without replacing MongoDB values."
        : data.message
    );
  } catch (error) {
    console.error("Import saved student profile error:", error);
    setMessage(
      error.message || "Unable to import saved profile details."
    );
  } finally {
    setImporting(false);
  }
}
  async function handleSubmit(event) {
  event.preventDefault();

    try {
      const response = await apiFetch(API_URL, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to update your profile.");
      }

      const updatedProfile = data.student;
      const cachedUser = getCurrentUser();
      localStorage.setItem(
        "internconnectUser",
        JSON.stringify({
          ...cachedUser,
          id:
            updatedProfile.id ||
            updatedProfile._id ||
            cachedUser?.id ||
            student.id,
          name: updatedProfile.name,
          email: updatedProfile.email,
          role: updatedProfile.role,
          createdAt: updatedProfile.createdAt,
        })
      );
      setSavedProfile(updatedProfile);
      setFormData(profileFormData(updatedProfile));
      window.dispatchEvent(new Event("internconnect-update"));
      setEditing(false);
      setMessage("Your profile has been updated successfully!");
    } catch (error) {
      console.error("Student profile update error:", error);
      setMessage(error.message || "Unable to update your profile.");
    }
  }

  function handleCancel() {
    setFormData(profileFormData(savedProfile));

    setEditing(false);
    setMessage("");
  }

  const fields = [
    { label: "Full Name", name: "name", type: "text" },
    { label: "Phone Number", name: "phone", type: "tel" },
    { label: "Location", name: "location", type: "text" },
    { label: "College Name", name: "college", type: "text" },
    { label: "Degree", name: "degree", type: "text" },
    { label: "Department", name: "department", type: "text" },
    { label: "Graduation Year", name: "graduationYear", type: "number" },
  ];

  if (!student) {
    return (
      <main className="app-page">
        <div className="page-container">
          <h1>Student Profile</h1>
          <p>Please log in to view your profile.</p>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="app-page">
        <div className="page-container">
          <p>Loading your profile...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="app-page">
      <div className="page-container profile-layout">

        <header className="page-heading">
          <p className="page-eyebrow">INTERNCONNECT · STUDENT</p>
          <h1>Student Profile</h1>
          <p>Manage your personal information and internship preferences.</p>
        </header>

        <form className="page-panel profile-form" onSubmit={handleSubmit}>

          <div className="profile-top">
            <div className="profile-avatar">
              {formData.name?.charAt(0).toUpperCase() || "S"}
            </div>

            <div className="profile-top-info">
              <h2>{formData.name || "Your Name"}</h2>
              <p>{formData.email}</p>
              <span>Student Account</span>
            </div>

            {!editing && (
              <button
                type="button"
                className="page-button page-button-primary"
                onClick={() => {
                  setEditing(true);
                  setMessage("");
                }}
              >
                Edit Profile
              </button>
            )}
          </div>

          <div className="profile-section">
            <h2>Personal Information</h2>
            <div className="profile-fields">
              {fields.slice(0, 3).map((field) => (
                <label key={field.name}>
                  {field.label}
                  <input
                    type={field.type}
                    name={field.name}
                    value={formData[field.name]}
                    onChange={handleChange}
                    disabled={!editing}
                  />
                </label>
              ))}

              <label>
                Email Address
                <input
                  type="email"
                  value={formData.email}
                  disabled
                />
              </label>
            </div>
          </div>

          <button
            type="button"
            className="page-button page-button-secondary"
            onClick={importSavedProfile}
            disabled={importing}
          >
            {importing ? "Importing saved profile..." : "Import saved browser profile"}
          </button>

          <div className="profile-section">
            <h2>Education Details</h2>
            <div className="profile-fields">
              {fields.slice(3).map((field) => (
                <label key={field.name}>
                  {field.label}
                  <input
                    type={field.type}
                    name={field.name}
                    value={formData[field.name]}
                    onChange={handleChange}
                    disabled={!editing}
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="profile-section">
            <h2>About Me</h2>
            <label>
              Introduce yourself
              <textarea
                name="about"
                rows="4"
                placeholder="Write a short introduction about yourself..."
                value={formData.about}
                onChange={handleChange}
                disabled={!editing}
              />
            </label>
          </div>

          <div className="profile-section">
            <h2>Skills & Interests</h2>
            <label>
              Your Skills
              <textarea
                name="skills"
                rows="3"
                placeholder="Example: HTML, CSS, JavaScript, React, Java"
                value={formData.skills}
                onChange={handleChange}
                disabled={!editing}
              />
            </label>

            <div className="profile-fields">
              <label>
                Preferred Internship Domain
                <input
                  name="preferredDomain"
                  placeholder="Example: Full Stack Development"
                  value={formData.preferredDomain}
                  onChange={handleChange}
                  disabled={!editing}
                />
              </label>

              <label>
                Preferred Work Mode
                <select
                  name="workMode"
                  value={formData.workMode}
                  onChange={handleChange}
                  disabled={!editing}
                >
                  <option value="">Select work mode</option>
                  <option value="Remote">Remote</option>
                  <option value="On-site">On-site</option>
                  <option value="Hybrid">Hybrid</option>
                  <option value="Any">Any</option>
                </select>
              </label>
            </div>
          </div>

          <div className="profile-section">
            <h2>Social & Portfolio Links</h2>
            <div className="profile-fields">
              {[
                { label: "GitHub Profile", name: "github" },
                { label: "LinkedIn Profile", name: "linkedin" },
                { label: "Portfolio Website", name: "portfolio" },
              ].map((field) => (
                <label key={field.name}>
                  {field.label}
                  <input
                    type="url"
                    name={field.name}
                    placeholder="https://"
                    value={formData[field.name]}
                    onChange={handleChange}
                    disabled={!editing}
                  />
                </label>
              ))}
            </div>
          </div>

          {editing && (
            <div className="profile-actions">
              <button
                className="page-button page-button-primary"
                type="submit"
                disabled={loading}
              >
                Save Changes
              </button>

              <button
                className="page-button"
                type="button"
                onClick={handleCancel}
              >
                Cancel
              </button>
            </div>
          )}

          <p className="demo-notice" aria-live="polite">
            {message}
          </p>

        </form>
      </div>
    </main>
  );
}
