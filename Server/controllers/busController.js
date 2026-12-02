import fs from "fs";
import Bus, { BUS_DOCUMENT_TYPES } from "../models/Bus.js";
import Company from "../models/Company.js";
import ExpiryNotification from "../models/ExpiryNotification.js";
import Notification from "../models/Notification.js";
import {
  computeDaysRemaining,
  EXPIRY_WINDOW_DAYS,
  runBusDocumentExpiryCheck,
} from "../utils/expiryChecker.js";
import {
  sendBusDocumentExpiryEmail,
  sendBusReviewDecisionEmail,
  sendDirectEmail,
} from "../utils/emailService.js";

/**
 * Helper to safely parse JSON fields sent via multipart/form-data
 */
const parseMaybeJson = (val, fallback = null) => {
  if (val === undefined || val === null || val === "") return fallback;
  if (typeof val === "object") return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
};

/**
 * Cleanup uploaded files on disk if validation fails
 */
const cleanupUploadedFiles = (filesObj) => {
  if (!filesObj) return;
  Object.values(filesObj)
    .flat()
    .forEach((file) => {
      if (file?.path && fs.existsSync(file.path)) {
        fs.unlink(file.path, () => {});
      }
    });
};

/**
 * Resolve effective Service Provider owner ID for a user
 */
const getProviderOwnerId = (user) => {
  if (user.role === "provider_hr" && user.serviceProviderId) {
    return user.serviceProviderId;
  }
  return user._id;
};

/**
 * @desc    Submit a Bus Registration Request (Pending Verification by Admin/Platform Employee)
 * @route   POST /api/buses/register
 * @access  Private (Service Provider & Admin)
 */
