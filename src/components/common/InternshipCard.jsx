
import { Link } from "react-router-dom";
import "./InternshipCard.css";

export default function InternshipCard({ internship }) {
  const skills = Array.isArray(internship.tags) ? internship.tags : [];

  return (
    <article className="listing-card">
      <div className="listing-card-heading">
        <span className="listing-category">{internship.category || "Internship"}</span>
        <span className="listing-mode">{internship.mode || "Work mode not specified"}</span>
      </div>

      <p className="listing-company">{internship.company || "Company not specified"}</p>

      <h2>{internship.title}</h2>

      <p className="listing-description">
        {internship.description}
      </p>

      <div className="listing-tags">
        <span><strong>Location</strong>{internship.location || "Not specified"}</span>
        <span><strong>Duration</strong>{internship.duration || "Not specified"}</span>
      </div>

      {skills.length > 0 && (
        <div className="listing-skills" aria-label="Required skills">
          <span className="listing-skills-label">Skills</span>
          <div className="listing-skill-tags">
            {skills.slice(0, 5).map((skill, index) => (
              <span key={`${skill}-${index}`}>{skill}</span>
            ))}
          </div>
        </div>
      )}

      <div className="listing-card-bottom">
        <span className="listing-stipend">
          Monthly stipend <strong>{internship.stipend || "Not specified"}</strong>
        </span>

        <div className="listing-actions">
          <Link
            className="listing-details-link"
            to={`/internships/${internship.id}`}
          >
            View details
          </Link>
          <Link
            className="listing-apply-link"
            to={`/internships/${internship.id}/apply`}
          >
            Apply now
          </Link>
        </div>
      </div>
    </article>
  );
}
