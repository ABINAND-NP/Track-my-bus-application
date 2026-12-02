import mongoose from "mongoose";

const expiryNotificationSchema = new mongoose.Schema(
  {
    busId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Bus",
      required: true,
      index: true,
    },
    busNumber: {
      type: String,
      required: true,
      trim: true,
    },
    busName: {
      type: String,
      default: null,
    },
    serviceProviderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    documentType: {
      type: String,
      required: true,
    },
    documentLabel: {
      type: String,
      required: true,
    },
    expiryDate: {
      type: Date,
      required: true,
      index: true,
    },
    daysRemaining: {
      type: Number,
      required: true,
    },
    severity: {
      type: String,
      enum: ["expired", "expiring_soon"],
      required: true,
      index: true,
    },
    lastCheckedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

expiryNotificationSchema.index({ busId: 1, documentType: 1 }, { unique: true });

const ExpiryNotification =
  mongoose.models.ExpiryNotification ||
  mongoose.model("ExpiryNotification", expiryNotificationSchema);

export default ExpiryNotification;
