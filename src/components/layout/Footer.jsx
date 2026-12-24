import "./Footer.css";
import { Link } from "react-router-dom";

const footerColumns = [
  {
    title: "Platform",
    label: "Platform links",
    links: [
      { label: "Browse internships", to: "/internships" },
      { label: "Career Opportunities", to: "/career-opportunities" },
    ],
  },
  {
    title: "Explore",
    label: "Student links",
    links: [
      { label: "Career Opportunities", to: "/career-opportunities" },
      { label: "Student dashboard", to: "/student-dashboard" },
      { label: "My profile", to: "/profile" },
    ],
  },
  {
    title: "Connect",
    label: "Account links",
    links: [
      { label: "Log in", to: "/student-login" },
      { label: "Create an account", to: "/student-register" },
      { label: "Back to top", to: "/#home" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-main">
          <div className="footer-brand-block">
            <Link className="footer-brand" to="/" aria-label="InterConnect home">
              <img src="/images/interconnect-logo-trimmed.png" alt="InterConnect" />
            </Link>
            <p className="footer-description">
              Helping students find internships and take the next step in their careers.
            </p>
          </div>

          {footerColumns.map((column) => (
            <div className="footer-link-column" key={column.title}>
              <h2>{column.title}</h2>
              <nav className="footer-navigation" aria-label={column.label}>
                {column.links.map((link) => (
                  <Link to={link.to} key={link.label}>
                    {link.label}
                  </Link>
                ))}
              </nav>
            </div>
          ))}
        </div>

        <div className="footer-bottom">
          <span>© {new Date().getFullYear()} InternConnect. All rights reserved.</span>
          <span>InternConnect</span>
        </div>
      </div>
    </footer>
  );
}
