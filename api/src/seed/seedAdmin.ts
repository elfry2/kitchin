
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import bcrypt from "bcryptjs";

import connectDB from "../config/db.js";
import User from "../models/User.js";
import Role from "../models/Role.js";

// Normal text prompt
const ask = async (
  rl: readline.Interface,
  question: string
): Promise<string> => {
  return (await rl.question(question)).trim();
};

// Hidden password prompt
const askHidden = (question: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (!stdin.isTTY || typeof stdin.setRawMode !== "function") {
      reject(
        new Error("A terminal is required for hidden password input.")
      );
      return;
    }

    stdout.write(question);

    let value = "";

    const cleanup = () => {
      stdin.removeListener("data", handleInput);
      stdin.setRawMode(false);
      stdin.pause();
      stdout.write("\n");
    };

    const handleInput = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\u0003") {
          cleanup();
          reject(new Error("Operation cancelled."));
          return;
        }

        if (char === "\r" || char === "\n") {
          cleanup();
          resolve(value);
          return;
        }

        if (char === "\u007f" || char === "\b") {
          if (value.length > 0) {
            value = [...value].slice(0, -1).join("");
            stdout.write("\b \b");
          }
          continue;
        }

        if (char >= " ") {
          value += char;
          stdout.write("*");
        }
      }
    };

    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    stdin.on("data", handleInput);
  });
};

const seedAdmin = async () => {
  try {
    await connectDB();

    // Find the existing Admin role
    const adminRole = await Role.findOne({ name: "Admin" });

    if (!adminRole) {
      throw new Error(
        'Admin role not found. Run "npm run seed:roles" first.'
      );
    }

    // Prevent creating multiple initial administrators
    const existingAdmin = await User.findOne({
      role: adminRole._id,
    });

    if (existingAdmin) {
      throw new Error(
        "An Admin account already exists. Seeder cancelled."
      );
    }

    const rl = readline.createInterface({
      input: stdin,
      output: stdout,
    });

    try {
      console.log("\n=== Initial Admin Account Setup ===\n");

      const username = (
        await ask(rl, "Username: ")
      ).toLowerCase();

      const email = (
        await ask(rl, "Email: ")
      ).toLowerCase();

      const fullName = await ask(rl, "Full Name: ");

      rl.close();

      if (!/^[a-z0-9_]{3,64}$/.test(username)) {
        throw new Error(
          "Username must contain 3-64 lowercase letters, numbers or underscores."
        );
      }

    //   if (
    //     email.length > 254 ||
    //     !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    //   ) {
    //     throw new Error("Please enter a valid email address.");
    //   }

      if (!fullName || fullName.length > 120) {
        throw new Error("Please enter a valid full name.");
      }

      const existingUser = await User.findOne({
        $or: [{ username }, { email }],
      });

      if (existingUser) {
        throw new Error(
          "Username or email is already registered."
        );
      }

      const password = await askHidden("Password: ");
      const confirmPassword = await askHidden(
        "Confirm Password: "
      );

    //   if (password.length < 8 || password.length > 128) {
    //     throw new Error(
    //       "Password must be between 8 and 128 characters."
    //     );
    //   }

      if (password !== confirmPassword) {
        throw new Error("Passwords do not match.");
      }

      // Hash password
      const hashedPassword = await bcrypt.hash(password, 12);

      // Create initial administrator
      await User.create({
        username,
        email,
        fullName,
        password: hashedPassword,
        role: adminRole._id,
        isActive: true,
      });

      console.log("\nAdmin account created successfully!");
      console.log(`Username: ${username}`);
      console.log(`Name: ${fullName}`);
      console.log("Role: Admin");

    } finally {
      rl.close();
    }

  } catch (error) {
    console.error(
      "\nAdmin seeding failed:",
      error instanceof Error ? error.message : error
    );

    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedAdmin();