export const registerBus = async (req, res) => {
  const uploadedFiles = req.files || {};

  try {
    const {
      serviceCategory,
      busNumber,
      fleetCode,
      busName,
      busMake,
      busModel,
      airConditioning,
      totalCapacity,
      status,
    } = req.body;

    const intraDistrictDetails = parseMaybeJson(req.body.intraDistrictDetails, {});
    const interDistrictDetails = parseMaybeJson(req.body.interDistrictDetails, {});
    const expiryDatesMap = parseMaybeJson(req.body.expiryDates, {});

    // ── 0. Strict Company Approval Gate ──────────────────────────────────────
    const ownerId = getProviderOwnerId(req.user);
    let verifiedCompany = null;

    if (req.user.role !== "admin") {
      verifiedCompany = await Company.findOne({ ownerId });

      if (!verifiedCompany) {
        cleanupUploadedFiles(uploadedFiles);
        return res.status(403).json({
          success: false,
          code: "COMPANY_NOT_REGISTERED",
          message:
            "Bus Registration blocked: You have not registered your company yet. Please register your company first under Company Registration to become an approved business partner.",
        });
      }

      if (verifiedCompany.registrationStatus !== "approved") {
        cleanupUploadedFiles(uploadedFiles);
        let statusMessage =
          "Your company registration is awaiting verification by Platform Admin or Platform Employee.";
        if (verifiedCompany.registrationStatus === "under_review") {
          statusMessage = "Your company registration is currently under review.";
        } else if (verifiedCompany.registrationStatus === "rejected") {
          statusMessage = `Your company registration was rejected. Reason: "${
            verifiedCompany.rejectionReason || "Requirements not met"
          }". Please update and resubmit your company registration.`;
        } else if (verifiedCompany.registrationStatus === "resubmission_required") {
          statusMessage = `Corrections were requested for your company registration. Remarks: "${verifiedCompany.correctionRemarks}". Please update details and resubmit.`;
        }

        return res.status(403).json({
          success: false,
          code: "COMPANY_NOT_APPROVED",
          registrationStatus: verifiedCompany.registrationStatus,
          message: `Bus Registration blocked: ${statusMessage}`,
        });
      }
    }

    // ── 1. Validate Category ────────────────────────────────────────────────
    if (!serviceCategory || !["intra_district", "inter_district"].includes(serviceCategory)) {
      cleanupUploadedFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: "Please choose a valid service category: 'intra_district' or 'inter_district'.",
      });
    }

    // ── 2. Validate Basic Shared Vehicle Details ────────────────────────────
    if (!busNumber || !busNumber.trim()) {
      cleanupUploadedFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: "Bus registration plate number is required.",
      });
    }

    if (!busMake || !busMake.trim()) {
      cleanupUploadedFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: "Bus manufacturer/make (e.g. Ashok Leyland, Tata, Volvo) is required.",
      });
    }

    if (!totalCapacity || Number(totalCapacity) < 10) {
      cleanupUploadedFiles(uploadedFiles);
      return res.status(400).json({
        success: false,
        message: "Total capacity is required and must be at least 10 seats.",
      });
    }

    const normalizedBusNumber = busNumber.trim().toUpperCase();

    // Check if duplicate bus plate exists
    const existingBus = await Bus.findOne({ busNumber: normalizedBusNumber });
    if (existingBus) {
      cleanupUploadedFiles(uploadedFiles);
      const statusText =
        existingBus.approvalStatus === "pending"
          ? "already has a pending registration request"
          : existingBus.approvalStatus === "approved"
          ? "is already registered"
          : "already exists in a previous request";
      return res.status(400).json({
        success: false,
        message: `A bus with registration number "${normalizedBusNumber}" ${statusText}.`,
      });
    }

    // ── 3. Category-Specific Validation ─────────────────────────────────────
    let cleanedIntraDetails = null;
    let cleanedInterDetails = null;

    if (serviceCategory === "intra_district") {
      const {
        operatingState,
        operatingDistrict,
        serviceType,
        originTown,
        destinationTown,
        viaRoute,
        localStops,
      } = intraDistrictDetails || {};

      if (!operatingDistrict || !operatingDistrict.trim()) {
        cleanupUploadedFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: "Operating district is required for Intra-District service (e.g. Kannur).",
        });
      }

      if (!originTown || !originTown.trim()) {
        cleanupUploadedFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: "Starting town/stand inside the district is required.",
        });
      }

      if (!destinationTown || !destinationTown.trim()) {
        cleanupUploadedFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: "Destination town/stand inside the district is required.",
        });
      }

      const parsedLocalStops = Array.isArray(localStops)
        ? localStops.map((s) => s.trim()).filter(Boolean)
        : typeof localStops === "string"
        ? localStops.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      cleanedIntraDetails = {
        operatingState: operatingState?.trim() || "Kerala",
        operatingDistrict: operatingDistrict.trim(),
        serviceType: serviceType || "ordinary",
        originTown: originTown.trim(),
        destinationTown: destinationTown.trim(),
        viaRoute: viaRoute?.trim() || null,
        localStops: parsedLocalStops,
      };
    } else {
      const {
        seatingType,
        seatingLayout,
        origin,
        destination,
        majorStops,
        estimatedDuration,
        amenities,
      } = interDistrictDetails || {};

      if (!origin?.city || !origin.city.trim()) {
        cleanupUploadedFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: "Starting location city/town is required for Inter-District service.",
        });
      }

      if (!destination?.city || !destination.city.trim()) {
        cleanupUploadedFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: "Destination location city/town is required for Inter-District service.",
        });
      }

      const parsedMajorStops = Array.isArray(majorStops)
        ? majorStops.map((s) => s.trim()).filter(Boolean)
        : typeof majorStops === "string"
        ? majorStops.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      cleanedInterDetails = {
        seatingType: seatingType || "seater",
        seatingLayout: seatingLayout || "2+2",
        origin: {
          state: origin.state?.trim() || "",
          district: origin.district?.trim() || "",
          city: origin.city.trim(),
        },
        destination: {
          state: destination.state?.trim() || "",
          district: destination.district?.trim() || "",
          city: destination.city.trim(),
        },
        majorStops: parsedMajorStops,
        estimatedDuration: estimatedDuration?.trim() || null,
        amenities: {
          hasWifi: !!amenities?.hasWifi,
          hasChargingPoint: amenities?.hasChargingPoint !== false,
          hasReadingLight: amenities?.hasReadingLight !== false,
          hasBlanket: !!amenities?.hasBlanket,
          hasWaterBottle: !!amenities?.hasWaterBottle,
          hasEmergencyExit: amenities?.hasEmergencyExit !== false,
        },
      };
    }

    // ── 4. Validate Vehicle Compliance Documents & Expiry Dates ───────────────
    const assembledDocuments = [];

    for (const [docType, meta] of Object.entries(BUS_DOCUMENT_TYPES)) {
      const fileArr = uploadedFiles[docType];
      const file = Array.isArray(fileArr) && fileArr.length > 0 ? fileArr[0] : null;
      const rawExpiry =
        expiryDatesMap?.[docType] || req.body[`expiry_${docType}`] || null;

      if (meta.required) {
        if (!file) {
          cleanupUploadedFiles(uploadedFiles);
          return res.status(400).json({
            success: false,
            message: `${meta.label} file (JPG, JPEG, PNG, or PDF) is required.`,
          });
        }
        if (!rawExpiry) {
          cleanupUploadedFiles(uploadedFiles);
          return res.status(400).json({
            success: false,
            message: `Expiry date for ${meta.label} is required.`,
          });
        }
      }

      // Optional document (e.g. Road Tax Receipt): validate pairing if partially supplied
      if (!meta.required) {
        if (file && !rawExpiry) {
          cleanupUploadedFiles(uploadedFiles);
          return res.status(400).json({
            success: false,
            message: `Please provide the expiry date for ${meta.label}.`,
          });
        }
        if (!file && rawExpiry) {
          cleanupUploadedFiles(uploadedFiles);
          return res.status(400).json({
            success: false,
            message: `Please upload the ${meta.label} file if entering its expiry date.`,
          });
        }
        if (!file && !rawExpiry) continue;
      }

      const parsedExpiry = new Date(rawExpiry);
      if (Number.isNaN(parsedExpiry.getTime())) {
        cleanupUploadedFiles(uploadedFiles);
        return res.status(400).json({
          success: false,
          message: `Invalid expiry date provided for ${meta.label}.`,
        });
      }

      assembledDocuments.push({
        documentType: docType,
        documentLabel: meta.label,
        fileUrl: `/uploads/bus-documents/${file.filename}`,
        fileName: file.originalname,
        fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
        mimeType: file.mimetype,
        expiryDate: parsedExpiry,
        uploadedAt: new Date(),
        verificationStatus: "pending",
      });
    }

    // ── 5. Instantiate & Save as Pending Registration Request ───────────────
    const newBus = new Bus({
      serviceCategory,
      busNumber: normalizedBusNumber,
      fleetCode: fleetCode?.trim().toUpperCase() || null,
      busName: busName?.trim() || null,
      serviceProviderId: ownerId,
      companyId: verifiedCompany?._id || null,
      busMake: busMake.trim(),
      busModel: busModel?.trim() || "",
      airConditioning: airConditioning || "NON_AC",
      totalCapacity: Number(totalCapacity),
      intraDistrictDetails: cleanedIntraDetails,
      interDistrictDetails: cleanedInterDetails,
      documents: assembledDocuments,
      documentsLocked: false,
      approvalStatus: "pending",
      submittedAt: new Date(),
      status: status || "active",
    });

    await newBus.save();

    // Notify Admin and Platform Employees of new bus registration request
    try {
      const categoryLabel =
        serviceCategory === "intra_district" ? "Intra-District" : "Inter-District";
      const companyText = verifiedCompany?.companyName
        ? ` (${verifiedCompany.companyName})`
        : "";
      await Notification.create({
        recipientRole: ["admin", "platform_employee"],
        recipientUserId: null,
        type: "bus_request_submitted",
        title: `New Bus Registration Request: ${newBus.busNumber}`,
        message: `${req.user.name || "Service Provider"}${companyText} submitted a ${categoryLabel} bus registration request with ${assembledDocuments.length} document(s) awaiting verification.`,
        busId: newBus._id,
        busNumber: newBus.busNumber,
        actorName: req.user.name || "Service Provider",
        actorRole: req.user.role,
      });
    } catch (notifErr) {
      console.error("Failed to create bus submission notification:", notifErr.message);
    }

    return res.status(201).json({
      success: true,
      message: `Bus registration request for "${newBus.busNumber}" submitted successfully! Awaiting verification by Admin or Platform Employee.`,
      bus: newBus,
    });
  } catch (error) {
    cleanupUploadedFiles(uploadedFiles);
    console.error("Register Bus Request Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to submit bus registration request.",
    });
  }
};

