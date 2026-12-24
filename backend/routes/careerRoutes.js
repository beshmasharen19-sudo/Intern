const express = require("express");
const { randomUUID } = require("crypto");
const CareerOpportunity = require("../models/CareerOpportunity");
const CareerApplication = require("../models/CareerApplication");
const Student = require("../models/Student");
const {
  authenticate,
  authorizeRoles,
} = require("../middleware/authMiddleware");

const router = express.Router();
const opportunityFields = [
  "title",
  "company",
  "location",
  "workMode",
  "jobType",
  "salary",
  "description",
  "responsibilities",
  "status",
];
const applicationFields = [
  "phone",
  "skills",
  "education",
  "experience",
  "coverLetter",
  "profileImageId",
  "resumeId",
];
const applicationStatuses = ["New", "Responded", "Completed"];
const maxFieldLengths = {
  title: 300,
  company: 300,
  location: 300,
  workMode: 100,
  jobType: 100,
  salary: 300,
  description: 10000,
  responsibilities: 10000,
  status: 30,
  phone: 100,
  skills: 10000,
  education: 10000,
  experience: 10000,
  coverLetter: 10000,
  profileImageId: 200,
  resumeId: 200,
};

function validateTextFields(input, fields) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Request details must be an object." };
  }

  const data = {};
  for (const field of fields) {
    if (!Object.prototype.hasOwnProperty.call(input, field)) continue;
    if (typeof input[field] !== "string") {
      return { error: `${field} must be text.` };
    }
    data[field] = input[field].trim();
    if (data[field].length > maxFieldLengths[field]) {
      return { error: `${field} is too long.` };
    }
  }
  return { data };
}

function publicApplication(application) {
  const data = application.toObject
    ? application.toObject()
    : { ...application };
  delete data.privateNotes;
  return data;
}

router.get("/opportunities", async (req, res) => {
  try {
    const opportunities = await CareerOpportunity.find({
      status: "Published",
    })
      .sort({ createdAt: -1 })
      .select("-__v");
    res.json(opportunities);
  } catch (error) {
    console.error("Fetch published career opportunities error:", error);
    res.status(500).json({
      message: "Unable to load career opportunities.",
    });
  }
});

router.get(
  "/opportunities/admin",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const opportunities = await CareerOpportunity.find()
        .sort({ createdAt: -1 })
        .select("-__v");
      res.json(opportunities);
    } catch (error) {
      console.error("Fetch managed career opportunities error:", error);
      res.status(500).json({
        message: "Unable to load managed career opportunities.",
      });
    }
  }
);

router.post(
  "/opportunities",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { data, error } = validateTextFields(
      req.body,
      opportunityFields
    );
    if (error) return res.status(400).json({ message: error });
    if (!data.title || !data.company) {
      return res.status(400).json({
        message: "Career title and company are required.",
      });
    }
    if (data.status && !["Published", "Unpublished"].includes(data.status)) {
      return res.status(400).json({ message: "Invalid career status." });
    }

    try {
      const opportunity = await CareerOpportunity.create({
        ...data,
        id:
          typeof req.body.id === "string" && req.body.id.trim()
            ? req.body.id.trim()
            : randomUUID(),
      });
      res.status(201).json({ success: true, opportunity });
    } catch (createError) {
      if (createError.code === 11000) {
        return res.status(409).json({
          message: "A career opportunity with this ID already exists.",
        });
      }
      console.error("Create career opportunity error:", createError);
      res.status(500).json({
        message: "Unable to create career opportunity.",
      });
    }
  }
);

router.patch(
  "/opportunities/:id",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { data, error } = validateTextFields(
      req.body,
      opportunityFields
    );
    if (error) return res.status(400).json({ message: error });
    if (Object.keys(data).length === 0) {
      return res.status(400).json({
        message: "At least one editable field is required.",
      });
    }
    if (
      (data.title !== undefined && !data.title) ||
      (data.company !== undefined && !data.company)
    ) {
      return res.status(400).json({
        message: "Career title and company cannot be blank.",
      });
    }
    if (data.status && !["Published", "Unpublished"].includes(data.status)) {
      return res.status(400).json({ message: "Invalid career status." });
    }

    try {
      const opportunity = await CareerOpportunity.findOneAndUpdate(
        { id: req.params.id },
        { $set: data },
        { new: true, runValidators: true }
      ).select("-__v");
      if (!opportunity) {
        return res.status(404).json({
          message: "Career opportunity not found.",
        });
      }
      res.json({ success: true, opportunity });
    } catch (updateError) {
      console.error("Update career opportunity error:", updateError);
      res.status(500).json({
        message: "Unable to update career opportunity.",
      });
    }
  }
);

router.delete(
  "/opportunities/:id",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const opportunity = await CareerOpportunity.findOneAndDelete({
        id: req.params.id,
      });
      if (!opportunity) {
        return res.status(404).json({
          message: "Career opportunity not found.",
        });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Delete career opportunity error:", error);
      res.status(500).json({
        message: "Unable to delete career opportunity.",
      });
    }
  }
);

