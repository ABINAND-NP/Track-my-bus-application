import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import Company from "../models/Company.js";
import User from "../models/User.js";
import Bus from "../models/Bus.js";
import { sendApprovalEmail, sendRejectionEmail, sendDirectEmail } from "../utils/emailService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.resolve(__dirname, "../uploads/company-documents");

// Ensure upload directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * @desc    Submit new Company Registration
 * @route   POST /api/company/register
 * @access  Private (Service Provider only)
 */
export const registerCompany = async (req, res) => {
  try {
    const ownerId = req.user._id;

    // Check if company already registered
    const existing = await Company.findOne({ ownerId });
    if (existing) {
      if (existing.registrationStatus === "approved") {
        return res.status(400).json({
          success: false,
          message: "Your company has already been approved as an official business partner.",
          company: existing,
        });
      }
      if (["pending", "under_review"].includes(existing.registrationStatus)) {
        return res.status(400).json({
          success: false,
          message: "You already have a company registration request awaiting verification.",
          company: existing,
        });
      }
      if (["rejected", "resubmission_required"].includes(existing.registrationStatus)) {
        return res.status(400).json({
          success: false,
          message: "Your previous request requires update. Please use the resubmit feature to update documents/information.",
          company: existing,
        });
      }
    }

    const {
      companyName,
      businessType,
      registrationNumber,
      panNumber,
      gstin,
      yearOfEstablishment,
      companyEmail,
      companyPhone,
      businessAddress,
      state,
      district,
      pinCode,
      ownerInfo,
      documents,
    } = req.body;

    // ── Field Validation ───────────────────────────────────────────────────
    if (!companyName || !companyName.trim()) {
      return res.status(400).json({ success: false, message: "Company name is required." });
    }
    if (!businessType) {
      return res.status(400).json({ success: false, message: "Business type is required." });
    }
    if (!panNumber || !panNumber.trim()) {
      return res.status(400).json({ success: false, message: "Company / Proprietor PAN number is required." });
    }
    const cleanPan = panNumber.trim().toUpperCase();
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
      return res.status(400).json({ success: false, message: "Invalid PAN format. Must be 10 characters (e.g. ABCDE1234F)." });
    }
    if (!yearOfEstablishment) {
      return res.status(400).json({ success: false, message: "Year of establishment is required." });
    }
    if (!companyEmail || !companyPhone || !businessAddress || !state || !district || !pinCode) {
      return res.status(400).json({ success: false, message: "Please fill all required company address and contact fields." });
    }
    if (!/^[0-9]{6}$/.test(pinCode.trim())) {
      return res.status(400).json({ success: false, message: "PIN code must be exactly 6 digits." });
    }
    if (!ownerInfo || !ownerInfo.fullName || !ownerInfo.designation || !ownerInfo.contactNumber || !ownerInfo.email) {
      return res.status(400).json({ success: false, message: "Authorised representative / owner details are required." });
    }
    if (!Array.isArray(documents) || documents.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please upload at least 2 business documents (e.g. Incorporation/Registration Certificate and PAN Card).",
      });
    }

    // Check PAN uniqueness across all companies
    const panDuplicate = await Company.findOne({ panNumber: cleanPan, ownerId: { $ne: ownerId } });
    if (panDuplicate) {
      return res.status(400).json({
        success: false,
        message: `Company with PAN '${cleanPan}' is already registered in the system.`,
      });
    }

    const newCompany = new Company({
      ownerId,
      companyName: companyName.trim(),
      businessType,
      registrationNumber: registrationNumber ? registrationNumber.trim() : null,
      panNumber: cleanPan,
      gstin: gstin ? gstin.trim().toUpperCase() : null,
      yearOfEstablishment: Number(yearOfEstablishment),
      companyEmail: companyEmail.trim().toLowerCase(),
      companyPhone: companyPhone.trim(),
      businessAddress: businessAddress.trim(),
      state: state.trim(),
      district: district.trim(),
      pinCode: pinCode.trim(),
      ownerInfo: {
        fullName: ownerInfo.fullName.trim(),
        designation: ownerInfo.designation.trim(),
        contactNumber: ownerInfo.contactNumber.trim(),
        email: ownerInfo.email.trim().toLowerCase(),
      },
      documents: documents.map((doc) => ({
        documentType: doc.documentType,
        fileUrl: doc.fileUrl,
        fileName: doc.fileName,
        fileSize: doc.fileSize || "",
        mimeType: doc.mimeType || "",
        uploadedAt: new Date(),
        verificationStatus: "pending",
      })),
      registrationStatus: "pending",
      submissionDate: new Date(),
      lastUpdatedDate: new Date(),
    });

    await newCompany.save();

    return res.status(201).json({
      success: true,
      message: "Company registration request submitted successfully! Awaiting review by Platform Admin or Platform Employee.",
      company: newCompany,
    });
  } catch (error) {
    console.error("Register Company Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to submit company registration.",
    });
  }
};

