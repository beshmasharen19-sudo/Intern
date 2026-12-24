const CareerOpportunity = require("../models/CareerOpportunity");

const defaultOpportunities = [
  {
    id: "coordinator-001",
    title: "Coordinator",
    company: "InternConnect",
    location: "Chennai",
    workMode: "Hybrid",
    jobType: "Full-time",
    salary: "As per company policy",
    description:
      "Coordinate communication between students and partner companies.",
    responsibilities:
      "Communicate with students\nConfirm application interest\nCoordinate with companies\nProvide application updates",
    status: "Published",
  },
];

async function seedDefaultCareerOpportunities() {
  for (const opportunity of defaultOpportunities) {
    await CareerOpportunity.updateOne(
      { id: opportunity.id },
      { $setOnInsert: opportunity },
      { upsert: true }
    );
  }
}

module.exports = seedDefaultCareerOpportunities;
