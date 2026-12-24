
import "./About.css";

export default function About() {
  return (
    <main className="about-page">

      {/* HERO - KEEPING YOUR EXISTING DESIGN */}
      <section className="about-hero">
        <div className="about-container about-hero-layout">
          <div className="about-hero-content">
            <h1>
              Connecting Students
              <span>to Opportunities</span>
              <span>and Growth</span>
            </h1>
          </div>

          <div className="about-hero-image">
            <img
              src="/images/about-student-collaboration-crop.png"
              alt="Students collaborating on a technology project"
            />
          </div>
        </div>
      </section>

      {/* ABOUT INTERNCONNECT */}
      <section className="about-row about-intro about-container">
        <div className="about-image about-intro-image">
          <img
          src="/images/about-graduation-crop.png"
          alt="Graduate celebrating with a diploma"
          />
        </div>

        <div className="about-content">
          <span className="about-label">WHO WE ARE</span>
          <h2>About InternConnect</h2>
          <p>
            InternConnect is an internship and career development
            platform designed to bridge the gap between academic
            learning and professional experience.
          </p>
          <p>
            Students can explore internships, develop industry-relevant
            skills, access learning resources and prepare for their
            future careers through one connected platform.
          </p>
        </div>
      </section>

     {/* VISION & MISSION SECTION */}

<section className="vision-mission-section">
  <div className="vision-mission-container">

    <div className="vision-content">
      <span className="section-label">OUR VISION</span>
      <h2>Our Vision</h2>
      <p>
        To create a future where every student has equal access
        to quality learning, meaningful opportunities and the
        practical experience needed to build a successful career.
      </p>
    </div>

    <div className="mission-content">
      <span className="section-label">OUR MISSION</span>
      <h2>Our Mission</h2>
      <p>
        To connect students with internships, learning resources
        and career guidance that help them develop their skills,
        gain practical knowledge and become career-ready.
      </p>
    </div>

  </div>
</section>

    

      {/* EVERYTHING IN ONE PLATFORM */}
      <section className="about-row about-offers">
        <div className="about-container about-row-inner">

          <div className="about-image about-offers-image">
            <img
              src="/images/about-career-growth-crop.png"
              alt="Career growth represented by learning and achievement"
            />
          </div>

          <div className="about-content">
            <span className="about-label">WHAT WE OFFER</span>
            <h2>Everything in One Platform</h2>
            <p>
              A unified space designed to support students throughout
              their learning and career journey.
            </p>

            <div className="about-list">
              <div className="about-list-item">
                <h3>Internship Opportunities</h3>
                <p>
                  Explore opportunities across different domains
                  and gain practical experience.
                </p>
              </div>

              <div className="about-list-item">
                <h3>Career Guidance</h3>
                <p>
                  Find guidance and resources to strengthen your
                  professional skills.
                </p>
              </div>

              <div className="about-list-item">
                <h3>Industry Connections</h3>
                <p>
                  Discover organizations and connect with the
                  professional world.
                </p>
              </div>

              <div className="about-list-item">
                <h3>Career Development</h3>
                <p>
                  Build your profile, showcase your skills and
                  prepare for future opportunities.
                </p>
              </div>
            </div>
          </div>

        </div>
      </section>

     

    </main>
  );
}
