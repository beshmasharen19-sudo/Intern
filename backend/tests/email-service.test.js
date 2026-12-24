const assert = require("node:assert/strict");
const { test } = require("node:test");
const nodemailer = require("nodemailer");
const {
  sendApplicantEmail,
  sendApplicationDecisionEmail,
} = require("../services/emailService");

test("applicant and decision emails share SMTP settings and configured sender", async () => {
  const envKeys = [
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_SECURE",
    "SMTP_USER",
    "SMTP_PASS",
    "SMTP_FROM",
  ];
  const previousEnv = Object.fromEntries(
    envKeys.map((key) => [key, process.env[key]])
  );
  const originalCreateTransport = nodemailer.createTransport;
  const originalConsoleError = console.error;
  const transportOptions = [];
  const sentMessages = [];
  let failDelivery = false;

  process.env.SMTP_HOST = "smtp.gmail.com";
  process.env.SMTP_PORT = "587";
  process.env.SMTP_SECURE = "false";
  process.env.SMTP_USER = "smtp-user@example.com";
  process.env.SMTP_PASS = "test-app-password";
  process.env.SMTP_FROM = "configured-sender@example.com";
  nodemailer.createTransport = (options) => {
    transportOptions.push(options);
    return {
      sendMail: async (mail) => {
        sentMessages.push(mail);
        if (failDelivery) throw new Error("SMTP server unavailable");
      },
    };
  };

  try {
    const applicantResult = await sendApplicantEmail({
      to: "student@example.com",
      subject: "Application follow-up",
      message: "Please contact us about your application.",
      companyName: "Example Company",
      companyEmail: "company@example.com",
    });
    assert.deepEqual(applicantResult, { success: true });
    assert.equal(sentMessages[0].from, "configured-sender@example.com");
    assert.equal(sentMessages[0].to, "student@example.com");
    assert.equal(sentMessages[0].replyTo, "company@example.com");
    assert.match(sentMessages[0].text, /Example Company/);
    assert.match(sentMessages[0].text, /Please contact us/);

    await sendApplicationDecisionEmail({
      to: "student@example.com",
      applicantName: "Student",
      companyName: "Example Company",
      internshipTitle: "Developer Intern",
      status: "Accepted",
    });
    assert.equal(sentMessages[1].from, "configured-sender@example.com");
    assert.match(sentMessages[1].subject, /Developer Intern/);

    assert.deepEqual(transportOptions[0], {
      host: "smtp.gmail.com",
      port: 587,
      secure: false,
      auth: {
        user: "smtp-user@example.com",
        pass: "test-app-password",
      },
    });

    failDelivery = true;
    console.error = () => {};
    const failedResult = await sendApplicantEmail({
      to: "student@example.com",
      subject: "Application follow-up",
      message: "Please contact us about your application.",
      companyName: "Example Company",
      companyEmail: "company@example.com",
    });
    assert.equal(failedResult.success, false);
    assert.match(failedResult.message, /could not be sent/i);
    assert.doesNotMatch(failedResult.message, /SMTP_PASS|password/i);
  } finally {
    nodemailer.createTransport = originalCreateTransport;
    console.error = originalConsoleError;
    for (const key of envKeys) {
      if (previousEnv[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previousEnv[key];
      }
    }
  }
});