/**
 * @desc    Get Buses for Service Provider / Fleet Inventory (filterable by approvalStatus & category)
 * @route   GET /api/buses
 * @access  Private (Service Provider, Provider HR, Admin, Platform Employee)
 */
export const getBuses = async (req, res) => {
  try {
    const { category, search, status, approvalStatus } = req.query;

    const query = {};
    const isPlatformReviewer = ["admin", "platform_employee"].includes(req.user.role);

    if (!isPlatformReviewer) {
      query.serviceProviderId = getProviderOwnerId(req.user);
    }

    if (category && ["intra_district", "inter_district"].includes(category)) {
      query.serviceCategory = category;
    }

    if (approvalStatus && ["pending", "approved", "rejected"].includes(approvalStatus)) {
      query.approvalStatus = approvalStatus;
    }

    if (status && ["active", "maintenance", "idle"].includes(status)) {
      query.status = status;
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { busNumber: regex },
        { fleetCode: regex },
        { busName: regex },
        { busMake: regex },
        { "intraDistrictDetails.operatingDistrict": regex },
        { "intraDistrictDetails.originTown": regex },
        { "intraDistrictDetails.destinationTown": regex },
        { "interDistrictDetails.origin.city": regex },
        { "interDistrictDetails.destination.city": regex },
      ];
    }

    const buses = await Bus.find(query)
      .populate("reviewedBy", "name email role")
      .sort({ createdAt: -1 });

    const scopeFilter = isPlatformReviewer ? {} : { serviceProviderId: getProviderOwnerId(req.user) };

    const [intraCount, interCount, pendingCount, approvedCount, rejectedCount] =
      await Promise.all([
        Bus.countDocuments({ ...scopeFilter, serviceCategory: "intra_district" }),
        Bus.countDocuments({ ...scopeFilter, serviceCategory: "inter_district" }),
        Bus.countDocuments({ ...scopeFilter, approvalStatus: "pending" }),
        Bus.countDocuments({ ...scopeFilter, approvalStatus: "approved" }),
        Bus.countDocuments({ ...scopeFilter, approvalStatus: "rejected" }),
      ]);

    return res.status(200).json({
      success: true,
      count: buses.length,
      stats: {
        total: intraCount + interCount,
        intraDistrict: intraCount,
        interDistrict: interCount,
        pending: pendingCount,
        approved: approvedCount,
        rejected: rejectedCount,
      },
      buses,
    });
  } catch (error) {
    console.error("Get Buses Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch buses.",
    });
  }
};

