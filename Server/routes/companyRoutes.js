import express from "express";
import {
  registerCompany,
  getMyCompany,
  updateAndResubmitCompany,
  uploadCompanyDocument,
  getAllCompanyRequests,
  getCompanyRequestById,
  reviewCompanyRequest,
} from "../controllers/companyController.js";
import { verifyToken, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

// ── Service Provider Endpoints ───────────────────────────────────────────────
router.post(
  "/register",
  verifyToken,
  authorizeRoles("service_provider"),
  registerCompany
);

router.get(
  "/my-company",
  verifyToken,
  authorizeRoles("service_provider", "provider_hr", "operator", "admin"),
  getMyCompany
);

router.put(
  "/resubmit",
  verifyToken,
  authorizeRoles("service_provider"),
  updateAndResubmitCompany
);

router.post(
  "/upload-document",
  verifyToken,
  authorizeRoles("service_provider", "admin"),
  uploadCompanyDocument
);

// ── Admin & Platform Employee Verification Endpoints ─────────────────────────
router.get(
  "/requests",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  getAllCompanyRequests
);

router.get(
  "/requests/:id",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  getCompanyRequestById
);

router.patch(
  "/requests/:id/review",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  reviewCompanyRequest
);

export default router;

