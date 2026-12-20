
import { Schema, model } from "mongoose";

export interface IRole {
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
}

const roleSchema = new Schema<IRole>(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    description: {
      type: String,
      default: "",
      trim: true,
    },

    permissions: {
      type: [String],
      default: [],
    },

    isSystem: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

const Role = model<IRole>("Role", roleSchema);

export default Role;
