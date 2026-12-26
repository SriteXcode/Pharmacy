import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["superadmin", "owner", "staff"],
      default: "owner",
      required: true,
    },
    accessLevel: {
      type: String,
      enum: ["admin", "stock_only"],
      default: "admin",
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: String,
      default: "",
      trim: true,
    },
    pharmacyId: {
      type: Schema.Types.ObjectId,
      ref: "Pharmacy",
      default: null,
    },
  },
  { timestamps: true }
);

export type UserDocument = InferSchemaType<typeof UserSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
};

const existingUserModel = mongoose.models.User as
  | Model<UserDocument>
  | undefined;

const roleEnumValues = (
  existingUserModel?.schema.path("role") as
    | { enumValues?: string[] }
    | undefined
)?.enumValues;

if (
  existingUserModel &&
  (!existingUserModel.schema.path("accessLevel") ||
    !existingUserModel.schema.path("isActive") ||
    !existingUserModel.schema.path("createdBy") ||
    !roleEnumValues?.includes("staff"))
) {
  mongoose.deleteModel("User");
}

export const User: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument>) ||
  mongoose.model<UserDocument>("User", UserSchema);