/**
 * @desc    Get logged in user's own company registration details and status
 * @route   GET /api/company/my-company
 * @access  Private (Service Provider, Provider HR, Operator)
 */
export const getMyCompany = async (req, res) => {
  try {
    let ownerId = req.user._id;

    // For staff (provider_hr) or operator, use their associated service provider's ID
    if (req.user.role === "provider_hr" || req.user.role === "operator") {
      if (req.user.serviceProviderId) {
        ownerId = req.user.serviceProviderId;
      }
    }

    const company = await Company.findOne({ ownerId })
      .populate("ownerId", "name email phone")
      .populate("reviewedBy", "name email role");

    if (!company) {
      return res.status(200).json({
        success: true,
        company: null,
        registrationStatus: "not_submitted",
        isApproved: false,
        message: "No company registered for this account.",
      });
    }

    return res.status(200).json({
      success: true,
      company,
      registrationStatus: company.registrationStatus,
      isApproved: company.registrationStatus === "approved",
    });
  } catch (error) {
    console.error("Get My Company Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve company details.",
    });
  }
};

/**
 * @desc    Update and resubmit company registration after rejection or correction request
 * @route   PUT /api/company/resubmit
 * @access  Private (Service Provider only)
 */
export const updateAndResubmitCompany = async (req, res) => {
  try {
    const ownerId = req.user._id;
    const company = await Company.findOne({ ownerId });

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "No company registration found to update.",
      });
    }

    if (company.registrationStatus === "approved") {
      return res.status(400).json({
        success: false,
        message: "This company is already approved. Cannot resubmit an approved business partner.",
      });
    }

    const {
      companyName,
      businessType,
      registrationNumber,
      panNumber,
      gstin,
      yearOfEstablishment,
      companyEmail,
      companyPhone,
      businessAddress,
      state,
      district,
      pinCode,
      ownerInfo,
      documents,
    } = req.body;

    // Archive current snapshot into submissionHistory
    company.submissionHistory.push({
      submittedAt: company.lastUpdatedDate || company.submissionDate,
      companyName: company.companyName,
      businessType: company.businessType,
      panNumber: company.panNumber,
      documents: company.documents,
      previousStatus: company.registrationStatus,
      previousRemarks: company.rejectionReason || company.correctionRemarks || "",
    });

    // Update with new values
    if (companyName) company.companyName = companyName.trim();
    if (businessType) company.businessType = businessType;
    if (registrationNumber !== undefined) company.registrationNumber = registrationNumber ? registrationNumber.trim() : null;
    if (panNumber) {
      const cleanPan = panNumber.trim().toUpperCase();
      if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(cleanPan)) {
        return res.status(400).json({ success: false, message: "Invalid PAN format." });
      }
      company.panNumber = cleanPan;
    }
    if (gstin !== undefined) company.gstin = gstin ? gstin.trim().toUpperCase() : null;
    if (yearOfEstablishment) company.yearOfEstablishment = Number(yearOfEstablishment);
    if (companyEmail) company.companyEmail = companyEmail.trim().toLowerCase();
    if (companyPhone) company.companyPhone = companyPhone.trim();
    if (businessAddress) company.businessAddress = businessAddress.trim();
    if (state) company.state = state.trim();
    if (district) company.district = district.trim();
    if (pinCode) company.pinCode = pinCode.trim();

    if (ownerInfo) {
      if (ownerInfo.fullName) company.ownerInfo.fullName = ownerInfo.fullName.trim();
      if (ownerInfo.designation) company.ownerInfo.designation = ownerInfo.designation.trim();
      if (ownerInfo.contactNumber) company.ownerInfo.contactNumber = ownerInfo.contactNumber.trim();
      if (ownerInfo.email) company.ownerInfo.email = ownerInfo.email.trim().toLowerCase();
    }

    if (Array.isArray(documents) && documents.length >= 2) {
      company.documents = documents.map((doc) => ({
        documentType: doc.documentType,
        fileUrl: doc.fileUrl,
        fileName: doc.fileName,
        fileSize: doc.fileSize || "",
        mimeType: doc.mimeType || "",
        uploadedAt: new Date(),
        verificationStatus: "pending",
      }));
    }

    // Reset status to pending for re-evaluation
    company.registrationStatus = "pending";
    company.lastUpdatedDate = new Date();
    company.rejectionReason = "";
    company.correctionRemarks = "";

    await company.save();

    return res.status(200).json({
      success: true,
      message: "Company registration updated and resubmitted successfully! It is now pending review.",
      company,
    });
  } catch (error) {
    console.error("Resubmit Company Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update company registration.",
    });
  }
};

