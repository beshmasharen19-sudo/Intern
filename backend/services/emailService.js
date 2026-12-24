const nodemailer = require("nodemailer");

async function sendApplicationDecisionEmail({
  to,
  applicantName,
  companyName,
  internshipTitle,
  status,
}) {
  const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } =
    process.env;
  const port = Number(SMTP_PORT || 587);

  if (
    !SMTP_HOST ||
    !SMTP_USER ||
    !SMTP_PASS ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("SMTP configuration is incomplete or invalid.");
  }

  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: SMTP_SECURE === "true",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });

  const decision = status === "Accepted" ? "approved" : "not selected";
  const from = process.env.SMTP_FROM || SMTP_USER;

  await transporter.sendMail({
    from,
    to,
    subject: `Update on your ${internshipTitle} application`,
    text: [
      `Hello ${applicantName || "applicant"},`,
      "",
      `${companyName || "The company"} has ${decision} your application for ${internshipTitle}.`,
      "",
      "Please sign in to InternConnect to view your application status.",
    ].join("\n"),
  });
}

module.exports = { sendApplicationDecisionEmail };
