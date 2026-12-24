const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-in-memory-signing-key";

const Student = require("../models/Student");
const CareerOpportunity = require("../models/CareerOpportunity");
const CareerApplication = require("../models/CareerApplication");

const studentId = "64a000000000000000000001";
const secondStudentId = "64a000000000000000000002";
const adminId = "64a000000000000000000003";
const accounts = new Map([
  [studentId, { _id: studentId, name: "Student One", email: "one@example.com", role: "student" }],
  [secondStudentId, { _id: secondStudentId, name: "Student Two", email: "two@example.com", role: "student" }],
  [adminId, { _id: adminId, name: "Admin", email: "admin@example.com", role: "admin" }],
]);

const opportunities = [
  {
    id: "coordinator-001",
    title: "Coordinator",
    company: "InternConnect",
    status: "Published",
  },
  {
    id: "draft-001",
    title: "Draft",
    company: "InternConnect",
    status: "Unpublished",
  },
];
const applications = [];

function listQuery(records) {
  return {
    sort() {
      return this;
    },
    select() {
      return Promise.resolve(records);
    },
  };
}

function singleQuery(record) {
  return {
    select() {
      return Promise.resolve(record);
    },
  };
}

Student.findById = (id) => ({
  select: async () => accounts.get(String(id)) || null,
});
Student.findOne = (filter) => ({
  select: async () =>
    [...accounts.values()].find((item) => item.email === filter.email) || null,
});

CareerOpportunity.find = (filter = {}) =>
  listQuery(
    opportunities.filter((item) =>
      Object.entries(filter).every(([key, value]) => item[key] === value)
    )
  );
CareerOpportunity.findOne = async (filter) =>
  opportunities.find((item) =>
    Object.entries(filter).every(([key, value]) => item[key] === value)
  ) || null;
CareerOpportunity.create = async (data) => {
  const opportunity = { ...data };
  opportunities.push(opportunity);
  return opportunity;
};
CareerOpportunity.findOneAndUpdate = (filter, update) => {
  const opportunity = opportunities.find((item) => item.id === filter.id);
  if (opportunity) Object.assign(opportunity, update.$set || update);
  return singleQuery(opportunity || null);
};
CareerOpportunity.findOneAndDelete = async (filter) => {
  const index = opportunities.findIndex((item) => item.id === filter.id);
  return index < 0 ? null : opportunities.splice(index, 1)[0];
};

CareerApplication.find = (filter = {}) =>
  listQuery(
    applications.filter((item) =>
      Object.entries(filter).every(([key, value]) => item[key] === value)
    )
  );
CareerApplication.findOne = async (filter) =>
  applications.find((item) =>
    Object.entries(filter).every(([key, value]) => item[key] === value)
  ) || null;
CareerApplication.create = async (data) => {
  if (
    applications.some(
      (item) => item.studentId === data.studentId && item.jobId === data.jobId
    )
  ) {
    const error = new Error("duplicate application");
    error.code = 11000;
    throw error;
  }
  const application = {
    ...data,
    privateNotes: data.privateNotes || [],
    toObject() {
      return { ...this };
    },
    save: async function save() {
      return this;
    },
  };
  applications.push(application);
  return application;
};
CareerApplication.findOneAndUpdate = (filter, update) => {
  const application = applications.find((item) => item.id === filter.id);
  if (application) Object.assign(application, update.$set || update);
  return singleQuery(application || null);
};
CareerApplication.findOneAndDelete = async (filter) => {
  const index = applications.findIndex((item) => item.id === filter.id);
  return index < 0 ? null : applications.splice(index, 1)[0];
};

const app = express();
app.use(express.json());
app.use("/api/careers", require("../routes/careerRoutes"));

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

test("career APIs enforce publication, ownership, and private-note access", async () => {
  const studentToken = token(studentId);
  const secondStudentToken = token(secondStudentId);
  const adminToken = token(adminId);

  const publicJobs = await request("/api/careers/opportunities");
  assert.deepEqual(publicJobs.data.map((job) => job.id), ["coordinator-001"]);
  assert.equal(
    (await request("/api/careers/opportunities/admin", {
      userToken: studentToken,
    })).status,
    403
  );

  const createdJob = await request("/api/careers/opportunities", {
    userToken: adminToken,
    method: "POST",
    body: {
      id: "new-role",
      title: "Engineer",
      company: "Example",
      status: "Published",
    },
  });
  assert.equal(createdJob.status, 201);

  const submitted = await request("/api/careers/applications", {
    userToken: studentToken,
    method: "POST",
    body: {
      jobId: "new-role",
      name: "Forged Name",
      email: "forged@example.com",
      phone: "555-0100",
      resumeId: "browser-local-file-id",
    },
  });
  assert.equal(submitted.status, 201);
  assert.equal(submitted.data.application.name, "Student One");
  assert.equal(submitted.data.application.email, "one@example.com");
  assert.equal("privateNotes" in submitted.data.application, false);
  const applicationId = submitted.data.application.id;

  const ownApplications = await request("/api/careers/applications/mine", {
    userToken: studentToken,
  });
  assert.deepEqual(ownApplications.data.map((item) => item.id), [applicationId]);
  assert.deepEqual(
    (await request("/api/careers/applications/mine", {
      userToken: secondStudentToken,
    })).data,
    []
  );
  assert.equal(
    (await request(`/api/careers/applications/${applicationId}/notes`, {
      userToken: studentToken,
    })).status,
    403
  );

  const savedNote = await request(
    `/api/careers/applications/${applicationId}/notes`,
    {
      userToken: adminToken,
      method: "POST",
      body: { note: "Private review note." },
    }
  );
  assert.equal(savedNote.status, 201);
  const adminApplications = await request("/api/careers/applications", {
    userToken: adminToken,
  });
  assert.equal(adminApplications.data[0].privateNotes[0].note, "Private review note.");
  assert.equal(
    (await request("/api/careers/applications", {
      userToken: studentToken,
    })).status,
    403
  );

  const response = await request(
    `/api/careers/applications/${applicationId}/response`,
    {
      userToken: adminToken,
      method: "PATCH",
      body: { response: "We received your application." },
    }
  );
  assert.equal(response.status, 200);
  assert.equal(response.data.application.status, "Responded");

  const legacyRecord = {
    id: "legacy-application-001",
    email: "two@example.com",
    name: "Old Student Name",
    phone: "555-0101",
    jobTitle: "Old Coordinator Role",
    company: "InternConnect",
    status: "New",
    privateNotes: [{ id: "legacy-note-1", note: "Preserved note." }],
  };
  const imported = await request("/api/careers/applications/import", {
    userToken: adminToken,
    method: "POST",
    body: { applications: [legacyRecord] },
  });
  assert.equal(imported.status, 200);
  assert.equal(imported.data.imported, 1);
  const repeatedImport = await request("/api/careers/applications/import", {
    userToken: adminToken,
    method: "POST",
    body: { applications: [legacyRecord] },
  });
  assert.equal(repeatedImport.data.alreadyPresent, 1);
  assert.equal(
    (await request("/api/careers/applications/mine", {
      userToken: secondStudentToken,
    })).data[0].jobTitle,
    "Old Coordinator Role"
  );
});
