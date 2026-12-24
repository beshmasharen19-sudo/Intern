const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-in-memory-signing-key";

const Student = require("../models/Student");
const PlatformSettings = require("../models/PlatformSettings");
const Review = require("../models/Review");

const studentId = "64a000000000000000000001";
const adminId = "64a000000000000000000003";
const accounts = new Map([
  [
    studentId,
    {
      _id: studentId,
      id: studentId,
      name: "Student",
      email: "student@example.com",
      role: "student",
      password: "never-return-this",
      createdAt: new Date("2025-01-01T00:00:00Z"),
      phone: "",
      location: "",
      college: "",
      degree: "",
      department: "",
      graduationYear: "",
      about: "",
      skills: "",
      preferredDomain: "",
      workMode: "",
      github: "",
      linkedin: "",
      portfolio: "",
    },
  ],
  [
    adminId,
    {
      _id: adminId,
      id: adminId,
      name: "Admin",
      email: "admin@example.com",
      role: "admin",
      password: "never-return-this",
      createdAt: new Date("2025-01-02T00:00:00Z"),
    },
  ],
]);
let settings = null;
const reviews = [];

function query(value) {
  return {
    select() {
      return this;
    },
    sort() {
      return this;
    },
    limit() {
      return Promise.resolve(value);
    },
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject);
    },
  };
}

function selectAccount(account, fields) {
  if (!account) return null;
  const selectedFields = fields.split(/\s+/).filter(Boolean);
  return Object.fromEntries(
    ["_id", ...selectedFields]
      .filter((field) => Object.prototype.hasOwnProperty.call(account, field))
      .map((field) => [field, account[field]])
  );
}

Student.findById = (id) => ({
  select: async (fields) => selectAccount(accounts.get(String(id)), fields),
});
Student.findByIdAndUpdate = (id, update) => {
  const account = accounts.get(String(id));
  if (account) Object.assign(account, update.$set);
  return {
    select: async (fields) => selectAccount(account, fields),
  };
};
Student.find = (filter) =>
  query(
    [...accounts.values()].filter((account) => account.role === filter.role)
      .map(({ password, ...account }) => account)
  );

PlatformSettings.findOne = (filter) => ({
  select: async () => (settings?.key === filter.key ? settings : null),
  then(resolve, reject) {
    return Promise.resolve(settings?.key === filter.key ? settings : null).then(
      resolve,
      reject
    );
  },
});
PlatformSettings.findOneAndUpdate = async (_filter, update) => {
  settings = { ...(settings || { key: "platform" }), ...update.$set };
  return settings;
};
PlatformSettings.create = async (data) => {
  settings = { ...data };
  return settings;
};

Review.find = () =>
  query(
    reviews
      .filter((review) => review.status === "Published")
      .map((review) => ({ ...review }))
  );
Review.findOne = (filter) => ({
  select: async () =>
    reviews.find((review) => review.id === filter.id) || null,
});
Review.create = async (data) => {
  if (reviews.some((review) => review.id === data.id)) {
    const error = new Error("duplicate review");
    error.code = 11000;
    throw error;
  }
  const review = { ...data, status: data.status || "Published" };
  reviews.push(review);
  return review;
};

const app = express();
app.use(express.json());
app.use("/api/students", require("../routes/studentRoutes"));
app.use("/api/settings", require("../routes/settingsRoutes"));
app.use("/api/reviews", require("../routes/reviewRoutes"));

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

test("profiles, admin settings, and public reviews are properly protected", async () => {
  const studentToken = token(studentId);
  const adminToken = token(adminId);

  const profile = await request("/api/students/me", {
    userToken: studentToken,
  });
  assert.equal(profile.status, 200);
  assert.equal("password" in profile.data, false);

  const updatedProfile = await request("/api/students/me", {
    userToken: studentToken,
    method: "PATCH",
    body: {
      name: "Updated Student",
      college: "Example College",
      email: "forged@example.com",
      role: "admin",
    },
  });
  assert.equal(updatedProfile.status, 200);
  assert.equal(updatedProfile.data.student.name, "Updated Student");
  assert.equal(updatedProfile.data.student.email, "student@example.com");
  assert.equal(updatedProfile.data.student.role, "student");

  const importedProfile = await request("/api/students/me/import", {
    userToken: studentToken,
    method: "POST",
    body: {
      phone: "555-0100",
      college: "Legacy College",
      email: "forged@example.com",
      role: "admin",
    },
  });
  assert.equal(importedProfile.status, 200);
  assert.equal(importedProfile.data.imported, true);
  assert.equal(importedProfile.data.student.phone, "555-0100");
  assert.equal(importedProfile.data.student.college, "Example College");
  assert.equal(importedProfile.data.student.email, "student@example.com");
  assert.equal(importedProfile.data.student.role, "student");

  const secondProfileImport = await request("/api/students/me/import", {
    userToken: studentToken,
    method: "POST",
    body: { phone: "555-9999" },
  });
  assert.equal(secondProfileImport.status, 200);
  assert.equal(secondProfileImport.data.imported, false);
  assert.equal(secondProfileImport.data.student.phone, "555-0100");

  assert.equal(
    (await request("/api/students", { userToken: studentToken })).status,
    403
  );
  const directory = await request("/api/students", { userToken: adminToken });
  assert.equal(directory.status, 200);
  assert.deepEqual(directory.data.map((account) => account.email), [
    "student@example.com",
  ]);
  assert.equal("password" in directory.data[0], false);

  const publicSettings = await request("/api/settings/public");
  assert.equal(publicSettings.status, 200);
  assert.equal("adminEmail" in publicSettings.data, false);
  assert.equal(
    (await request("/api/settings/admin", { userToken: studentToken })).status,
    403
  );
  const savedSettings = await request("/api/settings/admin", {
    userToken: adminToken,
    method: "PATCH",
    body: { announcement: "Important update", adminEmail: "admin@example.com" },
  });
  assert.equal(savedSettings.status, 200);
  assert.equal(
    (await request("/api/settings/public")).data.announcement,
    "Important update"
  );

  const createdReview = await request("/api/reviews", {
    method: "POST",
    body: {
      name: "Reviewer",
      email: "reviewer@example.com",
      rating: 5,
      message: "Helpful platform.",
      id: "client-chosen-id",
    },
  });
  assert.equal(createdReview.status, 201);
  const publicReviews = await request("/api/reviews");
  assert.equal(publicReviews.status, 200);
  assert.equal("email" in publicReviews.data[0], false);
  assert.equal(publicReviews.data[0].maskedEmail, "r*****@example.com");

  const importedSettings = await request("/api/settings/admin/import", {
    userToken: adminToken,
    method: "POST",
    body: { platformName: "Other" },
  });
  assert.equal(importedSettings.status, 200);
  assert.equal(importedSettings.data.conflict, true);

  const importedReviews = await request("/api/reviews/import", {
    userToken: adminToken,
    method: "POST",
    body: {
      reviews: [
        {
          id: "old-review",
          name: "Legacy Reviewer",
          email: "legacy@example.com",
          rating: 4,
          message: "Legacy feedback.",
        },
      ],
    },
  });
  assert.equal(importedReviews.status, 200);
  assert.equal(importedReviews.data.imported, 1);
});
