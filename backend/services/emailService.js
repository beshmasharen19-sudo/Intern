const { randomUUID } = require("crypto");
const { google } = require("googleapis");

const GMAIL_REQUEST_TIMEOUT_MS = 15000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function createGmailClient() {
  const {
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET,
    GOOGLE_REFRESH_TOKEN,
    GOOGLE_EMAIL,
  } = process.env;

  if (
    !GOOGLE_CLIENT_ID ||
    !GOOGLE_CLIENT_SECRET ||
    !GOOGLE_REFRESH_TOKEN ||
    !GOOGLE_EMAIL
  ) {
    throw new Error("Gmail API OAuth2 configuration is incomplete.");
  }

  const auth = new google.auth.OAuth2(
    GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET
  );
  auth.setCredentials({ refresh_token: GOOGLE_REFRESH_TOKEN });

  return {
    gmail: google.gmail({ version: "v1", auth }),
    sender: GOOGLE_EMAIL,
  };
}

function validateMailbox(address, name) {
  if (
    typeof address !== "string" ||
    /[\r\n]/.test(address) ||
    !EMAIL_PATTERN.test(address.trim())
  ) {
    throw new Error(`Invalid ${name} email address.`);
  }

  return address.trim();
}

function encodeHeader(value) {
  const normalized = String(value).replace(/[\r\n]+/g, " ").trim();
  return `=?UTF-8?B?${Buffer.from(normalized, "utf8").toString("base64")}?=`;
}

function encodeMimeBody(value) {
  return Buffer.from(value, "utf8")
    .toString("base64")
    .match(/.{1,76}/g)
    ?.join("\r\n") || "";
}

function buildRawMessage({ from, to, replyTo, subject, text, html }) {
  const headers = [
    `From: ${validateMailbox(from, "sender")}`,
    `To: ${validateMailbox(to, "recipient")}`,
    `Subject: ${encodeHeader(subject)}`,
    "MIME-Version: 1.0",
  ];

  if (replyTo) {
    headers.push(`Reply-To: ${validateMailbox(replyTo, "reply-to")}`);
  }

  if (typeof text !== "string" && typeof html !== "string") {
    throw new Error("An email message body is required.");
  }

  let body;
  if (typeof text === "string" && typeof html === "string") {
    const boundary = `=_InternConnect_${randomUUID()}`;
    headers.push(`Content-Type: multipart/alternative; boundary="${boundary}"`);
    body = [
      `--${boundary}`,
      'Content-Type: text/plain; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      encodeMimeBody(text),
      `--${boundary}`,
      'Content-Type: text/html; charset="UTF-8"',
      "Content-Transfer-Encoding: base64",
      "",
      encodeMimeBody(html),
      `--${boundary}--`,
    ].join("\r\n");
  } else if (typeof html === "string") {
    headers.push('Content-Type: text/html; charset="UTF-8"');
    headers.push("Content-Transfer-Encoding: base64");
    body = encodeMimeBody(html);
  } else {
    headers.push('Content-Type: text/plain; charset="UTF-8"');
    headers.push("Content-Transfer-Encoding: base64");
    body = encodeMimeBody(text);
  }

  return Buffer.from([...headers, "", body].join("\r\n"), "utf8").toString(
    "base64url"
  );
}

function withTimeout(promise, timeoutMs) {
  let timeout;
  const timeoutPromise = new Promise((resolve, reject) => {
    timeout = setTimeout(
      () => reject(new Error("Gmail API request timed out.")),
      timeoutMs
    );
  });

  return Promise.race([promise, timeoutPromise]).finally(() =>
    clearTimeout(timeout)
  );
}

function logGmailFailure(context, error) {
  const status = Number(error?.response?.status);
  const statusDetails =
    Number.isInteger(status) && status > 0 ? ` (HTTP ${status})` : "";
  console.error(`${context}: Gmail API request failed${statusDetails}.`);
}

async function sendGmailMessage({ to, subject, text, html, replyTo }) {
  const { gmail, sender } = createGmailClient();
  const raw = buildRawMessage({
    from: sender,
    to,
    replyTo,
    subject,
    text,
    html,
  });

  await withTimeout(
    gmail.users.messages.send({
      userId: "me",
      requestBody: { raw },
      timeout: GMAIL_REQUEST_TIMEOUT_MS,
    }),
    GMAIL_REQUEST_TIMEOUT_MS
  );
}

async function sendApplicationDecisionEmail({
  to,
  applicantName,
  companyName,
  internshipTitle,
  status,
}) {
  const decision = status === "Accepted" ? "approved" : "not selected";
  const text = [
    `Hello ${applicantName || "applicant"},`,
    "",
    `${companyName || "The company"} has ${decision} your application for ${internshipTitle}.`,
    "",
    "Please sign in to InternConnect to view your application status.",
  ].join("\n");

  try {
    await sendGmailMessage({
      to,
      subject: `Update on your ${internshipTitle} application`,
      text,
    });
  } catch (error) {
    logGmailFailure("Application decision email", error);
    throw new Error("Gmail API email delivery failed.");
  }
}

async function sendApplicantEmail({
  to,
  subject,
  message,
  html,
  companyName,
  companyEmail,
}) {
  const text =
    typeof message === "string"
      ? `Message from ${companyName || "InternConnect Company"}:\n\n${message}`
      : undefined;

  try {
    await sendGmailMessage({
      to,
      subject,
      text,
      html,
      replyTo: companyEmail,
    });
    return { success: true };
  } catch (error) {
    logGmailFailure("Applicant email", error);
    return {
      success: false,
      message: "The email could not be sent. Please try again later.",
    };
  }
}

module.exports = { sendApplicationDecisionEmail, sendApplicantEmail };
