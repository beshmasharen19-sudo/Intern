const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-in-memory-signing-key";

const Student = require("../models/Student");
const Application = require("../models/Application");
const Internship = require("../models/Internship");
const Message = require("../models/Message");
const CoordinatorNote = require("../models/CoordinatorNote");
const ContactRecord = require("../models/ContactRecord");

const studentId = "64a000000000000000000001";
const secondStudentId = "64a000000000000000000002";
const adminId = "64a000000000000000000003";

const accounts = new Map([
  [
    studentId,
    {
      _id: studentId,
      name: "Student One",
      email: "student1@example.com",
      role: "student",
    },
  ],
  [
    secondStudentId,
    {
      _id: secondStudentId,
      name: "Student Two",
      email: "student2@example.com",
      role: "student",
    },
  ],
  [
    adminId,
    {
      _id: adminId,
      name: "Administrator",
      email: "admin@example.com",
      role: "admin",
    },
  ],
]);

const applications = [
  {
    id: "application-one",
    studentId,
    studentName: "Student One",
    studentEmail: "student1@example.com",
    internshipId: "internship-one",
    status: "Pending",
    statusHistory: [],
    save: async function save() {
      return this;
    },
  },
  {
    id: "application-two",
    studentId: secondStudentId,
    studentName: "Student Two",
    studentEmail: "student2@example.com",
    internshipId: "internship-two",
    status: "Pending",
    statusHistory: [],
    save: async function save() {
      return this;
    },
  },
];

const messages = [];
const notes = [];
const contacts = [];

function sortedQuery(records) {
  return {
    sort: async () => records,
  };
}

Student.findById = (id) => ({
  select: async () => accounts.get(String(id)) || null,
});
Student.findOne = (filter) => {
  const account =
    [...accounts.values()].find(
      (item) => item.email === filter.email
    ) || null;
  const query = Promise.resolve(account);
  query.select = async () => account;
  return query;
};
Internship.findOne = async ({ id }) => ({
  id,
  title: "Trusted Internship",
  company: "Trusted Company",
  isHidden: false,
  isDefault: false,
  approvalStatus: "approved",
});
Student.create = async (data) => {
  const id = "64a000000000000000000004";
  const account = { ...data, _id: id };
  accounts.set(id, account);
  return account;
};

Application.find = (filter) => {
  const records = filter.studentEmail
    ? applications.filter(
        (application) => application.studentEmail === filter.studentEmail
      )
    : applications;
  return sortedQuery(records);
};
Application.findOne = async (filter) =>
  applications.find((application) =>
    Object.entries(filter).every(
      ([key, value]) => application[key] === value
    )
  ) || null;
Application.create = async (data) => {
  applications.push(data);
  return data;
};

Message.find = (filter) =>
  sortedQuery(
    messages.filter((message) =>
      Object.entries(filter).every(
        ([key, value]) => message[key] === value
      )
    )
  );
Message.findOne = async (filter) =>
  messages.find((message) => message.id === filter.id) || null;
Message.create = async (data) => {
  const message = {
    ...data,
    read: false,
    save: async function save() {
      return this;
    },
  };
  messages.push(message);
  return message;
};

CoordinatorNote.find = (filter) =>
  sortedQuery(
    notes.filter((note) => note.applicationId === filter.applicationId)
  );
CoordinatorNote.create = async (data) => {
  notes.push(data);
  return data;
};
ContactRecord.find = (filter) =>
  sortedQuery(
    contacts.filter((record) => record.applicationId === filter.applicationId)
  );
ContactRecord.create = async (data) => {
  contacts.push(data);
  return data;
};

const app = express();
app.use(express.json());
app.use("/api/auth", require("../routes/authRoutes"));
app.use("/api/applications", require("../routes/applicationRoutes"));
app.use("/api/messages", require("../routes/messageRoutes"));
app.use("/api/coordinator", require("../routes/coordinatorRoutes"));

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

function createToken(id, role) {
  return jwt.sign({ id, role }, process.env.JWT_SECRET, {
    expiresIn: "5m",
  });
}

async function request(path, { token, method = "GET", body } = {}) {
  const headers = {};

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  return {
    status: response.status,
    data: await response.json(),
  };
}

