const express = require("express");
const { randomUUID } = require("crypto");
const Course = require("../models/Course");
const CourseEnrollment = require("../models/CourseEnrollment");
const Student = require("../models/Student");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();
const courseTextFields = [
  "title",
  "category",
  "description",
  "duration",
  "thumbnail",
  "thumbnailFileId",
  "thumbnailFileName",
  "status",
];
const validCourseStatuses = ["Published", "Unpublished"];

function validHttpUrl(value) {
  if (!value) return true;
  try {
    const protocol = new URL(value).protocol;
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

function validateCourse(input, partial = false) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Course details must be an object." };
  }

  const data = {};
  for (const field of courseTextFields) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    if (typeof input[field] !== "string") {
      return { error: `${field} must be text.` };
    }
    data[field] = input[field].trim();
    if (data[field].length > (field === "description" ? 10000 : 1000)) {
      return { error: `${field} is too long.` };
    }
  }

  if (input.lessons !== undefined) {
    if (!Array.isArray(input.lessons) || input.lessons.length > 100) {
      return { error: "Lessons must be a list of up to 100 items." };
    }
    data.lessons = [];
    for (const lesson of input.lessons) {
      if (
        !lesson ||
        typeof lesson !== "object" ||
        typeof lesson.title !== "string" ||
        !lesson.title.trim()
      ) {
        return { error: "Each lesson must have a title." };
      }
      const lessonData = {
        id:
          typeof lesson.id === "string" && lesson.id.trim()
            ? lesson.id.trim()
            : randomUUID(),
        title: lesson.title.trim(),
        videoUrl: typeof lesson.videoUrl === "string" ? lesson.videoUrl.trim() : "",
        videoFileId:
          typeof lesson.videoFileId === "string" ? lesson.videoFileId.trim() : "",
        videoFileName:
          typeof lesson.videoFileName === "string"
            ? lesson.videoFileName.trim()
            : "",
        materialUrl:
          typeof lesson.materialUrl === "string" ? lesson.materialUrl.trim() : "",
        materials: [],
      };
      if (
        lessonData.title.length > 300 ||
        lessonData.videoUrl.length > 2000 ||
        lessonData.videoFileId.length > 200 ||
        lessonData.videoFileName.length > 300 ||
        lessonData.materialUrl.length > 2000
      ) {
        return { error: "A lesson field is too long." };
      }
      if (
        !validHttpUrl(lessonData.videoUrl) ||
        !validHttpUrl(lessonData.materialUrl)
      ) {
        return { error: "Lesson URLs must use HTTP or HTTPS." };
      }
      if (lesson.materials !== undefined && !Array.isArray(lesson.materials)) {
        return { error: "Lesson materials must be a list." };
      }
      for (const material of lesson.materials || []) {
        if (
          !material ||
          typeof material !== "object" ||
          typeof material.title !== "string"
        ) {
          return { error: "Each material must have a title." };
        }
        const materialData = {
          id:
            typeof material.id === "string" && material.id.trim()
              ? material.id.trim()
              : randomUUID(),
          title: material.title.trim(),
          url: typeof material.url === "string" ? material.url.trim() : "",
          fileId: typeof material.fileId === "string" ? material.fileId.trim() : "",
          fileName:
            typeof material.fileName === "string"
              ? material.fileName.trim()
              : "",
          type: typeof material.type === "string" ? material.type.trim() : "",
        };
        if (
          materialData.title.length > 300 ||
          materialData.url.length > 2000 ||
          materialData.fileId.length > 200 ||
          materialData.fileName.length > 300 ||
          materialData.type.length > 200
        ) {
          return { error: "A course material field is too long." };
        }
        if (!validHttpUrl(materialData.url)) {
          return { error: "Material URLs must use HTTP or HTTPS." };
        }
        lessonData.materials.push(materialData);
      }
      data.lessons.push(lessonData);
    }
  }

  if (input.quiz !== undefined) {
    if (!input.quiz || typeof input.quiz !== "object" || Array.isArray(input.quiz)) {
      return { error: "Quiz details must be an object." };
    }
    const passingScore = Number(input.quiz.passingScore);
    if (
      !Number.isInteger(passingScore) ||
      passingScore < 1 ||
      passingScore > 100
    ) {
      return { error: "Quiz passing score must be between 1 and 100." };
    }
    if (
      !Array.isArray(input.quiz.questions) ||
      input.quiz.questions.length > 100
    ) {
      return { error: "Quiz questions must be a list of up to 100 items." };
    }
    const questions = [];
    for (const question of input.quiz.questions) {
      if (
        !question ||
        typeof question !== "object" ||
        typeof question.question !== "string" ||
        !question.question.trim() ||
        !Array.isArray(question.options) ||
        question.options.length !== 4 ||
        question.options.some(
          (option) => typeof option !== "string" || !option.trim()
        ) ||
        !Number.isInteger(question.correctAnswer) ||
        question.correctAnswer < 0 ||
        question.correctAnswer > 3
      ) {
        return {
          error: "Each quiz question needs four options and a correct answer.",
        };
      }
      if (question.question.trim().length > 1000) {
        return { error: "A quiz question is too long." };
      }
      if (question.options.some((option) => option.trim().length > 1000)) {
        return { error: "A quiz option is too long." };
      }
      questions.push({
        id:
          typeof question.id === "string" && question.id.trim()
            ? question.id.trim()
            : randomUUID(),
        question: question.question.trim(),
        options: question.options.map((option) => option.trim()),
        correctAnswer: question.correctAnswer,
      });
    }
    data.quiz = { passingScore, questions };
  }

  if (!partial && !data.title) {
    return { error: "Course title is required." };
  }
  if (partial && Object.keys(data).length === 0) {
    return { error: "At least one editable course field is required." };
  }
  if (data.status && !validCourseStatuses.includes(data.status)) {
    return { error: "Invalid course status." };
  }
  if (data.thumbnail?.startsWith("data:")) {
    return { error: "Store images as file references or URLs, not embedded data." };
  }
  if (!validHttpUrl(data.thumbnail)) {
    return { error: "Course thumbnail URLs must use HTTP or HTTPS." };
  }
  return { data };
}