/**
 * @desc    Upload document file
 * @route   POST /api/company/upload-document
 * @access  Private (Service Provider, Admin)
 */
export const uploadCompanyDocument = async (req, res) => {
  try {
    const { documentType, fileName, fileData, fileSize, mimeType } = req.body;

    if (!fileName || !fileData) {
      return res.status(400).json({
        success: false,
        message: "File name and file data are required.",
      });
    }

    // Extract base64 payload if data URL
    let base64Data = fileData;
    let detectedMime = mimeType || "application/octet-stream";

    if (fileData.startsWith("data:")) {
      const parts = fileData.split(";base64,");
      detectedMime = parts[0].replace("data:", "");
      base64Data = parts[1];
    }

    // Sanitize file extension
    const ext = path.extname(fileName) || ".pdf";
    const baseName = path.basename(fileName, ext).replace(/[^a-zA-Z0-9_-]/g, "_");
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    const targetFilename = `${baseName}-${uniqueSuffix}${ext}`;
    const targetPath = path.join(UPLOADS_DIR, targetFilename);

    // Write file to disk
    const buffer = Buffer.from(base64Data, "base64");
    await fs.promises.writeFile(targetPath, buffer);

    const fileUrl = `/uploads/company-documents/${targetFilename}`;

    return res.status(201).json({
      success: true,
      document: {
        documentType: documentType || "other",
        fileUrl,
        fileName,
        fileSize: fileSize || `${(buffer.length / (1024 * 1024)).toFixed(2)} MB`,
        mimeType: detectedMime,
        uploadedAt: new Date(),
        verificationStatus: "pending",
      },
      message: "Document uploaded successfully.",
    });
  } catch (error) {
    console.error("Upload Document Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to save uploaded document.",
    });
  }
};

/**
 * @desc    Get all Company Registration Requests
 * @route   GET /api/company/requests
 * @access  Private (Admin, Platform Employee)
 */