/**
 * @desc    Get All Bus Registration Requests (Admin & Platform Employee)
 * @route   GET /api/buses/requests
 * @access  Private (Admin, Platform Employee)
 */
export const getAllBusRequests = async (req, res) => {
  try {
    const { approvalStatus, category, search } = req.query;
    const query = {};

    if (approvalStatus && approvalStatus !== "all") {
      query.approvalStatus = approvalStatus;
    }

    if (category && category !== "all" && ["intra_district", "inter_district"].includes(category)) {
      query.serviceCategory = category;
    }

    if (search && search.trim()) {
      const sRegex = new RegExp(search.trim(), "i");
      query.$or = [
        { busNumber: sRegex },
        { fleetCode: sRegex },
        { busName: sRegex },
        { busMake: sRegex },
        { "intraDistrictDetails.operatingDistrict": sRegex },
        { "interDistrictDetails.origin.city": sRegex },
        { "interDistrictDetails.destination.city": sRegex },
      ];
    }

    const buses = await Bus.find(query)
      .populate("serviceProviderId", "name email phone role")
      .populate(
        "companyId",
        "companyName businessType registrationNumber panNumber gstin yearOfEstablishment companyEmail companyPhone businessAddress state district pinCode ownerInfo documents registrationStatus submissionDate reviewedAt reviewerName reviewerRole"
      )
      .populate("reviewedBy", "name email role")
      .sort({ submittedAt: -1, createdAt: -1 });

    // Ensure any bus missing companyId still attaches its owner's Company record if one exists
    const busesMissingCompany = buses.filter((b) => !b.companyId && b.serviceProviderId?._id);
    if (busesMissingCompany.length > 0) {
      const ownerIds = busesMissingCompany.map((b) => b.serviceProviderId._id);
      const companies = await Company.find({ ownerId: { $in: ownerIds } }).select(
        "ownerId companyName businessType registrationNumber panNumber gstin yearOfEstablishment companyEmail companyPhone businessAddress state district pinCode ownerInfo documents registrationStatus submissionDate reviewedAt reviewerName reviewerRole"
      );
      const companyByOwner = new Map(companies.map((c) => [c.ownerId.toString(), c]));
      busesMissingCompany.forEach((b) => {
        const matched = companyByOwner.get(b.serviceProviderId._id.toString());
        if (matched) {
          b.companyId = matched;
        }
      });
    }

    const [total, pending, approved, rejected] = await Promise.all([
      Bus.countDocuments(),
      Bus.countDocuments({ approvalStatus: "pending" }),
      Bus.countDocuments({ approvalStatus: "approved" }),
      Bus.countDocuments({ approvalStatus: "rejected" }),
    ]);

    return res.status(200).json({
      success: true,
      count: buses.length,
      stats: { total, pending, approved, rejected },
      requests: buses,
    });
  } catch (error) {
    console.error("Get Bus Requests Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch bus registration requests.",
    });
  }
};

