import mongoose from "mongoose";

// Sub-schema for individual uploaded business documents
const companyDocumentSchema = new mongoose.Schema(
  {
    documentType: {
      type: String,
      enum: {
        values: [
          "incorporation_certificate",
          "pan_card",
          "gst_certificate",
          "address_proof",
          "authorisation_letter",
          "other",
        ],
        message: "{VALUE} is not a valid document type",
      },
      required: [true, "Document type is required"],
    },
    fileUrl: {
      type: String,
      required: [true, "Document file URL or path is required"],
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
      default: "",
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
  },
  { _id: true }
);

// Sub-schema for review decision history
const reviewHistorySchema = new mongoose.Schema(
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
      enum: ["approved", "rejected", "resubmission_required"],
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

// Sub-schema for past submission archives when updated/resubmitted
const submissionArchiveSchema = new mongoose.Schema(
  {
    submittedAt: {
      type: Date,
      default: Date.now,
    },
    companyName: String,
    businessType: String,
    panNumber: String,
    documents: [companyDocumentSchema],
    previousStatus: String,
    previousRemarks: String,
  },
  { _id: true }
);

const companySchema = new mongoose.Schema(
  {
    // ── Ownership Association ────────────────────────────────────────────────
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: [true, "Service Provider owner ID is required"],
      unique: true, // One company registration per Service Provider account
      index: true,
    },

    // ── A. Company Information ───────────────────────────────────────────────
    companyName: {
      type: String,
      required: [true, "Company name is required"],
      trim: true,
      index: true,
    },
    businessType: {
      type: String,
      required: [true, "Business type is required"],
      enum: {
        values: [
          "Sole Proprietorship",
          "Partnership",
          "Private Limited",
          "Public Limited",
          "LLP",
          "Other",
        ],
        message: "{VALUE} is not a valid business type",
      },
    },
    registrationNumber: {
      type: String,
      trim: true,
      default: null, // Optional for Sole Proprietorship, required for Pvt Ltd/LLP
    },
    panNumber: {
      type: String,
      required: [true, "Company / Proprietor PAN number is required"],
      uppercase: true,
      trim: true,
      match: [/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/, "Please provide a valid 10-character PAN number"],
    },
    gstin: {
      type: String,
      uppercase: true,
      trim: true,
      default: null,
    },
    yearOfEstablishment: {
      type: Number,
      required: [true, "Year of establishment is required"],
      min: [1900, "Year must be 1900 or later"],
      max: [new Date().getFullYear(), "Year cannot be in the future"],
    },
    companyEmail: {
      type: String,
      required: [true, "Company email address is required"],
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid company email address"],
    },
    companyPhone: {
      type: String,
      required: [true, "Company phone number is required"],
      trim: true,
    },
    businessAddress: {
      type: String,
      required: [true, "Registered business address is required"],
      trim: true,
    },
    state: {
      type: String,
      required: [true, "State is required"],
      trim: true,
    },
    district: {
      type: String,
      required: [true, "District is required"],
      trim: true,
    },
    pinCode: {
      type: String,
      required: [true, "PIN Code is required"],
      trim: true,
      match: [/^[0-9]{6}$/, "Please provide a valid 6-digit PIN code"],
    },

    // ── B. Owner / Authorised Representative Information ─────────────────────
    ownerInfo: {
      fullName: {
        type: String,
        required: [true, "Authorised representative full name is required"],
        trim: true,
      },
      designation: {
        type: String,
        required: [true, "Authorised representative designation is required"],
        trim: true,
      },
      contactNumber: {
        type: String,
        required: [true, "Authorised representative contact number is required"],
        trim: true,
      },
      email: {
        type: String,
        required: [true, "Authorised representative email is required"],
        lowercase: true,
        trim: true,
        match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Please provide a valid representative email address"],
      },
    },

    // ── C. Uploaded Verification Documents ───────────────────────────────────
    documents: {
      type: [companyDocumentSchema],
      validate: {
        validator: function (v) {
          return Array.isArray(v) && v.length >= 2;
        },
        message: "At least 2 supporting business documents (Registration & PAN) must be provided.",
      },
    },

    // ── Registration Status & Workflow Lifecycle ─────────────────────────────
    registrationStatus: {
      type: String,
      enum: {
        values: [
          "not_submitted",
          "pending",
          "under_review",
          "approved",
          "rejected",
          "resubmission_required",
        ],
        message: "{VALUE} is not a valid company registration status",
      },
      default: "pending",
      index: true,
    },

    submissionDate: {
      type: Date,
      default: Date.now,
    },
    lastUpdatedDate: {
      type: Date,
      default: Date.now,
    },

    // Current review conclusion details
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
    rejectionReason: {
      type: String,
      trim: true,
      default: "",
    },
    correctionRemarks: {
      type: String,
      trim: true,
      default: "",
    },
    reviewedAt: {
      type: Date,
      default: null,
    },

    // Complete audit log of all decisions (Admin or Platform Employee)
    reviewHistory: [reviewHistorySchema],

    // Archived snapshots of previous submissions
    submissionHistory: [submissionArchiveSchema],
  },
  {
    timestamps: true,
  }
);

// Helpful text indexes for search by company name, PAN, email, or district
companySchema.index({
  companyName: "text",
  panNumber: "text",
  companyEmail: "text",
  district: "text",
});

const Company = mongoose.models.Company || mongoose.model("Company", companySchema);

export default Company;

