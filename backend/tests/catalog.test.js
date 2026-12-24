const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-in-memory-signing-key";

const Student = require("../models/Student");
const Internship = require("../models/Internship");

const studentId = "64a000000000000000000001";
const adminId = "64a000000000000000000003";
const accounts = new Map([
  [studentId, { _id: studentId, name: "Student", email: "student@example.com", role: "student" }],
  [adminId, { _id: adminId, name: "Admin", email: "admin@example.com", role: "admin" }],
]);

const internships = [
  {
    id: "built-in-one",
    company: "Example Company",
    title: "Software Intern",
    isDefault: true,
    isHidden: false,
    save: async function save() {
      return this;
    },
    deleteOne: async function deleteOne() {
      const index = internships.indexOf(this);
      if (index >= 0) internships.splice(index, 1);
    },
  },
];
function query(records) {
  return {
    sort() {
      return this;
    },
    select() {
      return Promise.resolve(records);
    },
  };
}

function singleResult(record) {
  return {
    select() {
      return Promise.resolve(record);
    },
  };
}

Student.findById = (id) => ({
  select: async () => accounts.get(String(id)) || null,
});

Internship.find = (filter = {}) => {
  const records = filter.isHidden === false
    ? internships.filter((item) => !item.isHidden)
    : internships;
  return query(records);
};
Internship.findOne = async (filter) =>
  internships.find((item) =>
    Object.entries(filter).every(([key, value]) => item[key] === value)
  ) || null;
Internship.create = async (data) => {
  if (internships.some((item) => item.id === data.id)) {
    const error = new Error("duplicate ID");
    error.code = 11000;
    throw error;
  }
  const item = {
    ...data,
    deleteOne: async function deleteOne() {
      const index = internships.indexOf(this);
      if (index >= 0) internships.splice(index, 1);
    },
  };
  internships.push(item);
  return item;
};
Internship.findOneAndUpdate = (filter, update) => {
  const item = internships.find((record) =>
    Object.entries(filter).every(([key, value]) => record[key] === value)
  );
  if (item) Object.assign(item, update.$set || update);
  return singleResult(item || null);
};

const app = express();
app.use(express.json());
app.use("/api/internships", require("../routes/internshipRoutes"));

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

test("catalog APIs expose public listings and restrict management to admins", async () => {
  const studentToken = token(studentId);
  const adminToken = token(adminId);

  const publicInternships = await request("/api/internships");
  assert.equal(publicInternships.status, 200);
  assert.deepEqual(publicInternships.data.map((item) => item.id), ["built-in-one"]);
  assert.equal(
    (await request("/api/internships/admin", { userToken: studentToken })).status,
    403
  );
  assert.equal(
    (await request("/api/internships", {
      userToken: studentToken,
      method: "POST",
      body: { company: "Blocked", title: "Blocked" },
    })).status,
    403
  );

  const createdInternship = await request("/api/internships", {
    userToken: adminToken,
    method: "POST",
    body: { company: "New Company", title: "Design Intern" },
  });
  assert.equal(createdInternship.status, 201);
  const createdId = createdInternship.data.internship.id;

  const updatedInternship = await request(
    `/api/internships/${encodeURIComponent(createdId)}`,
    {
      userToken: adminToken,
      method: "PATCH",
      body: { title: "Product Design Intern" },
    }
  );
  assert.equal(updatedInternship.status, 200);
  assert.equal(updatedInternship.data.internship.title, "Product Design Intern");

  assert.equal(
    (await request("/api/internships/built-in-one", {
      userToken: adminToken,
      method: "DELETE",
    })).status,
    200
  );
  assert.equal(
    (await request(`/api/internships/${encodeURIComponent(createdId)}`, {
      userToken: adminToken,
      method: "DELETE",
    })).status,
    200
  );
  assert.deepEqual((await request("/api/internships")).data, []);
});
