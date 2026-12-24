const readline = require("readline");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
require("dotenv").config();

const Student = require("../models/Student");

function ask(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askPassword() {
  const input = process.stdin;

  if (!input.isTTY || typeof input.setRawMode !== "function") {
    throw new Error("Run this command in an interactive terminal.");
  }

  return new Promise((resolve, reject) => {
    let password = "";
    process.stdout.write("Admin password (minimum 12 characters): ");
    input.setRawMode(true);
    input.resume();

    function finish(error) {
      input.setRawMode(false);
      input.pause();
      input.removeListener("data", handleInput);
      process.stdout.write("\n");

      if (error) {
        reject(error);
      } else {
        resolve(password);
      }
    }

    function handleInput(data) {
      const character = data.toString();

      if (character === "\u0003") {
        finish(new Error("Admin setup cancelled."));
      } else if (character === "\r" || character === "\n") {
        finish();
      } else if (character === "\u007f" || character === "\b") {
        password = password.slice(0, -1);
      } else {
        password += character;
      }
    }

    input.on("data", handleInput);
  });
}

async function createAdmin() {
  if (!process.env.MONGO_URI || !process.env.JWT_SECRET) {
    throw new Error("MONGO_URI or JWT_SECRET is missing from backend/.env.");
  }

  const email = (await ask("Admin email: ")).toLowerCase();
  const password = await askPassword();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Enter a valid admin email address.");
  }

  if (password.length < 12) {
    throw new Error("Admin password must contain at least 12 characters.");
  }

  await mongoose.connect(process.env.MONGO_URI);

  const existingAdmin = await Student.findOne({ role: "admin" });
  if (existingAdmin) {
    throw new Error(
      "An administrator already exists. The one-time admin setup cannot be reused."
    );
  }

  const existingAccount = await Student.findOne({ email });

  if (existingAccount) {
    throw new Error(
      "An account with this email already exists. Admin setup did not change it."
    );
  }

  await Student.create({
    name: "Administrator",
    email,
    password: await bcrypt.hash(password, 12),
    role: "admin",
  });

  console.log("Admin account created successfully.");
}

createAdmin()
  .catch((error) => {
    console.error("Admin account setup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
