const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");
const express = require("express");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = "test-only-in-memory-signing-key";

const Student = require("../models/Student");
const Course = require("../models/Course");
const CourseEnrollment = require("../models/CourseEnrollment");

const studentId = "64a000000000000000000001";
const secondStudentId = "64a000000000000000000002";
const adminId = "64a000000000000000000003";
const accounts = new Map([
  [studentId, { _id: studentId, name: "Student One", email: "one@example.com", role: "student" }],
  [secondStudentId, { _id: secondStudentId, name: "Student Two", email: "two@example.com", role: "student" }],
  [adminId, { _id: adminId, name: "Admin", email: "admin@example.com", role: "admin" }],
]);

const courses = [
  {
    id: "course-one",
    title: "Test Course",
    category: "Programming",
    description: "Course description",
    duration: "2 weeks",
    status: "Published",
    lessons: [{ id: "lesson-one", title: "Lesson One", videoUrl: "" }],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: "question-one",
          question: "Correct answer?",
          options: ["Correct", "Wrong", "Wrong", "Wrong"],
          correctAnswer: 0,
        },
      ],
    },
  },
];
const enrollments = [];

function listQuery(records) {
  return {
    sort() {
      return this;
    },
    select() {
      return Promise.resolve(records);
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
  };
}

Student.findById = (id) => ({
  select: async () => accounts.get(String(id)) || null,
});
Student.findOne = (filter) => ({
  select: async () =>
    [...accounts.values()].find((item) => item.email === filter.email) || null,
});

Course.find = (filter = {}) =>
  listQuery(
    courses.filter((item) =>
      Object.entries(filter).every(([key, value]) => item[key] === value)
    )
  );
Course.findOne = async (filter) =>
  courses.find((item) =>
    Object.entries(filter).every(([key, value]) => item[key] === value)
  ) || null;
Course.create = async (data) => {
  const course = { ...data };
  courses.push(course);
  return course;
};
Course.findOneAndUpdate = (filter, update) => {
  const course = courses.find((item) => item.id === filter.id);
  if (course) Object.assign(course, update.$set || update);
  return singleQuery(course || null);
};
Course.findOneAndDelete = async (filter) => {
  const index = courses.findIndex((item) => item.id === filter.id);
  return index < 0 ? null : courses.splice(index, 1)[0];
};

CourseEnrollment.find = (filter = {}) =>
  listQuery(
    enrollments.filter((item) =>
      Object.entries(filter).every(([key, value]) => item[key] === value)
    )
  );
CourseEnrollment.findOne = async (filter) =>
  enrollments.find((item) =>
    Object.entries(filter).every(([key, value]) => item[key] === value)
  ) || null;
CourseEnrollment.countDocuments = async (filter) =>
  enrollments.filter((item) =>
    Object.entries(filter).every(([key, value]) => item[key] === value)
  ).length;
CourseEnrollment.create = async (data) => {
  if (
    enrollments.some(
      (item) =>
        item.courseId === data.courseId && item.studentId === data.studentId
    )
  ) {
    const error = new Error("duplicate enrollment");
    error.code = 11000;
    throw error;
  }
  const enrollment = {
    ...data,
    completedLessons: data.completedLessons || [],
    quizAttempts: [],
    save: async function save() {
      return this;
    },
  };
  enrollments.push(enrollment);
  return enrollment;
};
CourseEnrollment.deleteMany = async (filter) => {
  const beforeCount = enrollments.length;
  for (let index = enrollments.length - 1; index >= 0; index -= 1) {
    if (enrollments[index].courseId === filter.courseId) {
      enrollments.splice(index, 1);
    }
  }
  return { deletedCount: beforeCount - enrollments.length };
};

const app = express();
app.use(express.json());
app.use("/api/courses", require("../routes/courseRoutes"));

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

test("course APIs enforce enrollment ownership and grade quizzes server-side", async () => {
  const studentToken = token(studentId);
  const secondStudentToken = token(secondStudentId);
  const adminToken = token(adminId);

  const publicCourses = await request("/api/courses");
  assert.equal(publicCourses.data[0].lessonCount, 1);
  assert.equal("lessons" in publicCourses.data[0], false);
  assert.equal("quiz" in publicCourses.data[0], false);
  assert.equal(
    (await request("/api/courses/admin", { userToken: studentToken })).status,
    403
  );
  assert.equal(
    (await request("/api/courses", {
      userToken: studentToken,
      method: "POST",
      body: { title: "Forbidden" },
    })).status,
    403
  );
  assert.equal(
    (await request("/api/courses/course-one/learn", {
      userToken: studentToken,
    })).status,
    404
  );

  const enrolled = await request("/api/courses/enrollments", {
    userToken: studentToken,
    method: "POST",
    body: { courseId: "course-one" },
  });
  assert.equal(enrolled.status, 201);
  assert.equal(enrolled.data.enrollment.studentName, "Student One");

  const learningData = await request("/api/courses/course-one/learn", {
    userToken: studentToken,
  });
  assert.equal(learningData.status, 200);
  assert.equal(
    "correctAnswer" in learningData.data.course.quiz.questions[0],
    false
  );

  const blockedQuiz = await request(
    "/api/courses/course-one/quiz-attempts",
    {
      userToken: studentToken,
      method: "POST",
      body: { answers: [0] },
    }
  );
  assert.equal(blockedQuiz.status, 403);

  const progress = await request("/api/courses/course-one/progress", {
    userToken: studentToken,
    method: "PATCH",
    body: { lessonId: "lesson-one", completed: true },
  });
  assert.equal(progress.status, 200);

  const attempt = await request("/api/courses/course-one/quiz-attempts", {
    userToken: studentToken,
    method: "POST",
    body: { answers: [0] },
  });
  assert.equal(attempt.status, 201);
  assert.equal(attempt.data.attempt.score, 100);
  assert.equal(attempt.data.attempt.passed, true);

  assert.deepEqual(
    (await request("/api/courses/enrollments/mine", {
      userToken: secondStudentToken,
    })).data,
    []
  );
  const adminCourses = await request("/api/courses/admin", {
    userToken: adminToken,
  });
  assert.equal(adminCourses.data[0].enrollmentCount, 1);
  const studentList = await request("/api/courses/course-one/enrollments", {
    userToken: studentToken,
  });
  assert.equal(studentList.status, 403);

  const legacyCourse = {
    id: "legacy-course",
    title: "Legacy Course",
    category: "Programming",
    description: "Imported course",
    duration: "1 week",
    status: "Published",
    lessons: [{ id: "legacy-lesson", title: "Legacy Lesson" }],
    quiz: {
      passingScore: 70,
      questions: [
        {
          id: "legacy-question",
          question: "Question?",
          options: ["One", "Two", "Three", "Four"],
          correctAnswer: 1,
        },
      ],
    },
  };
  const legacyEnrollment = {
    id: "legacy-enrollment",
    courseId: legacyCourse.id,
    studentEmail: "one@example.com",
    completedLessons: ["legacy-lesson"],
  };
  const imported = await request("/api/courses/import", {
    userToken: adminToken,
    method: "POST",
    body: { courses: [legacyCourse], enrollments: [legacyEnrollment] },
  });
  assert.equal(imported.status, 200);
  assert.equal(imported.data.courses.imported, 1);
  assert.equal(imported.data.enrollments.imported, 1);
  const repeatedImport = await request("/api/courses/import", {
    userToken: adminToken,
    method: "POST",
    body: { courses: [legacyCourse], enrollments: [legacyEnrollment] },
  });
  assert.equal(repeatedImport.data.courses.alreadyPresent, 1);
  assert.equal(repeatedImport.data.enrollments.alreadyPresent, 1);
});