/**
 * @desc    Get Single Bus Registration Request Details by ID (Admin & Platform Employee)
 * @route   GET /api/buses/requests/:id
 * @access  Private (Admin, Platform Employee)
 */
export const getBusRequestById = async (req, res) => {
  try {
    const bus = await Bus.findById(req.params.id)
      .populate("serviceProviderId", "name email phone role")
      .populate(
        "companyId",
        "companyName businessType registrationNumber panNumber gstin yearOfEstablishment companyEmail companyPhone businessAddress state district pinCode ownerInfo documents registrationStatus submissionDate reviewedAt reviewerName reviewerRole"
      )
      .populate("reviewedBy", "name email role")
      .populate("reviewHistory.reviewerId", "name email role");

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus registration request not found.",
      });
    }

    return res.status(200).json({
      success: true,
      bus,
    });
  } catch (error) {
    console.error("Get Bus Request By ID Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch bus registration request.",
    });
  }
};

/**
 * @desc    Review Bus Registration Request (Accept or Reject)
 * @route   PATCH /api/buses/requests/:id/review
 * @access  Private (Admin or Platform Employee)
 * @note    Either Admin OR Platform Employee can accept/reject. Once approved, locked from further review.
 */
export const reviewBusRequest = async (req, res) => {
  try {
    const { decision, remarks, customMessage } = req.body;
    const reviewer = req.user;

    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Invalid decision. Must be 'approved' or 'rejected'.",
      });
    }

    if (decision === "rejected" && (!remarks || !remarks.trim())) {
      return res.status(400).json({
        success: false,
        message: "A rejection reason is required when rejecting a bus registration request.",
      });
    }

    const bus = await Bus.findById(req.params.id);
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus registration request not found.",
      });
    }

    if (bus.approvalStatus === "approved") {
      return res.status(400).json({
        success: false,
        message: `Bus "${bus.busNumber}" is already approved by ${
          bus.reviewerRole === "admin" ? "Platform Admin" : "Platform Employee"
        } (${bus.reviewerName || "Verified Staff"}). Documents and approval are locked.`,
      });
    }

    const cleanRemarks = remarks ? remarks.trim() : "";
    const reviewerRole = reviewer.role;
    const reviewerName =
      reviewer.name || (reviewerRole === "admin" ? "Platform Admin" : "Platform Employee");

    bus.approvalStatus = decision;
    bus.reviewedBy = reviewer._id;
    bus.reviewerRole = reviewerRole;
    bus.reviewerName = reviewerName;
    bus.reviewedAt = new Date();

    if (decision === "approved") {
      bus.rejectionReason = "";
      bus.documentsLocked = true;
      bus.documents.forEach((doc) => {
        doc.verificationStatus = "verified";
      });
    } else {
      bus.rejectionReason = cleanRemarks;
      bus.documentsLocked = false;
      bus.documents.forEach((doc) => {
        doc.verificationStatus = "rejected";
      });
    }

    bus.reviewHistory.push({
      reviewerId: reviewer._id,
      reviewerRole,
      reviewerName,
      decision,
      remarks: cleanRemarks,
      reviewedAt: new Date(),
    });

    await bus.save();
    await bus.populate("serviceProviderId", "name email phone role");
    await bus.populate("companyId", "companyName panNumber businessType");
    await bus.populate("reviewedBy", "name email role");

    // Sync expiry notifications if newly approved bus already has docs expiring <= 30 days
    if (decision === "approved") {
      await runBusDocumentExpiryCheck();
    }

    // Create in-app notification for the Service Provider (and their HR staff)
    try {
      const providerId = bus.serviceProviderId?._id || bus.serviceProviderId;
      const roleTitle = reviewerRole === "admin" ? "Platform Admin" : "Platform Employee";
      const trimmedCustomMsg = customMessage ? customMessage.trim() : "";

      let notifMessage =
        decision === "approved"
          ? `Your bus registration request for ${bus.busNumber} was approved by ${reviewerName} (${roleTitle}). Your bus is now officially registered.`
          : `Your bus registration request for ${bus.busNumber} was rejected by ${reviewerName} (${roleTitle}). Reason: ${cleanRemarks}`;

      if (trimmedCustomMsg) {
        notifMessage += ` Note: "${trimmedCustomMsg}"`;
      }

      await Notification.create({
        recipientRole: ["service_provider", "provider_hr"],
        recipientUserId: providerId,
        type: decision === "approved" ? "bus_approved" : "bus_rejected",
        title:
          decision === "approved"
            ? `Bus ${bus.busNumber} Approved & Registered`
            : `Bus ${bus.busNumber} Registration Rejected`,
        message: notifMessage,
        busId: bus._id,
        busNumber: bus.busNumber,
        actorName: reviewerName,
        actorRole: reviewerRole,
      });
    } catch (notifErr) {
      console.error("Failed to create bus review notification:", notifErr.message);
    }

    // Send email notification (non-fatal if SMTP is not configured)
    if (bus.serviceProviderId?.email) {
      try {
        await sendBusReviewDecisionEmail({
          toEmail: bus.serviceProviderId.email,
          toName: bus.serviceProviderId.name,
          busNumber: bus.busNumber,
          busName: bus.busName,
          decision,
          reason: cleanRemarks,
          customMessage: customMessage ? customMessage.trim() : "",
          reviewerName,
        });
      } catch (emailErr) {
        console.error("Bus review email notification failed (non-fatal):", emailErr.message);
      }
    }

    const message =
      decision === "approved"
        ? `Bus "${bus.busNumber}" has been approved and officially registered! Tracked documents are now locked.`
        : `Bus registration request for "${bus.busNumber}" has been rejected.`;

    return res.status(200).json({
      success: true,
      message,
      bus,
    });
  } catch (error) {
    console.error("Review Bus Request Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to process bus registration review.",
    });
  }
};