function courseObject(course) {
  return course?.toObject ? course.toObject() : { ...course };
}

function studentCourse(course, includeLessons = false) {
  const data = courseObject(course);
  if (!includeLessons) {
    return {
      id: data.id,
      title: data.title,
      category: data.category,
      description: data.description,
      duration: data.duration,
      thumbnail: data.thumbnail,
      thumbnailFileId: data.thumbnailFileId,
      thumbnailFileName: data.thumbnailFileName,
      lessonCount: data.lessons?.length || 0,
    };
  }
  data.quiz = {
    passingScore: data.quiz?.passingScore ?? 70,
    questions: (data.quiz?.questions || []).map(
      ({ id, question, options }) => ({ id, question, options })
    ),
  };
  return data;
}

async function findEnrollment(courseId, studentId) {
  return CourseEnrollment.findOne({ courseId, studentId });
}

router.get("/", async (req, res) => {
  try {
    const courses = await Course.find({ status: "Published" })
      .sort({ createdAt: -1 })
      .select("-__v");
    res.json(courses.map((course) => studentCourse(course, false)));
  } catch (error) {
    console.error("Fetch published courses error:", error);
    res.status(500).json({ message: "Unable to load courses." });
  }
});

router.get(
  "/admin",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const courses = await Course.find()
        .sort({ createdAt: -1 })
        .select("-__v");
      const managedCourses = await Promise.all(
        courses.map(async (course) => ({
          ...courseObject(course),
          enrollmentCount: await CourseEnrollment.countDocuments({
            courseId: course.id,
          }),
        }))
      );
      res.json(managedCourses);
    } catch (error) {
      console.error("Fetch managed courses error:", error);
      res.status(500).json({ message: "Unable to load managed courses." });
    }
  }
);