test("authenticated API access enforces roles, ownership, and server identity", async () => {
  const studentToken = createToken(studentId, "admin");
  const secondStudentToken = createToken(secondStudentId, "student");
  const adminToken = createToken(adminId, "student");

  const unauthenticatedApplications = await request("/api/applications");
  assert.equal(unauthenticatedApplications.status, 401);

  const forgedRoleApplications = await request("/api/applications", {
    token: studentToken,
  });
  assert.equal(forgedRoleApplications.status, 200);
  assert.deepEqual(
    forgedRoleApplications.data.map((application) => application.id),
    ["application-one"]
  );

  const adminApplications = await request("/api/applications", {
    token: adminToken,
  });
  assert.equal(adminApplications.status, 200);
  assert.equal(adminApplications.data.length, 2);

  const secondStudentApplications = await request("/api/applications", {
    token: secondStudentToken,
  });
  assert.equal(secondStudentApplications.status, 200);
  assert.deepEqual(
    secondStudentApplications.data.map((application) => application.id),
    ["application-two"]
  );

  const forgedApplication = await request("/api/applications", {
    token: studentToken,
    method: "POST",
    body: {
      id: "client-chosen-id",
      studentId: secondStudentId,
      studentName: "Student Two",
      studentEmail: "student2@example.com",
      internshipId: "internship-three",
      internshipTitle: "Client supplied title",
      company: "Client supplied company",
      studentPhone: "555-0100",
      resumeLink: "https://example.com/resume.pdf",
      college: "Example University",
      degree: "BSc",
      department: "Computing",
      currentYear: "2nd Year",
      semester: "4",
      cgpa: "8.2",
      skills: "JavaScript",
      reason: "Interested in the role",
      availability: "Immediately",
      status: "Accepted",
      statusHistory: [{ status: "Accepted", changedBy: "Student One" }],
    },
  });
  assert.equal(forgedApplication.status, 201);
  assert.notEqual(forgedApplication.data.application.id, "client-chosen-id");
  assert.equal(
    forgedApplication.data.application.studentEmail,
    "student1@example.com"
  );
  assert.equal(forgedApplication.data.application.studentId, studentId);
  assert.equal(forgedApplication.data.application.status, "Pending");
  assert.equal(
    forgedApplication.data.application.internshipTitle,
    "Trusted Internship"
  );
  assert.equal(
    forgedApplication.data.application.company,
    "Trusted Company"
  );
  assert.equal(
    forgedApplication.data.application.statusHistory[0].changedBy,
    "System"
  );

  const studentStatusUpdate = await request(
    "/api/applications/application-one/status",
    {
      token: studentToken,
      method: "PATCH",
      body: { status: "Accepted" },
    }
  );
  assert.equal(studentStatusUpdate.status, 403);
  assert.equal(applications[0].status, "Pending");

  const adminStatusUpdate = await request(
    "/api/applications/application-one/status",
    {
      token: adminToken,
      method: "PATCH",
      body: { status: "Accepted" },
    }
  );
  assert.equal(adminStatusUpdate.status, 403);
  assert.equal(applications[0].status, "Pending");

  const studentReadingOtherMessages = await request(
    "/api/messages/application/application-two",
    { token: studentToken }
  );
  assert.equal(studentReadingOtherMessages.status, 404);

  const studentSendingOtherApplicationMessage = await request(
    "/api/messages",
    {
      token: studentToken,
      method: "POST",
      body: {
        applicationId: "application-two",
        message: "Unauthorized message",
      },
    }
  );
  assert.equal(studentSendingOtherApplicationMessage.status, 404);

  const spoofedMessage = await request("/api/messages", {
    token: studentToken,
    method: "POST",
    body: {
      applicationId: "application-one",
      studentEmail: "student2@example.com",
      senderRole: "admin",
      senderName: "Forged Admin",
      message: "Hello",
    },
  });
  assert.equal(spoofedMessage.status, 201);
  assert.equal(spoofedMessage.data.message.senderRole, "student");
  assert.equal(spoofedMessage.data.message.senderName, "Student One");
  assert.equal(
    spoofedMessage.data.message.studentEmail,
    "student1@example.com"
  );

  const studentOwnMessages = await request(
    "/api/messages/application/application-one",
    { token: studentToken }
  );
  assert.equal(studentOwnMessages.status, 200);
  assert.equal(studentOwnMessages.data.length, 1);

  const studentMarkingOwnMessageRead = await request(
    `/api/messages/${spoofedMessage.data.message.id}/read`,
    { token: studentToken, method: "PATCH" }
  );
  assert.equal(studentMarkingOwnMessageRead.status, 403);

  const adminMarkingStudentMessageRead = await request(
    `/api/messages/${spoofedMessage.data.message.id}/read`,
    { token: adminToken, method: "PATCH" }
  );
  assert.equal(adminMarkingStudentMessageRead.status, 200);

  const adminSendingMessage = await request("/api/messages", {
    token: adminToken,
    method: "POST",
    body: {
      applicationId: "application-two",
      studentEmail: "student1@example.com",
      senderRole: "student",
      senderName: "Forged Student",
      message: "Admin message",
    },
  });
  assert.equal(adminSendingMessage.status, 201);
  assert.equal(adminSendingMessage.data.message.senderRole, "admin");
  assert.equal(
    adminSendingMessage.data.message.studentEmail,
    "student2@example.com"
  );

  const secondStudentOwnMessages = await request(
    "/api/messages/application/application-two",
    { token: secondStudentToken }
  );
  assert.equal(secondStudentOwnMessages.status, 200);
  assert.equal(secondStudentOwnMessages.data.length, 1);

  const studentReadingAnotherStudentsInbox = await request(
    "/api/messages/student/student2%40example.com",
    { token: studentToken }
  );
  assert.equal(studentReadingAnotherStudentsInbox.status, 403);

  const studentCoordinatorNotes = await request(
    "/api/coordinator/notes/application-one",
    { token: studentToken }
  );
  assert.equal(studentCoordinatorNotes.status, 403);

  const studentCoordinatorNote = await request("/api/coordinator/notes", {
    token: studentToken,
    method: "POST",
    body: {
      applicationId: "application-one",
      note: "Student cannot add a private note",
    },
  });
  assert.equal(studentCoordinatorNote.status, 403);

  const studentCoordinatorContact = await request("/api/coordinator/contacts", {
    token: studentToken,
    method: "POST",
    body: {
      applicationId: "application-one",
      contactType: "Phone call",
      outcome: "Call completed",
    },
  });
  assert.equal(studentCoordinatorContact.status, 403);

  const adminCoordinatorNotes = await request(
    "/api/coordinator/notes/application-one",
    { token: adminToken }
  );
  assert.equal(adminCoordinatorNotes.status, 200);

  const adminCoordinatorNote = await request("/api/coordinator/notes", {
    token: adminToken,
    method: "POST",
    body: {
      applicationId: "application-one",
      note: "Admin-only follow-up",
    },
  });
  assert.equal(adminCoordinatorNote.status, 201);

  const adminCoordinatorContact = await request("/api/coordinator/contacts", {
    token: adminToken,
    method: "POST",
    body: {
      applicationId: "application-one",
      contactType: "Phone call",
      outcome: "Call completed",
    },
  });
  assert.equal(adminCoordinatorContact.status, 201);

  const studentRegistrationWithAdminRole = await request(
    "/api/auth/register",
    {
      method: "POST",
      body: {
        name: "New Student",
        email: "new-student@example.com",
        password: "student-password",
        role: "admin",
      },
    }
  );
  assert.equal(studentRegistrationWithAdminRole.status, 201);
  assert.equal(studentRegistrationWithAdminRole.data.student.role, "student");
  assert.equal(
    Object.prototype.hasOwnProperty.call(
      studentRegistrationWithAdminRole.data.student,
      "password"
    ),
    false
  );

  const studentLogin = await request("/api/auth/login", {
    method: "POST",
    body: {
      email: "new-student@example.com",
      password: "student-password",
    },
  });
  assert.equal(studentLogin.status, 200);
  assert.equal(studentLogin.data.student.role, "student");
});
