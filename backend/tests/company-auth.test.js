const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");

process.env.JWT_SECRET = "test-only-company-auth-signing-key";

const Student = require("../models/Student");
const Company = require("../models/Company");
const Internship = require("../models/Internship");
const Application = require("../models/Application");

const adminId = "64a000000000000000000001";
const admin = {
  _id: adminId,
  name: "Administrator",
  email: "admin@example.com",
  role: "admin",
};
const companies = new Map();
const relatedInternships = [];
const relatedApplications = [];
let nextCompanyId = 2;

Student.findById = (id) => ({
  select: async () => (String(id) === adminId ? admin : null),
});
Student.findOne = async () => null;
Company.findById = (id) => ({
  select: async () => {
    const company = [...companies.values()].find(
      (item) => String(item._id) === String(id)
    );
    if (!company) return null;
    return {
      _id: company._id,
      name: company.name,
      email: company.email,
      role: company.role,
      status: company.status,
      password: company.password,
    };
  },
});
Company.deleteOne = async ({ _id, status }) => {
  const company = [...companies.values()].find(
    (item) => String(item._id) === String(_id) && item.status === status
  );
  if (!company) return { deletedCount: 0 };
  companies.delete(company.email);
  return { deletedCount: 1 };
};
Company.findOne = (filter) => {
  const company = companies.get(filter.email) || null;
  const result = Promise.resolve(company);
  result.select = async () => company;
  return result;
};
Company.create = async (data) => {
  if (companies.has(data.email)) {
    const error = new Error("duplicate key");
    error.code = 11000;
    throw error;
  }
  const company = {
    ...data,
    role: data.role || "company",
    _id: `64a00000000000000000000${nextCompanyId++}`,
  };
  companies.set(company.email, company);
  return company;
};
Company.find = () => ({
  sort() {
    return this;
  },
  select: async () =>
    [...companies.values()].map(({ password, ...company }) => company),
});
Internship.find = ({ $or }) => ({
  select: async () =>
    relatedInternships
      .filter((item) =>
        $or.some((condition) =>
          Object.entries(condition).every(
            ([key, value]) => String(item[key]) === String(value)
          )
        )
      )
      .map(({ id }) => ({ id })),
});
Application.countDocuments = async ({ $or }) =>
  relatedApplications.filter((item) =>
    $or.some((condition) =>
      condition.internshipId
        ? condition.internshipId.$in.includes(item.internshipId)
        : item.company === condition.company
    )
  ).length;
Company.findByIdAndUpdate = (id, updates) => {
  const company = [...companies.values()].find(
    (item) => String(item._id) === String(id)
  );
  if (company) Object.assign(company, updates);
  const result = Promise.resolve(company);
  result.select = async () => {
    if (!company) return null;
    const { password, ...publicCompany } = company;
    return publicCompany;
  };
  return result;
};

const app = express();
app.use(express.json());
app.use("/api/auth", require("../routes/authRoutes"));
app.use("/api/companies", require("../routes/companyRoutes"));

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

