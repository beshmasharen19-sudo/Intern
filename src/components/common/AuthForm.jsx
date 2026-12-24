
import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { API_BASE_URL } from "../../utils/api";

const API_URL = `${API_BASE_URL}/auth`;

export default function AuthForm({ mode }) {
  const isRegister = mode === "register";
  const isAdminLogin = mode === "admin-login";
  const isCompanyLogin = mode === "company-login";
  const isCompanyRegister = mode === "company-register";

  const location = useLocation();
  const navigate = useNavigate();
  const [message, setMessage] = useState(location.state?.message || "");
  const [loading, setLoading] = useState(false);
  
  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) return;

    setMessage("");
    setLoading(true);

    const formData = new FormData(event.currentTarget);

    const email = formData.get("email").trim().toLowerCase();
    const password = formData.get("password");

    const requestData = isRegister || isCompanyRegister
      ? {
          name: formData.get("name")?.trim(),
          email,
          password,
          ...(isCompanyRegister
            ? {
                contactNumber: formData.get("contactNumber")?.trim(),
                website: formData.get("website")?.trim(),
                description: formData.get("description")?.trim(),
                industry: formData.get("industry")?.trim(),
                address: formData.get("address")?.trim(),
                contactPersonName: formData.get("contactPersonName")?.trim(),
              }
            : {}),
        }
      : {
          email,
          password,
        };

    try {
      const response = await fetch(
        `${API_URL}/${isCompanyRegister ? "company/register" : isCompanyLogin ? "company/login" : isAdminLogin ? "admin/login" : isRegister ? "register" : "login"}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(requestData),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.message || "Something went wrong.");
        return;
      }

      if (isCompanyRegister) {
        if (!data.company || data.company.status !== "pending") {
          setMessage("Company registration could not be verified. Please contact support.");
          return;
        }

        navigate("/company-login", {
          replace: true,
          state: {
            message:
              data.message ||
              "Registration received. Your company is awaiting admin approval.",
          },
        });
        return;
      }

      if (
        !data.student ||
        (isAdminLogin && data.student.role !== "admin") ||
        (isCompanyLogin && data.student.role !== "company") ||
        (!isRegister && !isAdminLogin && !isCompanyLogin && data.student.role !== "student")
      ) {
        setMessage(
          isAdminLogin
            ? "This account is not an administrator."
            : isCompanyLogin
              ? "This account is not a company account."
              : "Please use the administrator sign-in page."
        );
        return;
      }

      // Store the authentication token
      localStorage.setItem("internconnectToken", data.token);

      // Keep the same user structure expected by the dashboard
      const student = {
        id: data.student.id,
        name: data.student.name,
        email: data.student.email,
        role: data.student.role,
        createdAt: new Date().toISOString(),
      };

      // Save the current logged-in student
      localStorage.setItem(
        "internconnectUser",
        JSON.stringify(student)
      );

      // Notify the existing application components
      window.dispatchEvent(new Event("internconnect-update"));

      setMessage(data.message);

      const requestedPath = location.state?.from;
      const redirectPath =
        student.role === "admin"
          ? "/admin"
          : student.role === "company"
            ? "/company-dashboard"
            : typeof requestedPath === "string" && requestedPath.startsWith("/")
              ? requestedPath
              : "/student-dashboard";

      navigate(redirectPath, { replace: true });
    } catch (error) {
      console.error("Authentication error:", error);

      setMessage(
        "Cannot connect to the server. Please check whether the backend is running."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="app-page auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="page-eyebrow">InternConnect</p>

        <h1 id="auth-title">
          {isCompanyRegister
            ? "Register your company"
            : isRegister
              ? "Create your account"
              : "Welcome back"}
        </h1>

        <p className="auth-intro">
          {isCompanyRegister
            ? "Submit company details for administrator approval."
            : isRegister
              ? "Create your student account and start exploring internship opportunities."
              : isAdminLogin
                ? "Log in to manage InternConnect."
                : isCompanyLogin
                  ? "Log in to manage approved internship listings."
                  : "Log in to continue to your student dashboard."}
        </p>

        <form className="page-form" onSubmit={handleSubmit}>
          {(isRegister || isCompanyRegister) && (
            <label>
              {isCompanyRegister ? "Company name" : "Full name"}
              <input
                autoComplete="name"
                name="name"
                placeholder={isCompanyRegister ? "Company name" : "Your name"}
                required
              />
            </label>
          )}

          {isCompanyRegister && (
            <>
              <label>
                Official email
                <input autoComplete="email" name="email" placeholder="company@example.com" required type="email" />
              </label>
              <label>
                Contact number
                <input name="contactNumber" placeholder="+91..." required />
              </label>
              <label>
                Website
                <input name="website" placeholder="https://company.com" type="url" />
              </label>
              <label>
                Industry
                <input name="industry" placeholder="Technology, Finance, Design..." required />
              </label>
              <label>
                Company address
                <input name="address" placeholder="Registered office address" required />
              </label>
              <label>
                Contact person name
                <input name="contactPersonName" placeholder="Recruitment contact" required />
              </label>
              <label>
                Company description
                <textarea name="description" placeholder="Briefly describe the company" />
              </label>
            </>
          )}

          {!isCompanyRegister && (
            <label>
              Email address
              <input
                autoComplete="email"
                name="email"
                placeholder="you@example.com"
                required
                type="email"
              />
            </label>
          )}

          <label>
            Password
            <input
              autoComplete={
                isRegister || isCompanyRegister ? "new-password" : "current-password"
              }
              minLength="8"
              name="password"
              placeholder="At least 8 characters"
              required
              type="password"
            />
          </label>

          <button
            className="page-button page-button-primary auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isCompanyRegister
                ? "Submit Company Registration"
                : isRegister
                  ? "Create Student Account"
                  : isAdminLogin
                    ? "Log in as Administrator"
                    : isCompanyLogin
                      ? "Log in as Company"
                      : "Log in"}
          </button>
        </form>

        <p className="auth-switch">
          {isCompanyRegister
            ? "Already registered?"
            : isCompanyLogin
              ? "New company?"
              : isAdminLogin
                ? "Student account?"
                : isRegister
                  ? "Already have an account?"
                  : "New to InternConnect?"}{" "}
          <Link
            to={
              isCompanyRegister
                ? "/company-login"
                : isCompanyLogin
                  ? "/company-register"
                  : isAdminLogin
                    ? "/student-login"
                    : isRegister
                      ? "/student-login"
                      : "/student-register"
            }
          >
            {isCompanyRegister
              ? "Company login"
              : isCompanyLogin
                ? "Register company"
                : isAdminLogin
                  ? "Student login"
                  : isRegister
                    ? "Log in"
                    : "Create an account"}
          </Link>
        </p>

        <p className="demo-notice" aria-live="polite">
          {message ||
            (isCompanyRegister
              ? "Company registrations require administrator approval."
              : isCompanyLogin
                ? "Only approved companies can sign in."
                : isAdminLogin
                  ? "Secure administrator authentication."
                  : "Secure student authentication.")}
        </p>
      </section>
    </main>
  );
}