/**
 * @desc    Get 1-Month (30-Day) Document Expiry Alerts for Approved Buses
 * @route   GET /api/buses/expiry-alerts
 * @access  Private (Admin, Platform Employee, Service Provider, Provider HR)
 */
export const getExpiryAlerts = async (req, res) => {
  try {
    const isPlatformReviewer = ["admin", "platform_employee"].includes(req.user.role);
    const query = { approvalStatus: "approved" };

    if (!isPlatformReviewer) {
      query.serviceProviderId = getProviderOwnerId(req.user);
    }

    const approvedBuses = await Bus.find(query)
      .populate("serviceProviderId", "name email phone")
      .populate("companyId", "companyName")
      .select(
        "busNumber busName fleetCode serviceCategory serviceProviderId companyId documents approvalStatus reviewedAt"
      );

    const alerts = [];

    for (const bus of approvedBuses) {
      if (!Array.isArray(bus.documents)) continue;

      for (const doc of bus.documents) {
        if (!doc.expiryDate) continue;
        const daysRemaining = computeDaysRemaining(doc.expiryDate);

        if (daysRemaining <= EXPIRY_WINDOW_DAYS) {
          alerts.push({
            _id: `${bus._id}_${doc.documentType}`,
            busId: bus._id,
            busNumber: bus.busNumber,
            busName: bus.busName,
            fleetCode: bus.fleetCode,
            serviceCategory: bus.serviceCategory,
            serviceProvider: bus.serviceProviderId
              ? {
                  _id: bus.serviceProviderId._id,
                  name: bus.serviceProviderId.name,
                  email: bus.serviceProviderId.email,
                  phone: bus.serviceProviderId.phone,
                }
              : null,
            companyName: bus.companyId?.companyName || null,
            documentId: doc._id,
            documentType: doc.documentType,
            documentLabel: doc.documentLabel,
            fileUrl: doc.fileUrl,
            fileName: doc.fileName,
            mimeType: doc.mimeType,
            expiryDate: doc.expiryDate,
            daysRemaining,
            severity: daysRemaining < 0 ? "expired" : "expiring_soon",
            lastExpiryReminderSentAt: doc.lastExpiryReminderSentAt || null,
          });
        }
      }
    }

    // Sort expired first, then soonest expiry
    alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);

    const latestDailyCheck = await ExpiryNotification.findOne()
      .sort({ lastCheckedAt: -1 })
      .select("lastCheckedAt");

    const expiredCount = alerts.filter((a) => a.severity === "expired").length;
    const expiringSoonCount = alerts.filter((a) => a.severity === "expiring_soon").length;

    return res.status(200).json({
      success: true,
      summary: {
        totalAlerts: alerts.length,
        expiredCount,
        expiringSoonCount,
        windowDays: EXPIRY_WINDOW_DAYS,
        lastAutomatedCheckAt: latestDailyCheck?.lastCheckedAt || new Date(),
      },
      alerts,
    });
  } catch (error) {
    console.error("Get Expiry Alerts Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch document expiry alerts.",
    });
  }
};

