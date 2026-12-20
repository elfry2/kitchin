
import dotenv from "dotenv";
dotenv.config();

import mongoose from "mongoose";
import connectDB from "../config/db.js";
import Role from "../models/Role.js";
import { ADMIN_PERMISSION, PERMISSIONS } from "../utils/permissions.js";

const seedRoles = async () => {
  try {
    await connectDB();

    const roles = [
      {
        name: "Admin",
        description: "Full access to all application features and settings.",
        permissions: [ADMIN_PERMISSION],
        isSystem: true,
      },
      {
        name: "Standard User",
        description: "Basic access to the application and personal profile.",
        permissions: [
          PERMISSIONS.DASHBOARD_READ,
          PERMISSIONS.PROFILE_READ,
          PERMISSIONS.PROFILE_UPDATE,
        ],
        isSystem: true,
      },
    ];

    for (const role of roles) {
      const result = await Role.updateOne(
        { name: role.name },
        {
          $setOnInsert: role,
        },
        { upsert: true }
      );

      if (result.upsertedCount > 0) {
        console.log(`Created role: ${role.name}`);
      } else {
        console.log(`Role already exists: ${role.name}`);
      }
    }

    console.log("Role seeding completed successfully!");
  } catch (error) {
    console.error("Role seeding failed:", error);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedRoles();