router.get(
  "/applications/mine",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    try {
      const applications = await CareerApplication.find({
        studentId: req.user.id,
      })
        .sort({ createdAt: -1 })
        .select("-privateNotes -__v");
      res.json(applications.map(publicApplication));
    } catch (error) {
      console.error("Fetch student career applications error:", error);
      res.status(500).json({
        message: "Unable to load your career applications.",
      });
    }
  }
);

router.get(
  "/applications",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const applications = await CareerApplication.find()
        .sort({ createdAt: -1 })
        .select("-__v");
      res.json(applications);
    } catch (error) {
      console.error("Fetch career applications error:", error);
      res.status(500).json({
        message: "Unable to load career applications.",
      });
    }
  }
);

router.post(
  "/applications",
  authenticate,
  authorizeRoles("student"),
  async (req, res) => {
    const { data, error } = validateTextFields(req.body, applicationFields);
    if (error) return res.status(400).json({ message: error });
    if (
      !data.phone ||
      typeof req.body.jobId !== "string" ||
      !req.body.jobId.trim()
    ) {
      return res.status(400).json({
        message: "Phone number and career opportunity are required.",
      });
    }
    if (req.body.jobId.trim().length > 200) {
      return res.status(400).json({
        message: "Career opportunity ID is too long.",
      });
    }

    try {
      const opportunity = await CareerOpportunity.findOne({
        id: req.body.jobId.trim(),
        status: "Published",
      });
      if (!opportunity) {
        return res.status(404).json({
          message: "Career opportunity is no longer available.",
        });
      }

      const existing = await CareerApplication.findOne({
        studentId: req.user.id,
        jobId: opportunity.id,
      });
      if (existing) {
        return res.status(409).json({
          message: "You have already applied for this career opportunity.",
        });
      }

      const application = await CareerApplication.create({
        ...data,
        id: randomUUID(),
        studentId: req.user.id,
        studentName: req.user.name,
        studentEmail: req.user.email,
        name: req.user.name,
        email: req.user.email,
        jobId: opportunity.id,
        jobTitle: opportunity.title,
        company: opportunity.company,
        status: "New",
        response: "",
        privateNotes: [],
      });
      res.status(201).json({
        success: true,
        application: publicApplication(application),
      });
    } catch (createError) {
      if (createError.code === 11000) {
        return res.status(409).json({
          message: "You have already applied for this career opportunity.",
        });
      }
      console.error("Create career application error:", createError);
      res.status(500).json({
        message: "Unable to submit career application.",
      });
    }
  }
);

router.post(
  "/applications/import",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const records = req.body?.applications;
    if (!Array.isArray(records) || records.length > 100) {
      return res.status(400).json({
        message: "Import must contain an array of up to 100 applications.",
      });
    }

    const result = { imported: 0, alreadyPresent: 0, conflicts: 0, failed: 0 };
    const validStatuses = ["New", "Responded", "Completed"];

    for (const legacy of records) {
      if (
        !legacy ||
        typeof legacy !== "object" ||
        typeof legacy.id !== "string" ||
        !legacy.id.trim() ||
        typeof legacy.email !== "string" ||
        !legacy.email.trim() ||
        typeof legacy.jobTitle !== "string" ||
        !legacy.jobTitle.trim()
      ) {
        result.conflicts += 1;
        continue;
      }

      const email = legacy.email.trim().toLowerCase();
      const status = legacy.status || "New";
      if (!validStatuses.includes(status)) {
        result.conflicts += 1;
        continue;
      }

      try {
        const student = await Student.findOne({ email }).select(
          "name email"
        );
        if (!student) {
          result.conflicts += 1;
          continue;
        }

        const legacyNotes = Array.isArray(legacy.privateNotes)
          ? legacy.privateNotes
          : [];
        if (
          legacyNotes.some(
            (note) =>
              !note ||
              typeof note.note !== "string" ||
              !note.note.trim()
          )
        ) {
          result.conflicts += 1;
          continue;
        }

        const applicationData = {
          id: legacy.id.trim(),
          studentId: student._id.toString(),
          studentName: student.name,
          studentEmail: student.email,
          name: student.name,
          email: student.email,
          phone: typeof legacy.phone === "string" ? legacy.phone.trim() : "",
          jobId: `legacy:${legacy.id.trim()}`,
          jobTitle: legacy.jobTitle.trim(),
          company: typeof legacy.company === "string" ? legacy.company.trim() : "",
          skills: typeof legacy.skills === "string" ? legacy.skills.trim() : "",
          education:
            typeof legacy.education === "string" ? legacy.education.trim() : "",
          experience:
            typeof legacy.experience === "string" ? legacy.experience.trim() : "",
          coverLetter:
            typeof legacy.coverLetter === "string"
              ? legacy.coverLetter.trim()
              : "",
          profileImageId:
            typeof legacy.profileImageId === "string"
              ? legacy.profileImageId.trim()
              : "",
          resumeId:
            typeof legacy.resumeId === "string" ? legacy.resumeId.trim() : "",
          status,
          response:
            typeof legacy.response === "string" ? legacy.response.trim() : "",
          respondedAt: legacy.respondedAt || undefined,
          privateNotes: legacyNotes.map((note) => ({
            id:
              typeof note.id === "string" && note.id.trim()
                ? note.id.trim()
                : randomUUID(),
            note: note.note.trim(),
            createdAt: note.createdAt || new Date(),
            createdBy:
              typeof note.createdBy === "string" ? note.createdBy : "",
          })),
        };

        const existing = await CareerApplication.findOne({
          id: applicationData.id,
        });
        if (existing) {
          const matches = [
            "studentId",
            "jobTitle",
            "company",
            "phone",
            "skills",
            "education",
            "experience",
            "coverLetter",
            "status",
            "response",
          ].every((field) => existing[field] === applicationData[field]);
          result[matches ? "alreadyPresent" : "conflicts"] += 1;
          continue;
        }

        const duplicate = await CareerApplication.findOne({
          studentId: applicationData.studentId,
          jobId: applicationData.jobId,
        });
        if (duplicate) {
          result.conflicts += 1;
          continue;
        }

        if (
          applicationData.phone.length > 100 ||
          applicationData.jobTitle.length > 300 ||
          applicationData.company.length > 300 ||
          applicationData.response.length > 10000 ||
          applicationData.privateNotes.some((note) => note.note.length > 5000)
        ) {
          result.conflicts += 1;
          continue;
        }

        const application = await CareerApplication.create(applicationData);
        if (legacy.createdAt && !Number.isNaN(Date.parse(legacy.createdAt))) {
          application.createdAt = new Date(legacy.createdAt);
          await application.save();
        }
        result.imported += 1;
      } catch (error) {
        console.error("Import legacy career application error:", error);
        result.failed += 1;
      }
    }

    res.json({
      success: true,
      ...result,
    });
  }
);

