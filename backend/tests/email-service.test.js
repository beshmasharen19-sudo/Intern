const assert = require("node:assert/strict");
const { test } = require("node:test");
const { google } = require("googleapis");
const {
  sendApplicantEmail,
  sendApplicationDecisionEmail,
} = require("../services/emailService");

function decodeMimeBodies(mime) {
  return [...mime.matchAll(
    /Content-Transfer-Encoding: base64\r\n\r\n([\s\S]*?)(?=\r\n--|$)/g
  )].map((match) =>
    Buffer.from(match[1].replace(/\r\n/g, ""), "base64").toString("utf8")
  );
}

test("Gmail OAuth2 sends applicant and decision MIME messages", async () => {
  const envKeys = [
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_REFRESH_TOKEN",
    "GOOGLE_EMAIL",
  ];
  const previousEnv = Object.fromEntries(
    envKeys.map((key) => [key, process.env[key]])
  );
  const originalGmail = google.gmail;
  const originalConsoleError = console.error;
  const calls = [];
  const authClients = [];
  let failDelivery = false;
  let hangDelivery = false;

  process.env.GOOGLE_CLIENT_ID = "test-client-id";
  process.env.GOOGLE_CLIENT_SECRET = "test-client-secret";
  process.env.GOOGLE_REFRESH_TOKEN = "test-refresh-token";
  process.env.GOOGLE_EMAIL = "sender@example.com";
  google.gmail = (options) => {
    authClients.push(options.auth);
    return {
      users: {
        messages: {
          send: async (request) => {
            calls.push(request);
            if (hangDelivery) return new Promise(() => {});
            if (failDelivery) throw new Error("Mock Gmail API failure");
            return { data: { id: "mock-message-id" } };
          },
        },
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
      html: "<p>Please contact us about your application.</p>",
    });

    assert.deepEqual(applicantResult, { success: true });
    assert.equal(calls[0].userId, "me");
    assert.equal(calls[0].timeout, 15000);
    assert.match(calls[0].requestBody.raw, /^[A-Za-z0-9_-]+$/);
    const applicantMime = Buffer.from(
      calls[0].requestBody.raw,
      "base64url"
    ).toString("utf8");
    assert.match(applicantMime, /From: sender@example\.com/);
    assert.match(applicantMime, /To: student@example\.com/);
    assert.match(applicantMime, /Reply-To: company@example\.com/);
    assert.match(applicantMime, /multipart\/alternative/);
    assert.match(applicantMime, /text\/plain; charset="UTF-8"/);
    assert.match(applicantMime, /text\/html; charset="UTF-8"/);
    const applicantBodies = decodeMimeBodies(applicantMime);
    assert.match(
      applicantBodies[0],
      /Message from Example Company:\n\nPlease contact us/
    );
    assert.equal(
      applicantBodies[1],
      "<p>Please contact us about your application.</p>"
    );

    await sendApplicationDecisionEmail({
      to: "student@example.com",
      applicantName: "Student",
      companyName: "Example Company",
      internshipTitle: "Developer Intern",
      status: "Accepted",
    });
    assert.equal(calls[1].userId, "me");
    const decisionMime = Buffer.from(
      calls[1].requestBody.raw,
      "base64url"
    ).toString("utf8");
    const encodedSubject = decisionMime.match(
      /^Subject: =\?UTF-8\?B\?([^?]+)\?=$/m
    );
    assert.equal(
      Buffer.from(encodedSubject[1], "base64").toString("utf8"),
      "Update on your Developer Intern application"
    );
    assert.match(decisionMime, /text\/plain; charset="UTF-8"/);
    assert.match(
      decodeMimeBodies(decisionMime)[0],
      /Example Company has approved your application for Developer Intern/
    );

    assert.equal(
      authClients[0].credentials.refresh_token,
      "test-refresh-token"
    );
    assert.ok(authClients[0] instanceof google.auth.OAuth2);

    failDelivery = true;
    console.error = () => {};
    const failedResult = await sendApplicantEmail({
      to: "student@example.com",
      subject: "Application follow-up",
      message: "Try again.",
      companyName: "Example Company",
    });
    assert.equal(failedResult.success, false);
    assert.match(failedResult.message, /could not be sent/i);
    assert.doesNotMatch(
      failedResult.message,
      /test-client-secret|test-refresh-token/i
    );

    failDelivery = false;
    hangDelivery = true;
    const originalSetTimeout = global.setTimeout;
    const originalClearTimeout = global.clearTimeout;
    global.setTimeout = (callback) => {
      queueMicrotask(callback);
      return 0;
    };
    global.clearTimeout = () => {};
    try {
      const timedOutResult = await sendApplicantEmail({
        to: "student@example.com",
        subject: "Application follow-up",
        message: "Try again.",
      });
      assert.equal(timedOutResult.success, false);
      assert.match(timedOutResult.message, /could not be sent/i);
    } finally {
      global.setTimeout = originalSetTimeout;
      global.clearTimeout = originalClearTimeout;
    }
  } finally {
    google.gmail = originalGmail;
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
