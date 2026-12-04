import express from "express";
import {
  getBusStopLocations,
  checkStopCode,
  createBusStop,
  getBusStops,
  reviewBusStop,
} from "../controllers/busStopController.js";
import { verifyToken, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/locations", verifyToken, authorizeRoles("admin", "platform_employee"), getBusStopLocations);
router.get("/code-available", verifyToken, authorizeRoles("admin", "platform_employee"), checkStopCode);
router.get("/", verifyToken, authorizeRoles("admin", "platform_employee"), getBusStops);
router.post("/", verifyToken, authorizeRoles("admin", "platform_employee"), createBusStop);
router.patch("/:id/review", verifyToken, authorizeRoles("admin"), reviewBusStop);

export default router;
