import Notification from "../models/Notification.js";

/**
 * Build MongoDB filter scoping notifications to the authenticated user.
 */
const buildNotificationQuery = (user) => {
  if (["admin", "platform_employee"].includes(user.role)) {
    return {
      recipientRole: user.role,
      $or: [{ recipientUserId: null }, { recipientUserId: user._id }],
    };
  }

  const providerId =
    user.role === "provider_hr" && user.serviceProviderId
      ? user.serviceProviderId
      : user._id;

  return {
    recipientUserId: providerId,
    recipientRole: user.role,
  };
};

/**
 * @desc    Get notifications for the authenticated user
 * @route   GET /api/notifications
 * @access  Private (Admin, Platform Employee, Service Provider, Provider HR)
 */
export const getMyNotifications = async (req, res) => {
  try {
    const query = buildNotificationQuery(req.user);
    const docs = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const userIdStr = req.user._id.toString();
    const notifications = docs.map((n) => ({
      ...n,
      isRead: Array.isArray(n.readBy)
        ? n.readBy.some((id) => id.toString() === userIdStr)
        : false,
    }));

    const unreadCount = notifications.filter((n) => !n.isRead).length;

    return res.status(200).json({
      success: true,
      unreadCount,
      notifications,
    });
  } catch (error) {
    console.error("Get Notifications Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch notifications.",
    });
  }
};

/**
 * @desc    Mark a single notification as read
 * @route   PATCH /api/notifications/:id/read
 * @access  Private
 */
export const markNotificationAsRead = async (req, res) => {
  try {
    const query = { _id: req.params.id, ...buildNotificationQuery(req.user) };
    const updated = await Notification.findOneAndUpdate(
      query,
      { $addToSet: { readBy: req.user._id } },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Notification not found.",
      });
    }

    return res.status(200).json({
      success: true,
      notification: updated,
    });
  } catch (error) {
    console.error("Mark Notification Read Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to mark notification as read.",
    });
  }
};

/**
 * @desc    Mark all notifications as read for current user
 * @route   PATCH /api/notifications/read-all
 * @access  Private
 */
export const markAllNotificationsAsRead = async (req, res) => {
  try {
    const query = buildNotificationQuery(req.user);
    await Notification.updateMany(query, {
      $addToSet: { readBy: req.user._id },
    });

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read.",
    });
  } catch (error) {
    console.error("Mark All Notifications Read Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to mark notifications as read.",
    });
  }
};
