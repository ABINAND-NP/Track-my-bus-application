import express from "express";
import {
  getMyNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from "../controllers/notificationController.js";
import { verifyToken, authorizeRoles } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get(
  "/",
  verifyToken,
  authorizeRoles("admin", "platform_employee", "service_provider", "provider_hr"),
  getMyNotifications
);

router.patch(
  "/read-all",
  verifyToken,
  authorizeRoles("admin", "platform_employee", "service_provider", "provider_hr"),
  markAllNotificationsAsRead
);

router.patch(
  "/:id/read",
  verifyToken,
  authorizeRoles("admin", "platform_employee", "service_provider", "provider_hr"),
  markNotificationAsRead
);

export default router;
