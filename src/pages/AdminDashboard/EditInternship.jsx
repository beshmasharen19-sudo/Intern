
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { API_BASE_URL, apiFetch } from "../../utils/api";
import "./AdminDashboard.css";

const API_URL = `${API_BASE_URL}/internships`;

export default function EditInternship() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [internship, setInternship] = useState(null);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    async function loadInternship() {
      try {
        setLoading(true);
        const response = await apiFetch(`${API_URL}/admin`);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load internships.");
        }

        if (active) {
          setInternship(
            (Array.isArray(data) ? data : []).find(
              (item) => item.id === id
            ) || null
          );
        }
      } catch (error) {
        if (active) {
          console.error("Load internship error:", error);
          setMessage(error.message || "Unable to load internship.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadInternship();

    return () => {
      active = false;
    };
  }, [id]);

  function handleChange(event) {
    const { name, value } = event.target;

    setInternship((previous) => ({
      ...previous,
      [name]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const company = internship.company.trim();

    const updatedData = {
      ...internship,
      company,
      title: internship.title.trim(),
      initials: company
        .split(" ")
        .map((word) => word[0])
        .join("")
        .slice(0, 2)
        .toUpperCase(),
      stipend: internship.stipend || "",
      tags: Array.isArray(internship.tags)
        ? internship.tags
        : internship.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
      requirements: Array.isArray(internship.requirements)
        ? internship.requirements
        : internship.requirements.split("\n").filter(Boolean),
    };

    try {
      const response = await apiFetch(
        `${API_URL}/${encodeURIComponent(id)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(updatedData),
        }
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update internship.");
      }

      setMessage("Internship updated successfully!");
      setTimeout(() => navigate("/admin"), 700);
    } catch (error) {
      console.error("Update internship error:", error);
      setMessage(error.message || "Unable to update internship.");
    }
  }

  if (loading) {
    return (
      <section className="admin-content-card">
        <p>Loading internship...</p>
      </section>
    );
  }

  if (!internship) {
    return (
      <section className="admin-content-card">
        <h2>Internship not found</h2>
        {message && <p className="demo-notice" role="alert">{message}</p>}
        <button
          className="page-button page-button-primary"
          onClick={() => navigate("/admin")}
        >
          Back to Admin Dashboard
        </button>
      </section>
    );
  }

  return (
    <div className="admin-layout">
      <main className="admin-main">
        <header className="admin-header">
          <div>
            <p>Administration / Internships / Edit</p>
            <h1>Edit Internship</h1>
          </div>
        </header>

        <section className="admin-content-card">
          <h2>Update Internship Details</h2>
          <p>Make changes to the internship listing below.</p>

          <form
            className="admin-internship-form"
            onSubmit={handleSubmit}
          >
            <div className="admin-form-grid">
              <label>
                Company
                <input
                  name="company"
                  value={internship.company || ""}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Internship title
                <input
                  name="title"
                  value={internship.title || ""}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Location
                <input
                  name="location"
                  value={internship.location || ""}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Duration
                <input
                  name="duration"
                  value={internship.duration || ""}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Work mode
                <select
                  name="mode"
                  value={internship.mode || "Hybrid"}
                  onChange={handleChange}
                >
                  <option>Remote</option>
                  <option>Hybrid</option>
                  <option>On-site</option>
                </select>
              </label>

              <label>
                Stipend
                <input
                  name="stipend"
                  value={internship.stipend || ""}
                  onChange={handleChange}
                />
              </label>

              <label>
                Category
                <input
                  name="category"
                  value={internship.category || ""}
                  onChange={handleChange}
                />
              </label>

              <label>
                Tags (comma separated)
                <input
                  name="tags"
                  value={
                    Array.isArray(internship.tags)
                      ? internship.tags.join(", ")
                      : internship.tags || ""
                  }
                  onChange={handleChange}
                />
              </label>

              <label>
                Description
                <textarea
                  name="description"
                  value={internship.description || ""}
                  onChange={handleChange}
                  required
                />
              </label>

              <label>
                Requirements (one per line)
                <textarea
                  name="requirements"
                  value={
                    Array.isArray(internship.requirements)
                      ? internship.requirements.join("\n")
                      : internship.requirements || ""
                  }
                  onChange={handleChange}
                />
              </label>
            </div>

            {message && (
              <p className="demo-notice">{message}</p>
            )}

            <div className="admin-form-actions">
              <button
                className="page-button page-button-primary"
                type="submit"
              >
                Save Changes
              </button>

              <button
                className="admin-delete-button"
                type="button"
                onClick={() => navigate("/admin")}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
}