export const getAllCompanyRequests = async (req, res) => {
  try {
    const { status, businessType, search } = req.query;
    const query = {};

    if (status && status !== "all") {
      if (status === "waiting") {
        query.registrationStatus = { $in: ["pending", "under_review"] };
      } else {
        query.registrationStatus = status;
      }
    }

    if (businessType && businessType !== "all") {
      query.businessType = businessType;
    }

    if (search && search.trim()) {
      const sRegex = new RegExp(search.trim(), "i");
      query.$or = [
        { companyName: sRegex },
        { panNumber: sRegex },
        { companyEmail: sRegex },
        { "ownerInfo.fullName": sRegex },
        { district: sRegex },
      ];
    }

    const companies = await Company.find(query)
      .populate("ownerId", "name email phone role")
      .populate("reviewedBy", "name email role")
      .sort({ submissionDate: -1 })
      .lean();

    // Attach registered (approved) bus counts for each company
    const approvedBuses = await Bus.find({ approvalStatus: "approved" })
      .select("companyId serviceProviderId")
      .lean();

    const companiesWithBusCount = companies.map((comp) => {
      const compIdStr = comp._id.toString();
      const ownerIdStr = comp.ownerId?._id?.toString() || comp.ownerId?.toString() || "";
      const registeredBusCount = approvedBuses.filter(
        (b) =>
          b.companyId?.toString() === compIdStr ||
          (ownerIdStr && b.serviceProviderId?.toString() === ownerIdStr)
      ).length;
      return { ...comp, registeredBusCount };
    });

    // Compute stats
    const stats = {
      total: await Company.countDocuments(),
      pending: await Company.countDocuments({ registrationStatus: "pending" }),
      under_review: await Company.countDocuments({ registrationStatus: "under_review" }),
      approved: await Company.countDocuments({ registrationStatus: "approved" }),
      rejected: await Company.countDocuments({ registrationStatus: "rejected" }),
      resubmission_required: await Company.countDocuments({ registrationStatus: "resubmission_required" }),
    };

    return res.status(200).json({
      success: true,
      count: companiesWithBusCount.length,
      stats,
      companies: companiesWithBusCount,
    });
  } catch (error) {
    console.error("Get All Company Requests Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch company registration requests.",
    });
  }
};

/**
 * @desc    Get single Company Request details by ID (with registered buses)
 * @route   GET /api/company/requests/:id
 * @access  Private (Admin, Platform Employee)
 */
export const getCompanyRequestById = async (req, res) => {
  try {
    const company = await Company.findById(req.params.id)
      .populate("ownerId", "name email phone role")
      .populate("reviewedBy", "name email role")
      .populate("reviewHistory.reviewerId", "name email role");

    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company registration request not found.",
      });
    }

    const ownerId = company.ownerId?._id || company.ownerId;
    const busMatchQuery = ownerId
      ? { $or: [{ companyId: company._id }, { serviceProviderId: ownerId }] }
      : { companyId: company._id };

    const registeredBuses = await Bus.find({
      ...busMatchQuery,
      approvalStatus: "approved",
    })
      .populate("reviewedBy", "name email role")
      .sort({ reviewedAt: -1, createdAt: -1 });

    return res.status(200).json({
      success: true,
      company,
      registeredBuses,
    });
  } catch (error) {
    console.error("Get Company Request By ID Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve company request details.",
    });
  }
};

/**
 * @desc    Review Company Registration (Approve, Reject, Request Correction)
 * @route   PATCH /api/company/requests/:id/review
 * @access  Private (Admin or Platform Employee)
 * @note    Enforces: Only ONE reviewer required. Once approved, locked from further review.
 */
