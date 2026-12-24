const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-internship-approval-key";

const Student = require("../models/Student");
const Company = require("../models/Company");
const Internship = require("../models/Internship");
const Application = require("../models/Application");
const emailService = require("../services/emailService");
const sentDecisionEmails = [];
const sentApplicantEmails = [];
let failNextDecisionEmail = false;
let failNextApplicantEmail = false;
emailService.sendApplicationDecisionEmail = async (details) => {
  if (failNextDecisionEmail) {
    failNextDecisionEmail = false;
    throw new Error("Gmail API unavailable");
  }
  sentDecisionEmails.push(details);
};
emailService.sendApplicantEmail = async (details) => {
  if (failNextApplicantEmail) {
    failNextApplicantEmail = false;
    return {
      success: false,
      message: "The email could not be sent. Try again later.",
    };
  }
  sentApplicantEmails.push(details);
  return { success: true };
};

const adminId = "64a000000000000000000001";
const studentId = "64a000000000000000000002";
const companyId = "64a000000000000000000003";
const otherCompanyId = "64a000000000000000000004";
const accounts = new Map([
  [adminId, { _id: adminId, name: "Admin", email: "admin@example.com", role: "admin" }],
  [studentId, { _id: studentId, name: "Student", email: "student@example.com", role: "student" }],
]);
const company = {
  _id: companyId,
  name: "Intern Connect Co",
  email: "company@example.com",
  role: "company",
  status: "approved",
};
const otherCompany = {
  _id: otherCompanyId,
  name: "Another Company",
  email: "another-company@example.com",
  role: "company",
  status: "approved",
};
const internships = [];
const applications = [];

function matches(record, filter) {
  return Object.entries(filter).every(([key, expected]) => {
    if (key === "$or") return expected.some((clause) => matches(record, clause));
    const actual = record[key];
    if (expected && typeof expected === "object" && !Array.isArray(expected)) {
      return Object.entries(expected).every(([operator, value]) => {
        if (operator === "$ne") return actual !== value;
        if (operator === "$exists") return (actual !== undefined) === value;
        if (operator === "$in") return value.includes(actual);
        return false;
      });
    }
    return String(actual) === String(expected);
  });
}

function listQuery(records) {
  return {
    sort() {
      return this;
    },
    select() {
      return this;
    },
    then(resolve, reject) {
      return Promise.resolve(records).then(resolve, reject);
    },
  };
}

function singleQuery(record) {
  return {
    select() {
      return Promise.resolve(record);
    },
    then(resolve, reject) {
      return Promise.resolve(record).then(resolve, reject);
    },
  };
}

Student.findById = (id) => ({
  select: async () => accounts.get(String(id)) || null,
});
Company.findById = (id) => {
  const record =
    String(id) === companyId
      ? company
      : String(id) === otherCompanyId
        ? otherCompany
        : null;
  return {
    select: async () => record,
    then(resolve, reject) {
      return Promise.resolve(record).then(resolve, reject);
    },
  };
};
Internship.find = (filter = {}) =>
  listQuery(internships.filter((item) => matches(item, filter)));
Internship.findOne = (filter) =>
  singleQuery(internships.find((item) => matches(item, filter)) || null);
Internship.create = async (data) => {
  const record = {
    ...data,
    createdAt: new Date(),
    save: async function save() {
      return this;
    },
  };
  internships.push(record);
  return record;
};
Internship.findOneAndUpdate = async (filter, update) => {
  const record = internships.find((item) => matches(item, filter));
  if (!record) return null;
  Object.assign(record, update.$set || update);
  return record;
};
Application.findOne = async (filter) =>
  applications.find((item) => matches(item, filter)) || null;
Application.create = async (data) => {
  const record = {
    ...data,
    save: async function save() {
      return this;
    },
  };
  applications.push(record);
  return record;
};
Internship.exists = async (filter) =>
  internships.some((item) => matches(item, filter));

const app = express();
app.use(express.json());
app.use("/api/internships", require("../routes/internshipRoutes"));
app.use("/api/companies", require("../routes/companyRoutes"));
app.use("/api/applications", require("../routes/applicationRoutes"));

let server;
let baseUrl;

before(async () => {
  server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
});

