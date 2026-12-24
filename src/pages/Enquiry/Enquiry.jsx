
import { useState, useEffect } from "react";
import { API_BASE_URL, apiFetch } from "../../utils/api";
import "./Enquiry.css";

const API_URL = `${API_BASE_URL}/support/enquiries`;
const COMPANY = {
  email: "internconnect@gmail.com",
  phone: "+91 9876543210",
  address: "InternConnect, Chennai, Tamil Nadu, India",
};
const faqs = [
  {
    question: "How can I register as a student?",
    answer: "Visit the Student Register page and create your InternConnect account.",
  },
  {
    question: "How do I apply for an internship?",
    answer: "Log in, browse internships and select the opportunity you want to apply for.",
  },
  {
    question: "Are all internships paid?",
    answer: "Stipend details are displayed in each internship listing.",
  },
  {
    question: "How can I track my application status?",
    answer: "Visit your student dashboard to check your application status.",
  },
  {
    question: "Can I apply for multiple internships?",
    answer: "Yes, you can apply for multiple opportunities that match your interests and eligibility.",
  },
];

export default function Enquiry() {
  const [openFaq, setOpenFaq] = useState(null);
  const [query, setQuery] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
  if (window.location.hash === "#send-enquiry") {
    const timer = setTimeout(() => {
      document.getElementById("send-enquiry")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 200);

    return () => clearTimeout(timer);
  }
}, []);

  function handleChange(event) {
    setQuery({
      ...query,
      [event.target.name]: event.target.value,
    });
    setSubmitted(false);
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      setSubmitting(true);
      setError("");
      const response = await apiFetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: query.name.trim(),
          email: query.email.trim(),
          subject: query.subject.trim(),
          message: query.message.trim(),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.message || "Unable to submit your query.");
      }

      setSubmitted(true);
      setQuery({ name: "", email: "", subject: "", message: "" });
    } catch (submitError) {
      console.error("Support enquiry submission error:", submitError);
      setError(submitError.message || "Unable to submit your query.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="enquiry-page">
      <section className="enquiry-hero">
        <p className="enquiry-label">WE ARE HERE TO HELP</p>
        <h1>Get in Touch with InternConnect</h1>
        <p>
          Have questions about internships, applications or learning
          opportunities? We're here to help.
        </p>
      </section>

      <section className="enquiry-company">
        <div className="enquiry-company-about">
          <p className="enquiry-label">ABOUT US</p>
          <h2>InternConnect</h2>
          <p>
            InternConnect helps students discover internship opportunities,
            develop practical skills and take the next step towards their careers.
          </p>
        </div>

        <div className="enquiry-contact">
          <h2>Contact Information</h2>

          <div className="contact-detail">
            <h3>Email Address</h3>
            <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a>
          </div>

          <div className="contact-detail">
            <h3>Phone Number</h3>
            <a href={`tel:${COMPANY.phone}`}>{COMPANY.phone}</a>
          </div>

          <div className="contact-detail">
            <h3>Company Address</h3>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(COMPANY.address)}`}
              target="_blank"
              rel="noreferrer"
            >
              {COMPANY.address}
            </a>
          </div>
        </div>
      </section>

     <section id="send-enquiry" className="query-section">
        <div className="query-heading">
          <p className="enquiry-label">CONTACT SUPPORT</p>
          <h2>Send an Enquiry</h2>
          <p>Send us your questions and we'll be happy to help.</p>
        </div>

        <form className="query-form" onSubmit={handleSubmit}>
          <label htmlFor="query-name">Your Name</label>
          <input
            id="query-name"
            name="name"
            value={query.name}
            onChange={handleChange}
            placeholder="Enter your name"
            required
          />

          <label htmlFor="query-email">Email Address</label>
          <input
            id="query-email"
            type="email"
            name="email"
            value={query.email}
            onChange={handleChange}
            placeholder="Enter your email"
            required
          />

          <label htmlFor="query-subject">Subject</label>
          <input
            id="query-subject"
            name="subject"
            value={query.subject}
            onChange={handleChange}
            placeholder="What is your query about?"
            required
          />

          <label htmlFor="query-message">Your Query</label>
          <textarea
            id="query-message"
            name="message"
            value={query.message}
            onChange={handleChange}
            placeholder="Write your question here..."
            rows="5"
            required
          />

          <button
            type="submit"
            className="query-submit"
            disabled={submitting}
          >
            {submitting ? "Sending..." : "Send Enquiry"}
          </button>

          {error && (
            <p className="query-error" role="alert">
              {error}
            </p>
          )}

          {submitted && (
            <p className="query-success">
              Your query has been submitted. Our support team will get back to you.
            </p>
          )}
        </form>
      </section>

      <section className="enquiry-faq">
        <div className="enquiry-faq-heading">
          <p className="enquiry-label">HELP CENTER</p>
          <h2>Frequently Asked Questions</h2>
        </div>

        <div className="faq-list">
          {faqs.map((faq, index) => (
            <div className="faq-item" key={index}>
              <button
                className="faq-question"
                onClick={() =>
                  setOpenFaq(openFaq === index ? null : index)
                }
                aria-expanded={openFaq === index}
              >
                <span>{faq.question}</span>
                <span className="faq-toggle">
                  {openFaq === index ? "−" : "+"}
                </span>
              </button>

              {openFaq === index && (
                <div className="faq-answer">
                  <p>{faq.answer}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
