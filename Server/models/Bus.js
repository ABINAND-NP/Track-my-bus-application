import mongoose from "mongoose";

export const BUS_DOCUMENT_TYPES = {
  rc_certificate: { label: "RC Certificate", required: true },
  insurance_certificate: { label: "Insurance Certificate", required: true },
  fitness_certificate: { label: "Fitness Certificate", required: true },
  puc_certificate: { label: "Pollution Under Control (PUC) Certificate", required: true },
  bus_permit: { label: "Bus Permit", required: true },
  road_tax_receipt: { label: "Road Tax Receipt", required: false },
};

const busDocumentSchema = new mongoose.Schema(
  {
    documentType: {
      type: String,
      enum: {
        values: Object.keys(BUS_DOCUMENT_TYPES),
        message: "{VALUE} is not a valid bus document type",
      },
      required: [true, "Document type is required"],
    },
    documentLabel: {
      type: String,
      trim: true,
      required: [true, "Document label is required"],
    },
    fileUrl: {
      type: String,
      required: [true, "Document file URL is required"],
      trim: true,
    },
    fileName: {
      type: String,
      required: [true, "Original file name is required"],
      trim: true,
    },
    fileSize: {
      type: String,
      default: "",
    },
    mimeType: {
      type: String,
      enum: {
        values: ["image/jpeg", "image/png", "application/pdf"],
        message: "Only JPG, JPEG, PNG, and PDF files are allowed",
      },
      required: [true, "Document MIME type is required"],
    },
    expiryDate: {
      type: Date,
      required: [true, "Document expiry date is required"],
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
    },
    verificationStatus: {
      type: String,
      enum: ["pending", "verified", "rejected"],
      default: "pending",
    },
    lastExpiryReminderSentAt: {
      type: Date,
      default: null,
    },
  },
  { _id: true }
);