/**
 * @desc    Manually Trigger Daily Expiry Check (Admin & Platform Employee)
 * @route   POST /api/buses/expiry-alerts/run-check
 * @access  Private (Admin, Platform Employee)
 */
export const triggerExpiryCheck = async (req, res) => {
  try {
    const result = await runBusDocumentExpiryCheck();
    return res.status(200).json({
      success: true,
      message: `Daily compliance check completed (${result.activeAlerts ?? 0} expiring/expired document alert(s)).`,
      ...result,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to run expiry check.",
    });
  }
};

/**
 * @desc    Send manual direct email message to Service Provider regarding a bus request
 * @route   POST /api/buses/requests/:id/send-email
 * @access  Private (Admin, Platform Employee)
 */
export const sendEmailToBusProvider = async (req, res) => {
  try {
    const { subject, message } = req.body;
    const reviewer = req.user;

    if (!subject || !subject.trim()) {
      return res.status(400).json({ success: false, message: "Email subject is required." });
    }
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: "Email message body is required." });
    }

    const bus = await Bus.findById(req.params.id).populate(
      "serviceProviderId",
      "name email phone"
    );

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus registration request not found.",
      });
    }

    const provider = bus.serviceProviderId;
    if (!provider || !provider.email) {
      return res.status(400).json({
        success: false,
        message: "Service provider email address not found for this bus request.",
      });
    }

    await sendDirectEmail({
      toEmail: provider.email,
      toName: provider.name || "Service Provider",
      subject: subject.trim(),
      message: message.trim(),
      senderName: reviewer?.name || "TrackMyBus Platform Team",
    });

    return res.status(200).json({
      success: true,
      message: `Email successfully sent to ${provider.email} regarding Bus ${bus.busNumber}.`,
    });
  } catch (error) {
    console.error("Send Email To Bus Provider Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send email. Check SMTP configuration.",
    });
  }
};

/**
 * @desc    Send Expiry Reminder Email via Nodemailer to Service Provider
 * @route   POST /api/buses/:id/documents/send-expiry-email
 * @access  Private (Admin, Platform Employee)
 */