export const reviewCompanyRequest = async (req, res) => {
  try {
    const { decision, remarks } = req.body;
    const reviewer = req.user;

    // Validate decision
    if (!["approved", "rejected", "resubmission_required"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Invalid review decision. Must be 'approved', 'rejected', or 'resubmission_required'.",
      });
    }

    // Require remarks for rejection or correction
    if (["rejected", "resubmission_required"].includes(decision) && (!remarks || !remarks.trim())) {
      return res.status(400).json({
        success: false,
        message: "Reason or remarks are required when rejecting or requesting correction.",
      });
    }

    const company = await Company.findById(req.params.id);
    if (!company) {
      return res.status(404).json({
        success: false,
        message: "Company registration request not found.",
      });
    }

    // ── CRITICAL BUSINESS RULE ───────────────────────────────────────────────
    // Once approved, neither Admin nor Platform Employee can alter/re-approve
    if (company.registrationStatus === "approved") {
      return res.status(400).json({
        success: false,
        message: `This company is already approved by ${company.reviewerRole === "admin" ? "Platform Admin" : "Platform Employee"} (${company.reviewerName || "Verified Staff"}). Conflicting or duplicate decisions are not permitted.`,
      });
    }

    const cleanRemarks = remarks ? remarks.trim() : "";
    const reviewerRole = reviewer.role; // "admin" or "platform_employee"
    const reviewerName = reviewer.name || (reviewerRole === "admin" ? "Admin Reviewer" : "Platform Employee");

    // Update status and reviewer metadata
    company.registrationStatus = decision;
    company.reviewedBy = reviewer._id;
    company.reviewerRole = reviewerRole;
    company.reviewerName = reviewerName;
    company.reviewedAt = new Date();
    company.lastUpdatedDate = new Date();

    if (decision === "rejected") {
      company.rejectionReason = cleanRemarks;
      company.correctionRemarks = "";
    } else if (decision === "resubmission_required") {
      company.correctionRemarks = cleanRemarks;
      company.rejectionReason = "";
    } else {
      company.rejectionReason = "";
      company.correctionRemarks = "";
      // Mark all documents as verified upon approval
      company.documents.forEach((doc) => {
        doc.verificationStatus = "verified";
      });
    }

    // Record in immutable review audit history
    company.reviewHistory.push({
      reviewerId: reviewer._id,
      reviewerRole,
      reviewerName,
      decision,
      remarks: cleanRemarks,
      reviewedAt: new Date(),
    });

    await company.save();
    await company.populate("ownerId", "name email phone");
    await company.populate("reviewedBy", "name email role");

    // ── Activate / Update User Account Status based on decision ──────────────
    const ownerUser = await User.findById(company.ownerId._id || company.ownerId);
    if (ownerUser) {
      if (decision === "approved") {
        ownerUser.accountStatus = "active";
        ownerUser.emailVerified = true;
        await ownerUser.save({ validateBeforeSave: false });

        // Send approval email (non-blocking — don't fail the request if email fails)
        try {
          await sendApprovalEmail({
            toEmail: ownerUser.email,
            toName: ownerUser.name,
            companyName: company.companyName,
          });
        } catch (emailErr) {
          console.error("Approval email failed (non-fatal):", emailErr.message);
        }
      } else if (decision === "rejected") {
        ownerUser.accountStatus = "rejected";
        await ownerUser.save({ validateBeforeSave: false });

        // Send rejection email
        try {
          await sendRejectionEmail({
            toEmail: ownerUser.email,
            toName: ownerUser.name,
            companyName: company.companyName,
            reason: cleanRemarks,
          });
        } catch (emailErr) {
          console.error("Rejection email failed (non-fatal):", emailErr.message);
        }
      }
      // For resubmission_required, keep user as pending
    }

    let userFacingMessage = "";
    if (decision === "approved") {
      userFacingMessage = `Company '${company.companyName}' has been officially approved! The Service Provider can now log in and register fleet buses.`;
    } else if (decision === "rejected") {
      userFacingMessage = `Company '${company.companyName}' has been rejected. A rejection email has been sent to the applicant.`;
    } else {
      userFacingMessage = `Corrections requested for '${company.companyName}'. Returned to Service Provider for updates.`;
    }

    return res.status(200).json({
      success: true,
      message: userFacingMessage,
      company,
    });
  } catch (error) {
    console.error("Review Company Request Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to process review decision.",
    });
  }
};


/**
 * @desc    Send direct email message to a Service Provider applicant
 * @route   POST /api/company/requests/:id/send-email
 * @access  Private (Admin or Platform Employee)
 */
export const sendEmailToApplicant = async (req, res) => {
  try {
    const { subject, message } = req.body;
    const reviewer = req.user;

    if (!subject || !subject.trim()) {
      return res.status(400).json({ success: false, message: "Email subject is required." });
    }
    if (!message || !message.trim()) {
      return res.status(400).json({ success: false, message: "Email message body is required." });
    }

    const company = await Company.findById(req.params.id).populate("ownerId", "name email phone");
    if (!company) {
      return res.status(404).json({ success: false, message: "Company registration request not found." });
    }

    const ownerUser = company.ownerId;
    if (!ownerUser || !ownerUser.email) {
      return res.status(400).json({ success: false, message: "Applicant email address not found." });
    }

    await sendDirectEmail({
      toEmail: ownerUser.email,
      toName: ownerUser.name || "Applicant",
      subject: subject.trim(),
      message: message.trim(),
      senderName: reviewer.name || "TrackMyBus Platform Team",
    });

    return res.status(200).json({
      success: true,
      message: `Email successfully sent to ${ownerUser.email}.`,
    });
  } catch (error) {
    console.error("Send Email To Applicant Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to send email. Check SMTP configuration.",
    });
  }
};
