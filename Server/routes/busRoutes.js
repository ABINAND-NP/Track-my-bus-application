import express from "express";
import {
  registerBus,
  getBuses,
  getBusById,
  deleteBus,
  updateBusStatus,
  getAllBusRequests,
  getBusRequestById,
  reviewBusRequest,
  getExpiryAlerts,
  triggerExpiryCheck,
  sendBusExpiryReminderEmail,
  sendEmailToBusProvider,
} from "../controllers/busController.js";
import { verifyToken, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadBusDocumentsMiddleware } from "../middleware/uploadMiddleware.js";

const router = express.Router();

// ── Submit Bus Registration Request (Service Provider & Admin) ────────────────
router.post(
  "/register",
  verifyToken,
  authorizeRoles("service_provider", "admin"),
  uploadBusDocumentsMiddleware,
  registerBus
);

// ── Document Expiry Alerts (1-Month / 30-Day Window + Expired) ───────────────
router.get(
  "/expiry-alerts",
  verifyToken,
  authorizeRoles("admin", "platform_employee", "service_provider", "provider_hr"),
  getExpiryAlerts
);

router.post(
  "/expiry-alerts/run-check",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  triggerExpiryCheck
);

// ── Admin & Platform Employee Bus Request Verification Endpoints ─────────────
router.get(
  "/requests",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  getAllBusRequests
);

router.get(
  "/requests/:id",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  getBusRequestById
);

router.patch(
  "/requests/:id/review",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  reviewBusRequest
);

router.post(
  "/requests/:id/send-email",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  sendEmailToBusProvider
);

router.post(
  "/:id/documents/send-expiry-email",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  sendBusExpiryReminderEmail
);

// ── List & Filter Buses ─────────────────────────────────────────────────────
router.get(
  "/",
  verifyToken,
  authorizeRoles("service_provider", "provider_hr", "admin", "platform_employee"),
  getBuses
);

// ── Single Bus Details ──────────────────────────────────────────────────────
router.get(
  "/:id",
  verifyToken,
  authorizeRoles("service_provider", "provider_hr", "admin", "platform_employee"),
  getBusById
);

// ── Delete Bus ──────────────────────────────────────────────────────────────
router.delete(
  "/:id",
  verifyToken,
  authorizeRoles("service_provider", "admin"),
  deleteBus
);

// ── Update Bus Status (Active / Maintenance / Idle) ─────────────────────────
router.patch(
  "/:id/status",
  verifyToken,
  authorizeRoles("service_provider", "provider_hr", "admin"),
  updateBusStatus
);

export default router;