const busReviewHistorySchema = new mongoose.Schema(
  {
    reviewerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reviewerRole: {
      type: String,
      enum: ["admin", "platform_employee"],
      required: true,
    },
    reviewerName: {
      type: String,
      default: "Reviewer",
    },
    decision: {
      type: String,
      enum: ["approved", "rejected"],
      required: true,
    },
    remarks: {
      type: String,
      trim: true,
      default: "",
    },
    reviewedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const busSchema = new mongoose.Schema(
  {
    // ── Primary Service Category ─────────────────────────────────────────────
    serviceCategory: {
      type: String,
      enum: {
        values: ["intra_district", "inter_district"],
        message: "{VALUE} is not a valid service category. Must be 'intra_district' or 'inter_district'",
      },
      required: [true, "Service category is required (intra_district or inter_district)"],
      index: true,
    },

    // ── Basic Vehicle Identification (Common to all buses) ───────────────────
    busNumber: {
      type: String, // License Plate: e.g. "KL-13-AB-1234"
      required: [true, "Bus registration number is required"],
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    fleetCode: {
      type: String, // e.g. "TB-101", "EXP-44"
      trim: true,
      uppercase: true,
      default: null,
    },
    busName: {
      type: String, // e.g. "Malabar Express", "Airavat Club"
      trim: true,
      default: null,
    },

    // ── Ownership & Association ──────────────────────────────────────────────
    serviceProviderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Service provider ID is required"],
      index: true,
    },
    companyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Company",
      default: null,
      index: true,
    },

    // ── Technical Specifications (Common) ────────────────────────────────────
    busMake: {
      type: String, // "Ashok Leyland", "Tata", "Eicher", "Volvo", "BharatBenz", "Scania"
      required: [true, "Bus manufacturer/make is required"],
      trim: true,
    },
    busModel: {
      type: String, // "Viking", "Starbus", "9600", etc.
      trim: true,
      default: "",
    },
    airConditioning: {
      type: String,
      enum: {
        values: ["AC", "NON_AC"],
        message: "{VALUE} must be either 'AC' or 'NON_AC'",
      },
      default: "NON_AC",
      required: [true, "Air conditioning specification is required"],
    },
    totalCapacity: {
      type: Number,
      required: [true, "Total seating capacity is required"],
      min: [10, "Capacity must be at least 10 seats"],
      max: [80, "Capacity cannot exceed 80 seats"],
    },

    // ── INTRA-DISTRICT SPECIFIC FIELDS ───────────────────────────────────────
    // For local buses operating exclusively within ONE district (e.g. Kannur, Kerala)
    // NOTE: Seat reservation / booking is strictly excluded for intra-district buses
    intraDistrictDetails: {
      operatingState: {
        type: String,
        trim: true,
        default: null,
      },
      operatingDistrict: {
        type: String,
        trim: true,
        default: null, // e.g. "Kannur"
      },
      serviceType: {
        type: String,
        enum: ["ordinary", "city_circular", "limited_stop", "fast_passenger"],
        default: "ordinary",
      },
      originTown: {
        type: String,
        trim: true,
        default: null, // e.g. "Kannur Old Bus Stand"
      },
      destinationTown: {
        type: String,
        trim: true,
        default: null, // e.g. "Thalassery New Stand"
      },
      viaRoute: { 
        type: String,
        trim: true,
        default: null, // e.g. "Via NH 66 Coastal Road"
      },
      localStops: [
        {
          type: String,
          trim: true,
        },
      ],
    },

    // ── INTER-DISTRICT / INTERSTATE SPECIFIC FIELDS ──────────────────────────
    // For long-distance buses crossing district/state boundaries (e.g. Kannur -> Bangalore)
    interDistrictDetails: {
      seatingType: {
        type: String,
        enum: ["seater", "semi_sleeper", "sleeper", "seater_cum_sleeper"],
        default: "seater",
      },
      seatingLayout: {
        type: String,
        enum: ["2+2", "2+1", "1+2"],
        default: "2+2",
      },
      origin: {
        state: { type: String, trim: true, default: "" },
        district: { type: String, trim: true, default: "" },
        city: { type: String, trim: true, default: "" }, // e.g. "Kannur"
      },
      destination: {
        state: { type: String, trim: true, default: "" },
        district: { type: String, trim: true, default: "" },
        city: { type: String, trim: true, default: "" }, // e.g. "Bangalore"
      },
      majorStops: [
        {
          type: String,
          trim: true,
        },
      ],
      estimatedDuration: {
        type: String,
        trim: true,
        default: null, // e.g. "8 hrs 30 mins"
      },
      amenities: {
        hasWifi: { type: Boolean, default: false },
        hasChargingPoint: { type: Boolean, default: true },
        hasReadingLight: { type: Boolean, default: true },
        hasBlanket: { type: Boolean, default: false },
        hasWaterBottle: { type: Boolean, default: false },
        hasEmergencyExit: { type: Boolean, default: true },
      },
    },

    // ── Vehicle Compliance Documents ─────────────────────────────────────────
    documents: {
      type: [busDocumentSchema],
      default: [],
    },
    documentsLocked: {
      type: Boolean,
      default: false,
    },

    // ── Registration Request & Verification Lifecycle ────────────────────────
    approvalStatus: {
      type: String,
      enum: {
        values: ["pending", "approved", "rejected"],
        message: "{VALUE} is not a valid bus approval status",
      },
      default: "pending",
      index: true,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewerRole: {
      type: String,
      enum: ["admin", "platform_employee", null],
      default: null,
    },
    reviewerName: {
      type: String,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
    },
    reviewHistory: [busReviewHistorySchema],

    // ── Operational Status ───────────────────────────────────────────────────
    status: {
      type: String,
      enum: {
        values: ["active", "maintenance", "idle"],
        message: "{VALUE} is not a valid bus status",
      },
      default: "active",
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent re-compilation during hot reloads
const Bus = mongoose.models.Bus || mongoose.model("Bus", busSchema);

export default Bus;

