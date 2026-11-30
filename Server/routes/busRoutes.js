import express from "express";
import {
  registerBus,
  getBuses,
  getBusById,
  deleteBus,
  updateBusStatus,
} from "../controllers/busController.js";
import { verifyToken, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

// ── Register Bus (Service Provider & Admin) ─────────────────────────────────
router.post(
  "/register",
  verifyToken,
  authorizeRoles("service_provider", "admin"),
  registerBus
);

// ── List & Filter Buses ─────────────────────────────────────────────────────
router.get(
  "/",
  verifyToken,
  authorizeRoles("service_provider", "provider_hr", "admin"),
  getBuses
);

// ── Single Bus Details ──────────────────────────────────────────────────────
router.get(
  "/:id",
  verifyToken,
  authorizeRoles("service_provider", "provider_hr", "admin"),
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

