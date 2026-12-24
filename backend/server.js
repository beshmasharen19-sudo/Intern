
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const dns = require("dns");
const seedDefaultInternships = require("./services/seedDefaultInternships");
const seedDefaultCareerOpportunities = require("./services/seedDefaultCareerOpportunities");

require("dotenv").config();

dns.setServers(["8.8.8.8", "8.8.4.4"]);

const app = express();

app.use(cors());
app.use(express.json());

// Test route
app.get("/", (req, res) => {
  res.send("InternConnect Backend is running!");
});

// Authentication routes
app.use("/api/auth", require("./routes/authRoutes"));
// Application routes
app.use("/api/applications", require("./routes/applicationRoutes"));
app.use("/api/messages", require("./routes/messageRoutes"));
app.use("/api/coordinator", require("./routes/coordinatorRoutes"));
app.use("/api/internships", require("./routes/internshipRoutes"));
app.use("/api/careers", require("./routes/careerRoutes"));
app.use("/api/courses", require("./routes/courseRoutes"));
app.use("/api/students", require("./routes/studentRoutes"));
app.use("/api/settings", require("./routes/settingsRoutes"));
app.use("/api/reviews", require("./routes/reviewRoutes"));
app.use("/api/support/enquiries", require("./routes/supportEnquiryRoutes"));
app.use("/api/companies", require("./routes/companyRoutes"));

app.use("/api", (req, res) => {
  res.status(404).json({ message: "API endpoint not found." });
});

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);

  console.error("Unhandled request error:", error);
  const status = Number(error.status || error.statusCode);
  if (status === 400 && error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON request body." });
  }
  return res.status(500).json({ message: "An unexpected server error occurred." });
});

// Start server after MongoDB connects
const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
      throw new Error("MONGO_URI or JWT_SECRET is missing in .env");
    }

    await mongoose.connect(process.env.MONGO_URI);

    await seedDefaultInternships();
    await seedDefaultCareerOpportunities();
    console.log("MongoDB connected successfully!");

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Backend startup failed:", error.message);
    process.exit(1);
  }
}

startServer();