function token(id, role = id === companyId ? "company" : "student") {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: "5m",
  });
}

async function request(path, { userId, role, method = "GET", body } = {}) {
  const headers = {};
  if (userId) headers.Authorization = `Bearer ${token(userId, role)}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

const submission = {
  title: "Frontend Engineering Intern",
  category: "Software",
  description: "Build and test accessible web interfaces.",
  requiredSkills: "React, JavaScript",
  responsibilities: "Build interfaces",
  requirements: "Basic web development",
  paid: true,
  stipendAmount: "1000",
  duration: "12 weeks",
  location: "Remote",
  workMode: "Remote",
  vacancies: "2",
  applicationDeadline: "2027-01-31",
  eligibilityCriteria: "Current student",
};

test("company internship approval and rejection control student visibility and applications", async () => {
  const pending = await request("/api/companies/internships", {
    userId: companyId,
    method: "POST",
    body: {
      ...submission,
      companyId: "64a000000000000000000099",
      approvalStatus: "approved",
      isHidden: false,
    },
  });
  assert.equal(pending.status, 201);
  const pendingInternship = pending.data.internship;
  assert.equal(pendingInternship.companyId, companyId);
  assert.equal(pendingInternship.approvalStatus, "pending");
  assert.equal(pendingInternship.isHidden, true);

  const adminList = await request("/api/internships/admin", {
    userId: adminId,
  });
  assert.equal(adminList.status, 200);
  assert.equal(adminList.data[0].approvalStatus, "pending");

  const publicBeforeApproval = await request("/api/internships");
  assert.equal(publicBeforeApproval.status, 200);
  assert.equal(publicBeforeApproval.data.some((item) => item.id === pendingInternship.id), false);
  const pendingDetails = await request(`/api/internships/${pendingInternship.id}`);
  assert.equal(pendingDetails.status, 404);

  const pendingApplication = await request("/api/applications", {
    userId: studentId,
    method: "POST",
    body: {
      internshipId: pendingInternship.id,
      studentPhone: "555-0100",
      resumeLink: "https://example.com/resume.pdf",
      college: "Example College",
      degree: "BSc",
      department: "Computing",
      currentYear: "2",
      semester: "4",
      cgpa: "8.5",
      skills: "React",
      reason: "Interested",
      availability: "Summer",
    },
  });
  assert.equal(pendingApplication.status, 404);

  const companyAttempt = await request(
    `/api/internships/${pendingInternship.id}/approval`,
    {
      userId: companyId,
      method: "PATCH",
      body: { status: "approved" },
    }
  );
  assert.equal(companyAttempt.status, 403);
  const forgedAdminAttempt = await request(
    `/api/internships/${pendingInternship.id}/approval`,
    {
      userId: studentId,
      role: "admin",
      method: "PATCH",
      body: { status: "approved" },
    }
  );
  assert.equal(forgedAdminAttempt.status, 403);
  const companyStatusTamper = await request(
    `/api/companies/internships/${pendingInternship.id}`,
    {
      userId: companyId,
      method: "PATCH",
      body: { approvalStatus: "approved", isHidden: false },
    }
  );
  assert.equal(companyStatusTamper.status, 200);
  assert.equal(pendingInternship.approvalStatus, "pending");
  assert.equal(pendingInternship.isHidden, true);

  const approved = await request(
    `/api/internships/${pendingInternship.id}/approval`,
    {
      userId: adminId,
      method: "PATCH",
      body: { status: "approved" },
    }
  );
  assert.equal(approved.status, 200);
  assert.equal(approved.data.internship.approvalStatus, "approved");
  assert.equal(approved.data.internship.isHidden, false);

  const publicAfterApproval = await request("/api/internships");
  assert.equal(
    publicAfterApproval.data.some((item) => item.id === pendingInternship.id),
    true
  );
  const approvedDetails = await request(`/api/internships/${pendingInternship.id}`);
  assert.equal(approvedDetails.status, 200);

  const companyList = await request("/api/companies/internships", {
    userId: companyId,
  });
  assert.equal(companyList.status, 200);
  assert.equal(companyList.data[0].approvalStatus, "approved");

  const acceptedApplication = await request("/api/applications", {
    userId: studentId,
    method: "POST",
    body: {
      internshipId: pendingInternship.id,
      studentPhone: "555-0100",
      resumeLink: "https://example.com/resume.pdf",
      college: "Example College",
      degree: "BSc",
      department: "Computing",
      currentYear: "2",
      semester: "4",
      cgpa: "8.5",
      skills: "React",
      reason: "Interested",
      availability: "Summer",
    },
  });
  assert.equal(acceptedApplication.status, 201);

  const applicationId = acceptedApplication.data.application.id;
  const emailPath = `/api/companies/applications/${applicationId}/email`;
  const emailBody = {
    subject: "Application follow-up",
    message: "We would like to discuss your application.",
    to: "untrusted@example.com",
  };

  const studentEmailAttempt = await request(emailPath, {
    userId: studentId,
    method: "POST",
    body: emailBody,
  });
  assert.equal(studentEmailAttempt.status, 403);

  const otherCompanyEmailAttempt = await request(emailPath, {
    userId: otherCompanyId,
    role: "company",
    method: "POST",
    body: emailBody,
  });
  assert.equal(otherCompanyEmailAttempt.status, 403);

  const missingMessage = await request(emailPath, {
    userId: companyId,
    method: "POST",
    body: { subject: "Follow-up", message: "   " },
  });
  assert.equal(missingMessage.status, 400);

  const oversizedSubject = await request(emailPath, {
    userId: companyId,
    method: "POST",
    body: { subject: "s".repeat(201), message: "Follow-up" },
  });
  assert.equal(oversizedSubject.status, 400);

  const studentAccount = accounts.get(studentId);
  studentAccount.email = "not-an-email";
  const invalidStudentEmail = await request(emailPath, {
    userId: companyId,
    method: "POST",
    body: emailBody,
  });
  assert.equal(invalidStudentEmail.status, 422);
  studentAccount.email = "student@example.com";

  const directEmail = await request(emailPath, {
    userId: companyId,
    method: "POST",
    body: emailBody,
  });
  assert.equal(directEmail.status, 200);
  assert.equal(directEmail.data.success, true);
  assert.equal(sentApplicantEmails.length, 1);
  assert.equal(sentApplicantEmails[0].to, "student@example.com");
  assert.notEqual(sentApplicantEmails[0].to, emailBody.to);
  assert.equal(sentApplicantEmails[0].subject, emailBody.subject);
  assert.equal(sentApplicantEmails[0].message, emailBody.message);
  assert.equal(sentApplicantEmails[0].companyEmail, company.email);

  failNextApplicantEmail = true;
  const failedDirectEmail = await request(emailPath, {
    userId: companyId,
    method: "POST",
    body: emailBody,
  });
  assert.equal(failedDirectEmail.status, 502);
  assert.equal(failedDirectEmail.data.success, false);
  assert.match(failedDirectEmail.data.message, /could not be sent/i);
  assert.doesNotMatch(
    failedDirectEmail.data.message,
    /GOOGLE_CLIENT_SECRET|GOOGLE_REFRESH_TOKEN|password/i
  );

  const acceptedDecision = await request(
    `/api/companies/applications/${applicationId}/status`,
    {
      userId: companyId,
      method: "PATCH",
      body: { status: "Accepted" },
    }
  );
  assert.equal(acceptedDecision.status, 200);
  assert.equal(acceptedDecision.data.emailNotification.sent, true);
  assert.equal(
    sentDecisionEmails[sentDecisionEmails.length - 1].to,
    "student@example.com"
  );
  assert.equal(
    sentDecisionEmails[sentDecisionEmails.length - 1].status,
    "Accepted"
  );

  const repeatedDecision = await request(
    `/api/companies/applications/${applicationId}/status`,
    {
      userId: companyId,
      method: "PATCH",
      body: { status: "Accepted" },
    }
  );
  assert.equal(repeatedDecision.status, 200);
  assert.equal(repeatedDecision.data.emailNotification.alreadySent, true);
  assert.equal(sentDecisionEmails.length, 1);

  const reviewStatus = await request(
    `/api/companies/applications/${applicationId}/status`,
    {
      userId: companyId,
      method: "PATCH",
      body: { status: "Under Review" },
    }
  );
  assert.equal(reviewStatus.status, 200);
  assert.equal(reviewStatus.data.emailNotification, undefined);

  const acceptedAgain = await request(
    `/api/companies/applications/${applicationId}/status`,
    {
      userId: companyId,
      method: "PATCH",
      body: { status: "Accepted" },
    }
  );
  assert.equal(acceptedAgain.status, 200);
  assert.equal(acceptedAgain.data.emailNotification.sent, true);
  assert.equal(sentDecisionEmails.length, 2);

  const rejectedDecision = await request(
    `/api/companies/applications/${applicationId}/status`,
    {
      userId: companyId,
      method: "PATCH",
      body: { status: "Rejected" },
    }
  );
  assert.equal(rejectedDecision.status, 200);
  assert.equal(rejectedDecision.data.emailNotification.sent, true);
  assert.equal(sentDecisionEmails.length, 3);
  assert.equal(
    sentDecisionEmails[sentDecisionEmails.length - 1].status,
    "Rejected"
  );

  failNextDecisionEmail = true;
  const failedNotification = await request(
    `/api/companies/applications/${applicationId}/status`,
    {
      userId: companyId,
      method: "PATCH",
      body: { status: "Accepted" },
    }
  );
  assert.equal(failedNotification.status, 200);
  assert.equal(failedNotification.data.application.status, "Accepted");
  assert.equal(failedNotification.data.emailNotification.sent, false);
  assert.equal(sentDecisionEmails.length, 3);

  const retriedNotification = await request(
    `/api/companies/applications/${applicationId}/status`,
    {
      userId: companyId,
      method: "PATCH",
      body: { status: "Accepted" },
    }
  );
  assert.equal(retriedNotification.status, 200);
  assert.equal(retriedNotification.data.emailNotification.sent, true);
  assert.equal(sentDecisionEmails.length, 4);

  const closed = await request(
    `/api/companies/internships/${pendingInternship.id}/close`,
    { userId: companyId, method: "PATCH" }
  );
  assert.equal(closed.status, 200);
  assert.equal(closed.data.internship.approvalStatus, "closed");
  assert.equal(closed.data.internship.status, "Closed");
  const publicAfterClose = await request("/api/internships");
  assert.equal(publicAfterClose.data.some((item) => item.id === pendingInternship.id), false);
  const closedDetails = await request(`/api/internships/${pendingInternship.id}`);
  assert.equal(closedDetails.status, 404);

  const closedApplication = await request("/api/applications", {
    userId: studentId,
    method: "POST",
    body: {
      internshipId: pendingInternship.id,
      studentPhone: "555-0100",
      resumeLink: "https://example.com/resume.pdf",
      college: "Example College",
      degree: "BSc",
      department: "Computing",
      currentYear: "2",
      semester: "4",
      cgpa: "8.5",
      skills: "React",
      reason: "Interested",
      availability: "Summer",
    },
  });
  assert.equal(closedApplication.status, 404);

  const secondSubmission = await request("/api/companies/internships", {
    userId: companyId,
    method: "POST",
    body: { ...submission, title: "QA Engineering Intern" },
  });
  const rejectedId = secondSubmission.data.internship.id;
  const rejected = await request(`/api/internships/${rejectedId}/approval`, {
    userId: adminId,
    method: "PATCH",
    body: {
      status: "rejected",
      rejectionReason: "The internship scope needs more detail.",
    },
  });
  assert.equal(rejected.status, 200);
  assert.equal(rejected.data.internship.approvalStatus, "rejected");
  assert.equal(
    rejected.data.internship.rejectionReason,
    "The internship scope needs more detail."
  );
  assert.equal(rejected.data.internship.isHidden, true);

  const companyAfterRejection = await request("/api/companies/internships", {
    userId: companyId,
  });
  const rejectedCompanyRecord = companyAfterRejection.data.find(
    (item) => item.id === rejectedId
  );
  assert.equal(rejectedCompanyRecord.approvalStatus, "rejected");
  assert.equal(
    rejectedCompanyRecord.rejectionReason,
    "The internship scope needs more detail."
  );
  const rejectedDetails = await request(`/api/internships/${rejectedId}`);
  assert.equal(rejectedDetails.status, 404);
});
