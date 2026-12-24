
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import InternshipCard from "../../components/common/InternshipCard";
import { API_BASE_URL, apiFetch } from "../../utils/api";
import "./Internships.css";

const API_URL = `${API_BASE_URL}/internships`;

export default function Internships() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [internships, setInternships] = useState([]);
  const [loadError, setLoadError] = useState("");

  const searchQuery = searchParams.get("search") || "";
  const category = searchParams.get("category") || "";
  const company = searchParams.get("company") || "";
  const normalizedSearch = search.trim().toLowerCase();
  const companies = [...new Set(
    internships.map((internship) => internship.company).filter(Boolean)
  )].sort((first, second) => first.localeCompare(second));

  useEffect(() => {
    let active = true;

    async function loadInternships() {
      try {
        setLoadError("");
        const response = await apiFetch(API_URL);
        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load internships.");
        }

        if (active) setInternships(Array.isArray(data) ? data : []);
      } catch (error) {
        console.error("Load internships error:", error);
        if (active) {
          setLoadError(error.message || "Unable to load internships.");
          setInternships([]);
        }
      }
    }

    loadInternships();

    window.addEventListener("internconnect-update", loadInternships);
    window.addEventListener("storage", loadInternships);

    return () => {
      active = false;
      window.removeEventListener("internconnect-update", loadInternships);
      window.removeEventListener("storage", loadInternships);
    };
  }, []);

  useEffect(() => {
    setSearch(searchQuery);
  }, [searchQuery]);

  const allInternships = internships;
  const filteredInternships = allInternships.filter((internship) => {
    const matchesSearch =
      !normalizedSearch ||
      [
        internship.title,
        internship.company,
        internship.location,
        internship.category,
        ...(internship.tags || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(normalizedSearch);

    const matchesCategory =
      !category || internship.categoryKey === category;

    const matchesCompany =
      !company || internship.company === company;

    return matchesSearch && matchesCategory && matchesCompany;
  });

  function handleSearch(event) {
    event.preventDefault();

    const params = new URLSearchParams(searchParams);

    if (search.trim()) {
      params.set("search", search.trim());
    } else {
      params.delete("search");
    }

    setSearchParams(params);
  }

  function handleCategoryChange(event) {
    const params = new URLSearchParams(searchParams);

    if (event.target.value) {
      params.set("category", event.target.value);
    } else {
      params.delete("category");
    }

    setSearchParams(params);
  }

  function handleCompanyChange(event) {
    const params = new URLSearchParams(searchParams);

    if (event.target.value) {
      params.set("company", event.target.value);
    } else {
      params.delete("company");
    }

    setSearchParams(params);
  }

  return (
    <main className="app-page">
      <div className="page-container">
    <header className="page-heading">
  <p className="page-eyebrow">EXPLORE OPPORTUNITIES</p>
  <h1>Internships</h1>
</header>
        <form
          className="listing-filters"
          role="search"
          onSubmit={handleSearch}
        >
          <label className="filter-search">
            <span className="sr-only">Search internship listings</span>
            <input
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search title, skill, or location"
              value={search}
            />
          </label>

          <label>
            <span className="sr-only">Filter by category</span>
            <select
              onChange={handleCategoryChange}
              value={category}
            >
              <option value="">All categories</option>
              <option value="engineering">Engineering & technology</option>
              <option value="design">Design & product</option>
              <option value="business">Business & marketing</option>
              <option value="analytics">Finance & analytics</option>
            </select>
          </label>

          <label>
            <span className="sr-only">Filter by company</span>
            <select onChange={handleCompanyChange} value={company}>
              <option value="">All companies</option>
              {companies.map((companyName) => (
                <option key={companyName} value={companyName}>
                  {companyName}
                </option>
              ))}
            </select>
          </label>

          <button
            className="page-button page-button-primary"
            type="submit"
          >
            Search
          </button>
        </form>

        <div className="results-heading">
          <h2>{filteredInternships.length} internships available</h2>
          <span>Explore opportunities matched to your interests and skills.</span>
        </div>

        {loadError && (
          <p className="demo-notice" role="alert">
            {loadError}
          </p>
        )}

        {filteredInternships.length ? (
          <div className="listing-grid">
            {filteredInternships.map((internship) => (
              <InternshipCard
                internship={internship}
                key={internship.id}
              />
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h2>No matching internships</h2>
            <p>Try a different search, company, or category filter.</p>

            <button
              className="page-button page-button-secondary"
              onClick={() => {
                setSearch("");
                setSearchParams({});
              }}
              type="button"
            >
              Clear filters
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
