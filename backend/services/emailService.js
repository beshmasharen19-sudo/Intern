const nodemailer = require("nodemailer");

function createTransporter() {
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

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: SMTP_SECURE === "true",
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

function getSenderAddress() {
  return process.env.SMTP_FROM || process.env.SMTP_USER;
}

async function sendApplicationDecisionEmail({
  to,
  applicantName,
  companyName,
  internshipTitle,
  status,
}) {
  const decision = status === "Accepted" ? "approved" : "not selected";

  await createTransporter().sendMail({
    from: getSenderAddress(),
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

async function sendApplicantEmail({
  to,
  subject,
  message,
  companyName,
  companyEmail,
}) {
  try {
    await createTransporter().sendMail({
      from: getSenderAddress(),
      to,
      replyTo: companyEmail,
      subject,
      text: `Message from ${companyName || "InternConnect Company"}:\n\n${message}`,
    });

    return { success: true };
  } catch (error) {
    console.error("Applicant email sending error:", error);
    return {
      success: false,
      message:
        "The email could not be sent. Check the email server configuration and try again.",
    };
  }
}

module.exports = { sendApplicationDecisionEmail, sendApplicantEmail };
