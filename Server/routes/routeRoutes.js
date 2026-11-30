import express from "express";
import {
  createRoute,
  getRoutes,
  getRouteById,
  getMatchingApprovedRoutes,
  updateRouteApproval,
  deleteRoute,
} from "../controllers/routeController.js";
import { verifyToken, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public / Service Provider Matching Endpoints (must come before :id)
router.get("/approved/match", verifyToken, getMatchingApprovedRoutes);

// General route collection
router.get("/", verifyToken, getRoutes);
router.post(
  "/",
  verifyToken,
  authorizeRoles("admin", "platform_employee"),
  createRoute
);

// Specific Route operations
router.get("/:id", verifyToken, getRouteById);
router.patch(
  "/:id/approval",
  verifyToken,
  authorizeRoles("admin"),
  updateRouteApproval
);
router.delete("/:id", verifyToken, deleteRoute);

export default router;