router.post(
  "/",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { data, error } = validateCourse(req.body);
    if (error) return res.status(400).json({ message: error });
    if (!Array.isArray(data.lessons) || data.lessons.length === 0) {
      return res.status(400).json({ message: "Add at least one course lesson." });
    }

    try {
      const course = await Course.create({
        ...data,
        id:
          typeof req.body.id === "string" && req.body.id.trim()
            ? req.body.id.trim()
            : randomUUID(),
        status: data.status || "Published",
      });
      res.status(201).json({ success: true, course });
    } catch (createError) {
      if (createError.code === 11000) {
        return res.status(409).json({ message: "Course ID already exists." });
      }
      console.error("Create course error:", createError);
      res.status(500).json({ message: "Unable to create course." });
    }
  }
);

router.patch(
  "/:courseId",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { data, error } = validateCourse(req.body, true);
    if (error) return res.status(400).json({ message: error });
    if (data.title !== undefined && !data.title) {
      return res.status(400).json({ message: "Course title cannot be blank." });
    }
    if (
      data.lessons !== undefined &&
      data.lessons.length === 0
    ) {
      return res.status(400).json({ message: "Add at least one course lesson." });
    }

    try {
      const course = await Course.findOneAndUpdate(
        { id: req.params.courseId },
        { $set: data },
        { new: true, runValidators: true }
      ).select("-__v");
      if (!course) return res.status(404).json({ message: "Course not found." });
      res.json({ success: true, course });
    } catch (updateError) {
      console.error("Update course error:", updateError);
      res.status(500).json({ message: "Unable to update course." });
    }
  }
);

router.patch(
  "/:courseId/status",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { status } = req.body || {};
    if (!validCourseStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid course status." });
    }
    try {
      const course = await Course.findOneAndUpdate(
        { id: req.params.courseId },
        { $set: { status } },
        { new: true, runValidators: true }
      ).select("-__v");
      if (!course) return res.status(404).json({ message: "Course not found." });
      res.json({ success: true, course });
    } catch (error) {
      console.error("Update course status error:", error);
      res.status(500).json({ message: "Unable to update course status." });
    }
  }
);

router.delete(
  "/:courseId",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const course = await Course.findOneAndDelete({ id: req.params.courseId });
      if (!course) return res.status(404).json({ message: "Course not found." });
      await CourseEnrollment.deleteMany({ courseId: req.params.courseId });
      res.json({ success: true });
    } catch (error) {
      console.error("Delete course error:", error);
      res.status(500).json({ message: "Unable to delete course." });
    }
  }
);