async function request(path, { token, method = "GET", body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

function adminToken() {
  return jwt.sign({ id: adminId, role: "admin" }, process.env.JWT_SECRET);
}

const registration = {
  name: "Example Company",
  email: "  HIRING@EXAMPLE.COM ",
  password: "company-password",
  contactNumber: "+1-555-0100",
  industry: "Technology",
  address: "100 Main Street",
  contactPersonName: "Recruiter",
};

test("company registration normalizes email, saves pending and never issues a token", async () => {
  const result = await request("/api/auth/company/register", {
    method: "POST",
    body: registration,
  });

  assert.equal(result.status, 201);
  assert.equal(result.data.company.email, "hiring@example.com");
  assert.equal(result.data.company.status, "pending");
  assert.equal(Object.hasOwn(result.data, "token"), false);
  assert.equal(Object.hasOwn(result.data.company, "password"), false);

  const saved = companies.get("hiring@example.com");
  assert.equal(saved.status, "pending");
  assert.notEqual(saved.password, registration.password);
  assert.equal(await bcrypt.compare(registration.password, saved.password), true);

  const duplicate = await request("/api/auth/company/register", {
    method: "POST",
    body: { ...registration, email: "hiring@example.com" },
  });
  assert.equal(duplicate.status, 409);
  assert.match(duplicate.data.message, /already exists/i);
  assert.equal(companies.size, 1);
});

test("company login reports account, password and approval status without issuing unauthorized tokens", async () => {
  const missing = await request("/api/auth/company/login", {
    method: "POST",
    body: { email: "missing@example.com", password: "company-password" },
  });
  assert.equal(missing.status, 401);
  assert.equal(missing.data.message, "Company account not found.");

  const wrongPassword = await request("/api/auth/company/login", {
    method: "POST",
    body: { email: " HIRING@example.com ", password: "wrong-password" },
  });
  assert.equal(wrongPassword.status, 401);
  assert.equal(wrongPassword.data.message, "Incorrect email or password.");

  const pending = await request("/api/auth/company/login", {
    method: "POST",
    body: { email: "hiring@example.com", password: registration.password },
  });
  assert.equal(pending.status, 403);
  assert.equal(
    pending.data.message,
    "Your company registration is awaiting admin approval."
  );
  assert.equal(Object.hasOwn(pending.data, "token"), false);

  const company = companies.get("hiring@example.com");
  company.status = "rejected";
  company.rejectionReason = "Unable to verify business details.";
  const rejected = await request("/api/auth/company/login", {
    method: "POST",
    body: { email: "hiring@example.com", password: registration.password },
  });
  assert.equal(rejected.status, 403);
  assert.match(rejected.data.message, /rejected.*Unable to verify/i);
  assert.equal(Object.hasOwn(rejected.data, "token"), false);

  company.status = "suspended";
  const suspended = await request("/api/auth/company/login", {
    method: "POST",
    body: { email: "hiring@example.com", password: registration.password },
  });
  assert.equal(suspended.status, 403);
  assert.match(suspended.data.message, /suspended/i);
  assert.equal(Object.hasOwn(suspended.data, "token"), false);

  company.status = "approved";
  const approved = await request("/api/auth/company/login", {
    method: "POST",
    body: { email: " hiring@example.com ", password: registration.password },
  });
  assert.equal(approved.status, 200);
  assert.equal(jwt.verify(approved.data.token, process.env.JWT_SECRET).role, "company");
  assert.equal(approved.data.student.status, "approved");
  assert.equal(Object.hasOwn(approved.data.student, "password"), false);

  company.status = "suspended";
  const oldTokenAccess = await request("/api/companies/me", {
    token: approved.data.token,
  });
  assert.equal(oldTokenAccess.status, 403);
  company.status = "approved";
});

test("admin company listing and status changes persist without exposing passwords", async () => {
  const token = adminToken();
  const listed = await request("/api/companies/admin", { token });
  assert.equal(listed.status, 200);
  assert.equal(listed.data[0].status, "approved");
  assert.equal(Object.hasOwn(listed.data[0], "password"), false);

  const company = companies.get("hiring@example.com");
  company.status = "pending";
  const approved = await request(`/api/companies/admin/${company._id}/status`, {
    token,
    method: "PATCH",
    body: { status: "approved" },
  });
  assert.equal(approved.status, 200);
  assert.equal(companies.get("hiring@example.com").status, "approved");
  assert.equal(Object.hasOwn(approved.data.company, "password"), false);

  const rejected = await request(`/api/companies/admin/${company._id}/status`, {
    token,
    method: "PATCH",
    body: { status: "rejected", rejectionReason: "Invalid registration." },
  });
  assert.equal(rejected.status, 200);
  assert.equal(companies.get("hiring@example.com").status, "rejected");
  assert.equal(
    companies.get("hiring@example.com").rejectionReason,
    "Invalid registration."
  );
});

test("only admins can delete rejected companies with no internship history", async () => {
  const rejected = {
    _id: "64a000000000000000000010",
    name: "Rejected Company",
    email: "rejected@example.com",
    status: "rejected",
  };
  const otherStatuses = ["pending", "approved", "suspended"].map(
    (status, index) => ({
      _id: `64a00000000000000000001${index + 1}`,
      name: `${status} Company`,
      email: `${status}@example.com`,
      status,
    })
  );
  for (const company of [rejected, ...otherStatuses]) {
    companies.set(company.email, company);
  }

  const rejectedPath = `/api/companies/admin/${rejected._id}`;
  const invalidId = await request("/api/companies/admin/not-an-object-id", {
    token: adminToken(),
    method: "DELETE",
  });
  assert.equal(invalidId.status, 400);
  const unauthenticated = await request(rejectedPath, { method: "DELETE" });
  assert.equal(unauthenticated.status, 401);

  const companyToken = jwt.sign(
    { id: rejected._id, role: "company" },
    process.env.JWT_SECRET
  );
  const forbidden = await request(rejectedPath, {
    token: companyToken,
    method: "DELETE",
  });
  assert.equal(forbidden.status, 403);

  for (const company of otherStatuses) {
    const response = await request(`/api/companies/admin/${company._id}`, {
      token: adminToken(),
      method: "DELETE",
    });
    assert.equal(response.status, 409);
    assert.ok(companies.has(company.email));
  }

  const deleted = await request(rejectedPath, {
    token: adminToken(),
    method: "DELETE",
  });
  assert.equal(deleted.status, 200);
  assert.equal(companies.has(rejected.email), false);
});

test("company deletion preserves associated internships and applications", async () => {
  const orphanHistoryCompany = {
    _id: "64a000000000000000000023",
    name: "Orphan History Company",
    email: "orphan-history@example.com",
    status: "rejected",
  };
  companies.set(orphanHistoryCompany.email, orphanHistoryCompany);
  relatedApplications.push({
    company: orphanHistoryCompany.name,
    internshipId: "removed-internship",
  });
  const orphanHistoryResponse = await request(
    `/api/companies/admin/${orphanHistoryCompany._id}`,
    { token: adminToken(), method: "DELETE" }
  );
  assert.equal(orphanHistoryResponse.status, 409);
  assert.equal(companies.has(orphanHistoryCompany.email), true);

  const internshipOnlyCompany = {
    _id: "64a000000000000000000021",
    name: "Internship History Company",
    email: "internship-history@example.com",
    status: "rejected",
  };
  companies.set(internshipOnlyCompany.email, internshipOnlyCompany);
  relatedInternships.push({
    id: "internship-without-applications",
    companyId: internshipOnlyCompany._id,
  });

  const internshipOnlyResponse = await request(
    `/api/companies/admin/${internshipOnlyCompany._id}`,
    { token: adminToken(), method: "DELETE" }
  );
  assert.equal(internshipOnlyResponse.status, 409);
  assert.equal(companies.has(internshipOnlyCompany.email), true);

  const legacyCompany = {
    _id: "64a000000000000000000022",
    name: "Legacy Company",
    email: "legacy@example.com",
    status: "rejected",
  };
  companies.set(legacyCompany.email, legacyCompany);
  relatedInternships.push({
    id: "legacy-company-internship",
    company: legacyCompany.name,
  });
  const legacyResponse = await request(
    `/api/companies/admin/${legacyCompany._id}`,
    { token: adminToken(), method: "DELETE" }
  );
  assert.equal(legacyResponse.status, 409);
  assert.equal(companies.has(legacyCompany.email), true);

  const company = {
    _id: "64a000000000000000000020",
    name: "History Company",
    email: "history@example.com",
    status: "rejected",
  };
  companies.set(company.email, company);
  relatedInternships.push({
    id: "history-internship",
    companyId: company._id,
  });
  relatedApplications.push({
    internshipId: "history-internship",
    studentEmail: "student@example.com",
  });

  const response = await request(`/api/companies/admin/${company._id}`, {
    token: adminToken(),
    method: "DELETE",
  });
  assert.equal(response.status, 409);
  assert.match(response.data.message, /applications/i);
  assert.equal(companies.has(company.email), true);
  assert.equal(
    relatedInternships.some((item) => item.id === "history-internship"),
    true
  );
  assert.equal(
    relatedApplications.some(
      (item) => item.internshipId === "history-internship"
    ),
    true
  );
});
