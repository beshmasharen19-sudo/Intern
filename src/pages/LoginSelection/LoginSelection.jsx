
import { Link } from "react-router-dom";
import "./LoginSelection.css";

export default function LoginSelection() {
  return (
    <main className="login-selection-page">
      <section className="login-selection-container">
        <p className="page-eyebrow">InternConnect</p>
        <h1>Welcome Back!</h1>
        <p className="login-selection-intro">
          Log in to explore and manage your internship journey.
        </p>

        <div className="login-role-cards">
          <article className="login-role-card">
            <div className="login-role-icon">🎓</div>
            <h2>Student Login</h2>
            <p>
              Access your account, explore internships and track
              your applications.
            </p>
            <Link to="/student-login" className="role-login-button">
              Continue as Student
            </Link>
          </article>
          <article className="login-role-card">
            <div className="login-role-icon">🏢</div>
            <h2>Company Login</h2>
            <p>Post internships and manage applications after approval.</p>
            <Link to="/company-login" className="role-login-button">Continue as Company</Link>
          </article>
          <article className="login-role-card">
            <div className="login-role-icon">🛡️</div>
            <h2>Admin Login</h2>
            <p>Review companies, approve internships and manage InternConnect.</p>
            <Link to="/admin-login" className="role-login-button">Continue as Admin</Link>
          </article>
        </div>
      </section>
    </main>
  );
}
