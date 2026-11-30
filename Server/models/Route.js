import mongoose from "mongoose";

// Sub-schema for individual bus stops in a route sequence
const routeStopSchema = new mongoose.Schema(
  {
    stopOrder: {
      type: Number,
      required: [true, "Stop sequence order is required"],
    },
    stopName: {
      type: String,
      required: [true, "Stop name is required"],
      trim: true,
    },
    district: {
      type: String,
      trim: true,
      default: "",
    },
    isMajorStop: {
      type: Boolean,
      default: false, // True for major bus stands/hubs (served by LS, FP, and Ordinary)
    },
    fareStage: {
      type: Number,
      default: 0,
    },
    landmark: {
      type: String,
      trim: true,
      default: "",
    },
    estimatedTimeFromOriginMinutes: {
      type: Number,
      default: 0,
    },
  },
  { _id: true }
);

const routeSchema = new mongoose.Schema(
  {
    routeName: {
      type: String,
      required: [true, "Route name is required"],
      trim: true,
    },
    routeCode: {
      type: String,
      required: [true, "Route code is required"],
      unique: true,
      uppercase: true,
      trim: true,
    },
    serviceCategory: {
      type: String,
      enum: {
        values: ["intra_district", "inter_district"],
        message: "{VALUE} is not a valid category. Must be 'intra_district' or 'inter_district'",
      },
      default: "intra_district",
    },
    serviceType: {
      type: String,
      enum: {
        values: [
          "ordinary",
          "limited_stop", // LS
          "fast_passenger", // FP
          "city_circular",
          "super_fast",
          "express",
        ],
        message: "{VALUE} is not a valid service type",
      },
      required: [true, "Service type is required (e.g. ordinary, limited_stop, fast_passenger)"],
    },
    operatingState: {
      type: String,
      trim: true,
      default: "Kerala",
    },
    operatingDistrict: {
      type: String,
      trim: true,
      default: "Kannur",
    },
    // Origin stand details
    originStand: {
      name: {
        type: String,
        required: [true, "Origin bus stand name is required"],
        trim: true,
      },
      cityOrTown: { type: String, trim: true, default: "" },
      district: { type: String, trim: true, default: "" },
      state: { type: String, trim: true, default: "" },
    },
    // Destination stand details
    destinationStand: {
      name: {
        type: String,
        required: [true, "Destination bus stand name is required"],
        trim: true,
      },
      cityOrTown: { type: String, trim: true, default: "" },
      district: { type: String, trim: true, default: "" },
      state: { type: String, trim: true, default: "" },
    },
    viaRoute: {
      type: String,
      trim: true,
      default: "", // e.g. "Via Thottada, Edakkad, Dharmadom"
    },
    totalDistanceKm: {
      type: Number,
      default: 0,
    },
    estimatedDuration: {
      type: String,
      trim: true,
      default: "", // e.g. "45 mins", "1 hr 15 mins"
    },
    // Predefined ordered bus stops along this corridor
    stops: {
      type: [routeStopSchema],
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.length >= 2;
        },
        message: "A route must contain at least 2 bus stops (origin and destination).",
      },
    },
    // Approval Lifecycle Workflow
    approvalStatus: {
      type: String,
      enum: {
        values: ["pending_approval", "approved", "rejected"],
        message: "{VALUE} is not a valid approval status",
      },
      default: "pending_approval",
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Created by platform employee reference is required"],
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    adminFeedback: {
      type: String,
      trim: true,
      default: "",
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

// Helpful text indexes for search by route name, stands, stops, or district
routeSchema.index({
  routeName: "text",
  "originStand.name": "text",
  "destinationStand.name": "text",
  operatingDistrict: "text",
});

const Route = mongoose.models.Route || mongoose.model("Route", routeSchema);

export default Route;