router.post(
  "/import",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const legacyCourses = req.body?.courses;
    const legacyEnrollments = req.body?.enrollments;
    if (
      !Array.isArray(legacyCourses) ||
      legacyCourses.length > 100 ||
      !Array.isArray(legacyEnrollments) ||
      legacyEnrollments.length > 1000
    ) {
      return res.status(400).json({
        message: "Import requires up to 100 courses and 1,000 enrollments.",
      });
    }

    const result = {
      courses: { imported: 0, alreadyPresent: 0, conflicts: 0, failed: 0 },
      enrollments: { imported: 0, alreadyPresent: 0, conflicts: 0, failed: 0 },
    };

    for (const legacy of legacyCourses) {
      const { data, error } = validateCourse(legacy);
      if (
        error ||
        typeof legacy.id !== "string" ||
        !legacy.id.trim() ||
        !data.lessons?.length
      ) {
        result.courses.conflicts += 1;
        continue;
      }

      try {
        const existing = await Course.findOne({ id: legacy.id.trim() });
        if (existing) {
          const matches = Object.entries(data).every(([field, value]) =>
            JSON.stringify(existing[field] ?? null) ===
            JSON.stringify(value ?? null)
          );
          result.courses[matches ? "alreadyPresent" : "conflicts"] += 1;
          continue;
        }
        await Course.create({ ...data, id: legacy.id.trim() });
        result.courses.imported += 1;
      } catch (error) {
        console.error("Import legacy course error:", error);
        result.courses.failed += 1;
      }
    }

    for (const legacy of legacyEnrollments) {
      if (
        !legacy ||
        typeof legacy !== "object" ||
        typeof legacy.id !== "string" ||
        !legacy.id.trim() ||
        typeof legacy.courseId !== "string" ||
        typeof legacy.studentEmail !== "string" ||
        !Array.isArray(legacy.completedLessons)
      ) {
        result.enrollments.conflicts += 1;
        continue;
      }

      try {
        const [course, student] = await Promise.all([
          Course.findOne({ id: legacy.courseId }),
          Student.findOne({
            email: legacy.studentEmail.trim().toLowerCase(),
          }).select("name email"),
        ]);
        if (
          !course ||
          !student ||
          legacy.completedLessons.some(
            (lessonId) =>
              typeof lessonId !== "string" ||
              !course.lessons.some((lesson) => lesson.id === lessonId)
          )
        ) {
          result.enrollments.conflicts += 1;
          continue;
        }

        const enrollmentData = {
          id: legacy.id.trim(),
          courseId: course.id,
          studentId: student._id.toString(),
          studentName: student.name,
          studentEmail: student.email,
          completedLessons: [...new Set(legacy.completedLessons)],
        };
        const existing = await CourseEnrollment.findOne({
          id: enrollmentData.id,
        });
        if (existing) {
          const matches =
            existing.courseId === enrollmentData.courseId &&
            existing.studentId === enrollmentData.studentId &&
            JSON.stringify(existing.completedLessons || []) ===
              JSON.stringify(enrollmentData.completedLessons);
          result.enrollments[matches ? "alreadyPresent" : "conflicts"] += 1;
          continue;
        }
        const duplicate = await CourseEnrollment.findOne({
          courseId: enrollmentData.courseId,
          studentId: enrollmentData.studentId,
        });
        if (duplicate) {
          result.enrollments.conflicts += 1;
          continue;
        }
        const enrollment = await CourseEnrollment.create(enrollmentData);
        if (
          legacy.enrolledAt &&
          !Number.isNaN(Date.parse(legacy.enrolledAt))
        ) {
          enrollment.enrolledAt = new Date(legacy.enrolledAt);
          await enrollment.save();
        }
        result.enrollments.imported += 1;
      } catch (error) {
        console.error("Import legacy course enrollment error:", error);
        result.enrollments.failed += 1;
      }
    }

    res.json({ success: true, ...result });
  }
);

router.get(
  "/enrollments/mine",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    try {
      const enrollments = await CourseEnrollment.find({
        studentId: req.user.id,
      }).sort({ enrolledAt: -1 });
      const result = await Promise.all(
        enrollments.map(async (enrollment) => {
          const course = await Course.findOne({ id: enrollment.courseId });
          return {
            ...courseObject(enrollment),
            course: course ? studentCourse(course, true) : null,
          };
        })
      );
      res.json(result.filter((item) => item.course));
    } catch (error) {
      console.error("Fetch student course enrollments error:", error);
      res.status(500).json({ message: "Unable to load your courses." });
    }
  }
);

router.post(
  "/enrollments",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    const courseId =
      typeof req.body?.courseId === "string" ? req.body.courseId.trim() : "";
    if (!courseId || courseId.length > 200) {
      return res.status(400).json({ message: "A valid course ID is required." });
    }
    try {
      const course = await Course.findOne({
        id: courseId,
        status: "Published",
      });
      if (!course) {
        return res.status(404).json({ message: "Course is not available." });
      }
      const existing = await findEnrollment(courseId, req.user.id);
      if (existing) {
        return res.status(409).json({ message: "You are already enrolled." });
      }
      const enrollment = await CourseEnrollment.create({
        id: randomUUID(),
        courseId,
        studentId: req.user.id,
        studentName: req.user.name,
        studentEmail: req.user.email,
        completedLessons: [],
      });
      res.status(201).json({ success: true, enrollment });
    } catch (createError) {
      if (createError.code === 11000) {
        return res.status(409).json({ message: "You are already enrolled." });
      }
      console.error("Create course enrollment error:", createError);
      res.status(500).json({ message: "Unable to enroll in course." });
    }
  }
);

router.get(
  "/:courseId/enrollments",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const enrollments = await CourseEnrollment.find({
        courseId: req.params.courseId,
      }).sort({ enrolledAt: -1 });
      res.json(enrollments);
    } catch (error) {
      console.error("Fetch course students error:", error);
      res.status(500).json({ message: "Unable to load enrolled students." });
    }
  }
);

