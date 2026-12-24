
import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import "./Navbar.css";
import { getCurrentUser } from "../utils/internconnectStorage";

const links = [
  { label: "Home", to: "/" },
  { label: "About Us", to: "/about" },
  { label: "Internship", to: "/internships" },
  { label: "Careers", to: "/career-opportunities" },
];

export default function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [student, setStudent] = useState(getCurrentUser());

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    function updateUser() {
      setStudent(getCurrentUser());
    }

    window.addEventListener("internconnect-update", updateUser);
    window.addEventListener("storage", updateUser);

    return () => {
      window.removeEventListener("internconnect-update", updateUser);
      window.removeEventListener("storage", updateUser);
    };
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [location.pathname]);

  function closeMenu() {
    setMenuOpen(false);
    setProfileOpen(false);
  }

  function handleLogout() {
    localStorage.removeItem("internconnectUser");
    localStorage.removeItem("internconnectToken");
    window.dispatchEvent(new Event("internconnect-update"));
    setStudent(null);
    closeMenu();
    navigate("/");
  }

  // Admin dashboard has its own navigation
  if (location.pathname.startsWith("/admin")) {
    return null;
  }
  if (location.pathname.startsWith("/company-dashboard")) {
    return null;
  }

  return (
    <header className="site-header" id="home">
      <div className="navbar">

        {/* Logo */}
        <Link className="brand" to="/" aria-label="InternConnect home">
          <img
            className="brand-logo"
            src="/images/interconnect-logo-trimmed.png"
            alt="InternConnect"
          />
        </Link>

        {/* Mobile menu button */}
        <button
          className={`menu-toggle${menuOpen ? " is-open" : ""}`}
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="primary-navigation"
          onClick={() => setMenuOpen((previous) => !previous)}
        >
          <span />
          <span />
          <span />
        </button>

        {/* Navigation */}
        <nav
          className={`primary-navigation${menuOpen ? " is-open" : ""}`}
          id="primary-navigation"
          aria-label="Main navigation"
        >
          <div className="nav-links">
            {links.map((link) => (
              <Link
                className={`nav-link ${
                  location.pathname === link.to ? "active" : ""
                }`}
                to={link.to}
                key={link.label}
                onClick={closeMenu}
              >
                {link.label}
              </Link>
            ))}
          </div>

          <div className="nav-actions">

            {/* Always visible Get Started button */}
            <Link
              to="/enquiry"
              className="get-started-btn"
              onClick={closeMenu}
            >
              Get Started
            </Link>

            {/* Profile Icon */}
            <div className="profile-menu">
              <button
                type="button"
                className="profile-menu-button"
                aria-label="Open profile menu"
                aria-expanded={profileOpen}
                onClick={() => setProfileOpen((previous) => !previous)}
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="23"
                  height="23"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 21v-2a7 7 0 0 1 14 0v2" />
                </svg>
              </button>

              {profileOpen && (
                <div className="profile-dropdown">
                  {student ? (
                    <>
                      {student.role === "company" ? (
                        <Link to="/company-dashboard" onClick={closeMenu}>Company Dashboard</Link>
                      ) : student.role === "student" ? (
                        <>
                          <Link to="/student-dashboard" onClick={closeMenu}>Account</Link>
                          <Link to="/profile" onClick={closeMenu}>Profile</Link>
                        </>
                      ) : (
                        <Link to="/admin" onClick={closeMenu}>Admin Dashboard</Link>
                      )}

                      <button
                        type="button"
                        className="profile-logout"
                        onClick={handleLogout}
                      >
                        Log out
                      </button>
                    </>
                  ) : (
                    <>
                      <Link to="/student-login" onClick={closeMenu}>
                        Log in
                      </Link>

                      <Link to="/student-register" onClick={closeMenu}>
                        Register
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
