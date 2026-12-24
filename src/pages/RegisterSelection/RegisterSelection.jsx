
import { Link } from "react-router-dom";
import "./RegisterSelection.css";

export default function RegisterSelection() {
  return (
    <main className="register-selection-page">
      <section className="register-selection-container">
        <p className="page-eyebrow">InternConnect</p>
        <h1>Start Your Journey</h1>
        <p className="register-selection-intro">
          Create your student account and discover new opportunities.
        </p>

        <div className="register-role-cards">
          <article className="register-role-card">
            <div className="register-role-icon">🎓</div>
            <h2>Student Registration</h2>
            <p>
              Join InternConnect, discover internships and take
              the next step in your career.
            </p>
            <Link
              to="/student-register"
              className="register-role-button"
            >
              Create Student Account
            </Link>
          </article>
          <article className="register-role-card">
            <div className="register-role-icon">🏢</div>
            <h2>Company Registration</h2>
            <p>Register your organization and request approval to recruit interns.</p>
            <Link to="/company-register" className="register-role-button">Create Company Account</Link>
          </article>
        </div>

        <p className="register-login-link">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </section>
    </main>
  );
}