router.patch(
  "/applications/:id/status",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    const { status } = req.body || {};
    if (!applicationStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid career application status." });
    }
    try {
      const application = await CareerApplication.findOneAndUpdate(
        { id: req.params.id },
        { $set: { status } },
        { new: true, runValidators: true }
      ).select("-__v");
      if (!application) {
        return res.status(404).json({ message: "Career application not found." });
      }
      res.json({ success: true, application });
    } catch (error) {
      console.error("Update career application status error:", error);
      res.status(500).json({
        message: "Unable to update career application status.",
      });
    }
  }
);

router.patch(
  "/applications/:id/response",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    if (
      typeof req.body?.response !== "string" ||
      !req.body.response.trim() ||
      req.body.response.trim().length > 10000
    ) {
      return res.status(400).json({
        message: "A response message is required.",
      });
    }
    try {
      const application = await CareerApplication.findOneAndUpdate(
        { id: req.params.id },
        {
          $set: {
            response: req.body.response.trim(),
            respondedAt: new Date(),
            status: "Responded",
          },
        },
        { new: true, runValidators: true }
      ).select("-__v");
      if (!application) {
        return res.status(404).json({ message: "Career application not found." });
      }
      res.json({ success: true, application });
    } catch (error) {
      console.error("Save career response error:", error);
      res.status(500).json({
        message: "Unable to save career application response.",
      });
    }
  }
);

router.get(
  "/applications/:id/notes",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const application = await CareerApplication.findOne({
        id: req.params.id,
      }).select("privateNotes");
      if (!application) {
        return res.status(404).json({ message: "Career application not found." });
      }
      res.json(application.privateNotes || []);
    } catch (error) {
      console.error("Fetch private career notes error:", error);
      res.status(500).json({
        message: "Unable to load private career notes.",
      });
    }
  }
);

router.post(
  "/applications/:id/notes",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    if (
      typeof req.body?.note !== "string" ||
      !req.body.note.trim() ||
      req.body.note.trim().length > 5000
    ) {
      return res.status(400).json({ message: "A private note is required." });
    }
    try {
      const application = await CareerApplication.findOne({
        id: req.params.id,
      });
      if (!application) {
        return res.status(404).json({ message: "Career application not found." });
      }
      const note = {
        id: randomUUID(),
        note: req.body.note.trim(),
        createdAt: new Date(),
        createdBy: req.user.name,
      };
      application.privateNotes.push(note);
      await application.save();
      res.status(201).json({ success: true, note });
    } catch (error) {
      console.error("Create private career note error:", error);
      res.status(500).json({
        message: "Unable to save private career note.",
      });
    }
  }
);

router.delete(
  "/applications/:id",
  authenticate,
  authorizeRoles("admin"),
  async (req, res) => {
    try {
      const application = await CareerApplication.findOneAndDelete({
        id: req.params.id,
      });
      if (!application) {
        return res.status(404).json({ message: "Career application not found." });
      }
      res.json({ success: true });
    } catch (error) {
      console.error("Delete career application error:", error);
      res.status(500).json({
        message: "Unable to delete career application.",
      });
    }
  }
);

module.exports = router;
