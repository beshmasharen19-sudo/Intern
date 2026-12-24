const Internship = require("../models/Internship");
const defaultInternships = require("../../src/data/internships.json");

async function seedDefaultInternships() {
  for (const internship of defaultInternships) {
    await Internship.updateOne(
      { id: internship.id },
      {
        $setOnInsert: {
          ...internship,
          isDefault: true,
          isHidden: false,
        },
      },
      { upsert: true }
    );
  }
}

module.exports = seedDefaultInternships;
