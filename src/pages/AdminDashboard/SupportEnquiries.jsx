import { useEffect, useState } from "react";
import { API_BASE_URL, apiFetch } from "../../utils/api";

const API_URL = `${API_BASE_URL}/support/enquiries`;
const statuses = ["New", "In Progress", "Resolved"];

function formatDate(value) {
  if (!value) return "Not available";
  return new Date(value).toLocaleString();
}

export default function SupportEnquiries() {
  const [enquiries, setEnquiries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    let active = true;

    async function loadEnquiries() {
      try {
        setError("");
        const response = await apiFetch(`${API_URL}/admin`);
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.message || "Unable to load support enquiries.");
        }
        if (active) setEnquiries(Array.isArray(data) ? data : []);
      } catch (loadError) {
        console.error("Support enquiries loading error:", loadError);
        if (active) {
          setError(loadError.message || "Unable to load support enquiries.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadEnquiries();
    return () => {
      active = false;
    };
  }, []);

  async function updateStatus(id, status) {
    try {
      setSavingId(id);
      setError("");
      const response = await apiFetch(
        `${API_URL}/${encodeURIComponent(id)}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to update enquiry status.");
      }
      setEnquiries((previous) =>
        previous.map((enquiry) => (enquiry.id === id ? data : enquiry))
      );
    } catch (updateError) {
      console.error("Support enquiry status update error:", updateError);
      setError(updateError.message || "Unable to update enquiry status.");
    } finally {
      setSavingId("");
    }
  }

  return (
    <section className="admin-content-card">
      <h2>Support Enquiries</h2>
      <p>Review questions submitted through the contact support form.</p>

      {error && <p className="demo-notice" role="alert">{error}</p>}
      {loading ? (
        <p>Loading support enquiries...</p>
      ) : enquiries.length ? (
        <div className="admin-table-wrapper">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Submitted</th>
                <th>Visitor</th>
                <th>Subject and message</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.map((enquiry) => (
                <tr key={enquiry.id}>
                  <td>{formatDate(enquiry.createdAt)}</td>
                  <td>
                    <strong>{enquiry.name}</strong>
                    <br />
                    <a href={`mailto:${enquiry.email}`}>{enquiry.email}</a>
                  </td>
                  <td>
                    <strong>{enquiry.subject}</strong>
                    <p>{enquiry.message}</p>
                  </td>
                  <td>
                    <select
                      value={enquiry.status}
                      disabled={savingId === enquiry.id}
                      onChange={(event) =>
                        updateStatus(enquiry.id, event.target.value)
                      }
                      aria-label={`Status for enquiry from ${enquiry.name}`}
                    >
                      {statuses.map((status) => (
                        <option key={status} value={status}>
                          {status}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>No support enquiries have been submitted yet.</p>
      )}
    </section>
  );
}