export const sendBusExpiryReminderEmail = async (req, res) => {
  try {
    const { documentType, documentId } = req.body;
    const bus = await Bus.findById(req.params.id).populate(
      "serviceProviderId",
      "name email phone"
    );

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found.",
      });
    }

    const doc = bus.documents.find(
      (d) =>
        (documentType && d.documentType === documentType) ||
        (documentId && d._id.toString() === documentId)
    );

    if (!doc) {
      return res.status(404).json({
        success: false,
        message: "Specified document not found on this bus.",
      });
    }

    const provider = bus.serviceProviderId;
    if (!provider || !provider.email) {
      return res.status(400).json({
        success: false,
        message: "Service provider email address not found for this bus.",
      });
    }

    const daysRemaining = computeDaysRemaining(doc.expiryDate);

    await sendBusDocumentExpiryEmail({
      toEmail: provider.email,
      toName: provider.name,
      busNumber: bus.busNumber,
      busName: bus.busName,
      documentName: doc.documentLabel,
      expiryDate: doc.expiryDate,
      daysRemaining,
      senderName: req.user?.name || "TrackMyBus Compliance Team",
    });

    doc.lastExpiryReminderSentAt = new Date();
    await bus.save();

    return res.status(200).json({
      success: true,
      message: `Expiry reminder email sent to ${provider.email} for ${bus.busNumber} (${doc.documentLabel}).`,
      lastExpiryReminderSentAt: doc.lastExpiryReminderSentAt,
    });
  } catch (error) {
    console.error("Send Bus Expiry Email Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send expiry reminder email. Check SMTP configuration.",
    });
  }
};

/**
 * @desc    Get Single Bus by ID
 * @route   GET /api/buses/:id
 * @access  Private
 */
export const getBusById = async (req, res) => {
  try {
    const { id } = req.params;
    const bus = await Bus.findById(id)
      .populate("serviceProviderId", "name email phone")
      .populate("reviewedBy", "name email role");

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found.",
      });
    }

    const isPlatformReviewer = ["admin", "platform_employee"].includes(req.user.role);
    const ownerId = getProviderOwnerId(req.user).toString();

    if (!isPlatformReviewer && bus.serviceProviderId?._id?.toString() !== ownerId && bus.serviceProviderId?.toString() !== ownerId) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this bus.",
      });
    }

    return res.status(200).json({
      success: true,
      bus,
    });
  } catch (error) {
    console.error("Get Bus Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch bus details.",
    });
  }
};

/**
 * @desc    Delete a Bus or Pending Request
 * @route   DELETE /api/buses/:id
 * @access  Private (Service Provider, Admin)
 */
export const deleteBus = async (req, res) => {
  try {
    const { id } = req.params;
    const bus = await Bus.findById(id);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found.",
      });
    }

    const ownerId = getProviderOwnerId(req.user).toString();
    if (req.user.role !== "admin" && bus.serviceProviderId.toString() !== ownerId) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this bus.",
      });
    }

    await Bus.findByIdAndDelete(id);
    await ExpiryNotification.deleteMany({ busId: id });

    return res.status(200).json({
      success: true,
      message: `Bus "${bus.busNumber}" deleted successfully.`,
      deletedId: id,
    });
  } catch (error) {
    console.error("Delete Bus Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete bus.",
    });
  }
};

/**
 * @desc    Update Bus Status (active, maintenance, idle) - Approved buses only
 * @route   PATCH /api/buses/:id/status
 * @access  Private (Service Provider, Provider HR, Admin)
 */
export const updateBusStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "maintenance", "idle"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'active', 'maintenance', or 'idle'.",
      });
    }

    const bus = await Bus.findById(id);
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found.",
      });
    }

    if (bus.approvalStatus !== "approved") {
      return res.status(400).json({
        success: false,
        message: "Only approved and registered buses can have their operational status changed.",
      });
    }

    const ownerId = getProviderOwnerId(req.user).toString();
    if (req.user.role !== "admin" && bus.serviceProviderId.toString() !== ownerId) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to modify this bus.",
      });
    }

    bus.status = status;
    await bus.save();

    return res.status(200).json({
      success: true,
      message: `Bus status updated to ${status}.`,
      bus,
    });
  } catch (error) {
    console.error("Update Bus Status Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update bus status.",
    });
  }
};
