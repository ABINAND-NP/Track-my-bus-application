import mongoose from "mongoose";
import { STOP_CATEGORIES } from "../data/indianStates.js";

const categoryValues = STOP_CATEGORIES.map((item) => item.value);

const busStopSchema = new mongoose.Schema(
  {
    stopName: {
      type: String,
      required: [true, "Bus stop name is required"],
      trim: true,
      index: true,
    },
    stopCode: {
      type: String,
      required: [true, "Stop code is required"],
      unique: true,
      uppercase: true,
      trim: true,
    },
    town: {
      type: String,
      required: [true, "Town, city, or panchayat is required"],
      trim: true,
    },
    landmark: {
      type: String,
      trim: true,
      default: "",
    },
    category: {
      type: String,
      enum: {
        values: categoryValues,
        message: "{VALUE} is not a valid stop category",
      },
      required: [true, "Stop category is required"],
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
      index: true,
    },
    district: {
      type: String,
      required: [true, "District is required"],
      trim: true,
      index: true,
    },
    latitude: {
      type: Number,
      required: [true, "Latitude is required"],
      min: -90,
      max: 90,
    },
    longitude: {
      type: Number,
      required: [true, "Longitude is required"],
      min: -180,
      max: 180,
    },
    approvalStatus: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "approved",
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    isConfirmed: {
      type: Boolean,
      default: true,
      index: true,
    },
    confirmedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    confirmedAt: {
      type: Date,
      default: null,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    creatorRole: {
      type: String,
      enum: ["admin", "platform_employee"],
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewerName: {
      type: String,
      default: "",
    },
    reviewRemarks: {
      type: String,
      trim: true,
      default: "",
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

busStopSchema.index({ stopName: "text", town: "text", stopCode: "text", landmark: "text" });

const BusStop = mongoose.models.BusStop || mongoose.model("BusStop", busStopSchema);

export default BusStop;