router.patch(
  "/:courseId/progress",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    const { lessonId, completed } = req.body || {};
    if (
      typeof lessonId !== "string" ||
      !lessonId.trim() ||
      typeof completed !== "boolean"
    ) {
      return res.status(400).json({
        message: "Lesson ID and completion state are required.",
      });
    }
    try {
      const [course, enrollment] = await Promise.all([
        Course.findOne({ id: req.params.courseId }),
        findEnrollment(req.params.courseId, req.user.id),
      ]);
      if (!course || !enrollment) {
        return res.status(404).json({ message: "Course enrollment not found." });
      }
      if (!course.lessons.some((lesson) => lesson.id === lessonId)) {
        return res.status(404).json({ message: "Lesson not found." });
      }
      const completedLessons = new Set(enrollment.completedLessons || []);
      if (completed) completedLessons.add(lessonId);
      else completedLessons.delete(lessonId);
      enrollment.completedLessons = [...completedLessons];
      await enrollment.save();
      res.json({ success: true, enrollment });
    } catch (error) {
      console.error("Update course progress error:", error);
      res.status(500).json({ message: "Unable to update course progress." });
    }
  }
);

router.post(
  "/:courseId/quiz-attempts",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    const answers = req.body?.answers;
    if (!Array.isArray(answers) || answers.some((answer) => !Number.isInteger(answer))) {
      return res.status(400).json({ message: "Quiz answers are invalid." });
    }
    try {
      const [course, enrollment] = await Promise.all([
        Course.findOne({ id: req.params.courseId }),
        findEnrollment(req.params.courseId, req.user.id),
      ]);
      if (!course || !enrollment) {
        return res.status(404).json({ message: "Course enrollment not found." });
      }
      const lessons = course.lessons || [];
      if (
        lessons.length === 0 ||
        !lessons.every((lesson) =>
          enrollment.completedLessons?.includes(lesson.id)
        )
      ) {
        return res.status(403).json({
          message: "Complete every lesson before taking the quiz.",
        });
      }
      const questions = course.quiz?.questions || [];
      if (questions.length === 0 || answers.length !== questions.length) {
        return res.status(400).json({ message: "Quiz answers are incomplete." });
      }
      if (
        answers.some(
          (answer, index) =>
            answer < 0 || answer > 3 || !questions[index]
        )
      ) {
        return res.status(400).json({ message: "Quiz answers are invalid." });
      }
      const correct = questions.reduce(
        (total, question, index) =>
          total + (answers[index] === question.correctAnswer ? 1 : 0),
        0
      );
      const score = Math.round((correct / questions.length) * 100);
      const passingScore = course.quiz.passingScore;
      const attempt = {
        id: randomUUID(),
        score,
        passingScore,
        passed: score >= passingScore,
        answers,
        submittedAt: new Date(),
      };
      enrollment.quizAttempts.push(attempt);
      await enrollment.save();
      res.status(201).json({ success: true, attempt });
    } catch (error) {
      console.error("Submit course quiz error:", error);
      res.status(500).json({ message: "Unable to submit quiz." });
    }
  }
);

router.get(
  "/:courseId/quiz-attempts/mine",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    try {
      const enrollment = await findEnrollment(
        req.params.courseId,
        req.user.id
      );
      if (!enrollment) {
        return res.status(404).json({ message: "Course enrollment not found." });
      }
      res.json(enrollment.quizAttempts || []);
    } catch (error) {
      console.error("Fetch course quiz attempts error:", error);
      res.status(500).json({ message: "Unable to load quiz results." });
    }
  }
);

router.get(
  "/:courseId/learn",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    try {
      const [course, enrollment] = await Promise.all([
        Course.findOne({ id: req.params.courseId }),
        findEnrollment(req.params.courseId, req.user.id),
      ]);
      if (!course || !enrollment) {
        return res.status(404).json({ message: "Course enrollment not found." });
      }
      res.json({
        course: studentCourse(course, true),
        enrollment,
      });
    } catch (error) {
      console.error("Load course learning data error:", error);
      res.status(500).json({ message: "Unable to load course lessons." });
    }
  }
);

module.exports = router;
