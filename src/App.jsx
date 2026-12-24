
import { useEffect } from "react";

import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

// Layout
import Navbar from "./Navbar/Navbar";
import Footer from "./components/layout/Footer";
import Review from "./pages/Review/Review";
// Main page
import LandingPage from "./Landing page/Landing_page";
import About from "./pages/About/About";
// Internship pages
import Internships from "./pages/Internships/Internships";
import InternshipDetails from "./pages/InternshipDetails/InternshipDetails";
import ApplyInternship from "./pages/InternshipDetails/ApplyInternship.jsx";
import Enquiry from "./pages/Enquiry/Enquiry";
// Student pages
import Login from "./pages/Login/Login";
import AdminLogin from "./pages/Login/AdminLogin";
import CompanyLogin from "./pages/Login/CompanyLogin";
import Register from "./pages/Register/Register";
import CompanyRegister from "./pages/Register/CompanyRegister";
import LoginSelection from "./pages/LoginSelection/LoginSelection";
import RegisterSelection from "./pages/RegisterSelection/RegisterSelection";
import EmployerDashboard from "./pages/EmployerDashboard/EmployerDashboard";
import StudentDashboard from "./pages/StudentDashboard/StudentDashboard";
import Profile from "./pages/Profile/Profile";
import EditInternship from "./pages/AdminDashboard/EditInternship";
// Admin pages
import AdminDashboard from "./pages/AdminDashboard/AdminDashboard";
import ApplicationDetails from "./pages/AdminDashboard/ApplicationDetails.jsx";

// Other pages
import CareerOpportunities from "./pages/CareerOpportunities/CareerOpportunities";
import CareerApplication from "./pages/CareerOpportunities/CareerApplication";
import NotFound from "./pages/NotFound/NotFound";

// Global styles
import "./styles/pages.css";
import { getCurrentUser } from "./utils/internconnectStorage";

function dashboardForRole(role) {
  if (role === "admin") return "/admin";
  if (role === "company") return "/company-dashboard";
  if (role === "student") return "/student-dashboard";
  return "/";
}

function AdminOnly({ children }) {
  const user = getCurrentUser();
  const token = localStorage.getItem("internconnectToken");

  if (!token || !user) {
    return <Navigate to="/admin-login" replace />;
  }

  if (user.role !== "admin") {
    return <Navigate to={dashboardForRole(user.role)} replace />;
  }

  return children;
}

function StudentOnly({ children }) {
  const user = getCurrentUser();
  const token = localStorage.getItem("internconnectToken");

  if (!token || !user) {
    return <Navigate to="/student-login" replace />;
  }

  if (user.role !== "student") {
    return <Navigate to={dashboardForRole(user.role)} replace />;
  }

  return children;
}

function CompanyOnly({ children }) {
  const user = getCurrentUser();
  const token = localStorage.getItem("internconnectToken");
  if (!token || !user) {
    return <Navigate to="/company-login" replace />;
  }
  if (user.role !== "company") {
    return <Navigate to={dashboardForRole(user.role)} replace />;
  }
  return children;
}

// Scroll to top when changing pages
function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      requestAnimationFrame(() => {
        document.getElementById(hash.slice(1))?.scrollIntoView({
          behavior: "smooth",
        });
      });
    } else {
      window.scrollTo({
        top: 0,
        behavior: "smooth",
      });
    }
  }, [pathname, hash]);

  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />

      <Navbar />

      <main>
        <Routes>
          {/* Home */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/about" element={<About />} />
          {/* Internships */}
          <Route path="/internships" element={<Internships />} />

          <Route
            path="/internships/:internshipId"
            element={<InternshipDetails />}
          />

          <Route
            path="/internships/:internshipId/apply"
            element={<ApplyInternship />}
          />

          {/* Career opportunities */}
          <Route
            path="/career-opportunities"
            element={<CareerOpportunities />}
          />
          <Route
  path="/career-application"
  element={<CareerApplication />}
/>
<Route
  path="/career-application/:jobId"
  element={<CareerApplication />}
/>
          {/* Student authentication */}
          <Route path="/login" element={<LoginSelection />} />
          <Route path="/register" element={<RegisterSelection />} />
          <Route path="/student-login" element={<Login />} />
          <Route path="/admin-login" element={<AdminLogin />} />
          <Route path="/company-login" element={<CompanyLogin />} />
          
          <Route path="/student-register" element={<Register />} />
          <Route path="/company-register" element={<CompanyRegister />} />
          <Route
            path="/company-dashboard"
            element={
              <CompanyOnly>
                <EmployerDashboard />
              </CompanyOnly>
            }
          />

          {/* Student dashboard */}
          <Route
            path="/student-dashboard"
            element={
              <StudentOnly>
                <StudentDashboard />
              </StudentOnly>
            }
          />

          <Route
            path="/profile"
            element={
              <StudentOnly>
                <Profile />
              </StudentOnly>
            }
          />
          <Route path="/review" element={<Review />} />
          {/* Admin */}
          <Route
            path="/admin"
            element={
              <AdminOnly>
                <AdminDashboard />
              </AdminOnly>
            }
          />
          <Route
  path="/admin/internships/edit/:id"
  element={
    <AdminOnly>
      <EditInternship />
    </AdminOnly>
  }
/>
          <Route path="/enquiry" element={<Enquiry />} />
          <Route
            path="/admin/applications/:applicationId"
            element={
              <AdminOnly>
                <ApplicationDetails />
              </AdminOnly>
            }
          />

          {/* 404 */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <Footer />
    </BrowserRouter>
  );
}
