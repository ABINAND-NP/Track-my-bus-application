import express from "express";
import {
  getBusStopLocations,
  checkStopCode,
  createBusStop,
  updateBusStop,
  deleteBusStop,
  confirmBusStop,
  getBusStops,
  reviewBusStop,
} from "../controllers/busStopController.js";
import { verifyToken, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/locations", verifyToken, authorizeRoles("admin", "platform_employee"), getBusStopLocations);
router.get("/code-available", verifyToken, authorizeRoles("admin", "platform_employee"), checkStopCode);
router.get("/", verifyToken, authorizeRoles("admin", "platform_employee"), getBusStops);
router.post("/", verifyToken, authorizeRoles("admin", "platform_employee"), createBusStop);
router.put("/:id", verifyToken, authorizeRoles("admin", "platform_employee"), updateBusStop);
router.delete("/:id", verifyToken, authorizeRoles("admin", "platform_employee"), deleteBusStop);
router.patch("/:id/confirm", verifyToken, authorizeRoles("admin", "platform_employee"), confirmBusStop);
router.patch("/:id/review", verifyToken, authorizeRoles("admin"), reviewBusStop);

export default router;
