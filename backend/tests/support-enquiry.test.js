const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-in-memory-signing-key";

const Student = require("../models/Student");
const SupportEnquiry = require("../models/SupportEnquiry");

const studentId = "64a000000000000000000001";
const adminId = "64a000000000000000000003";
const accounts = new Map([
  [studentId, { _id: studentId, name: "Student", email: "student@example.com", role: "student" }],
  [adminId, { _id: adminId, name: "Admin", email: "admin@example.com", role: "admin" }],
]);
const enquiries = [];

Student.findById = (id) => ({
  select: async () => accounts.get(String(id)) || null,
});
SupportEnquiry.create = async (data) => {
  const enquiry = {
    ...data,
    status: "New",
    createdAt: new Date("2025-01-01T00:00:00Z"),
  };
  enquiries.push(enquiry);
  return enquiry;
};
SupportEnquiry.find = () => ({
  sort() {
    return this;
  },
  select: async () => enquiries.map((enquiry) => ({ ...enquiry })),
});
SupportEnquiry.findOneAndUpdate = (filter, update) => ({
  select: async () => {
    const enquiry = enquiries.find((item) => item.id === filter.id);
    if (enquiry) Object.assign(enquiry, update.$set);
    return enquiry ? { ...enquiry } : null;
  },
});

const app = express();
app.use(express.json());
app.use("/api/support/enquiries", require("../routes/supportEnquiryRoutes"));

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

function token(id) {
  return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "5m" });
}

async function request(path, { userToken, method = "GET", body } = {}) {
  const headers = {};
  if (userToken) headers.Authorization = `Bearer ${userToken}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, data: await response.json() };
}

test("support enquiries persist and are visible only to admins", async () => {
  const created = await request("/api/support/enquiries", {
    method: "POST",
    body: {
      name: "Visitor",
      email: "VISITOR@example.com",
      subject: "Application question",
      message: "Can I update my application?",
    },
  });
  assert.equal(created.status, 201);
  assert.equal(typeof created.data.enquiryId, "string");
  assert.equal("email" in created.data, false);

  const invalid = await request("/api/support/enquiries", {
    method: "POST",
    body: { name: "Visitor", email: "not-an-email", subject: "", message: "" },
  });
  assert.equal(invalid.status, 400);

  assert.equal(
    (await request("/api/support/enquiries/admin")).status,
    401
  );
  assert.equal(
    (
      await request("/api/support/enquiries/admin", {
        userToken: token(studentId),
      })
    ).status,
    403
  );

  const adminList = await request("/api/support/enquiries/admin", {
    userToken: token(adminId),
  });
  assert.equal(adminList.status, 200);
  assert.equal(adminList.data.length, 1);
  assert.equal(adminList.data[0].email, "visitor@example.com");

  const updated = await request(
    `/api/support/enquiries/${encodeURIComponent(created.data.enquiryId)}/status`,
    {
      userToken: token(adminId),
      method: "PATCH",
      body: { status: "Resolved" },
    }
  );
  assert.equal(updated.status, 200);
  assert.equal(updated.data.status, "Resolved");
});
