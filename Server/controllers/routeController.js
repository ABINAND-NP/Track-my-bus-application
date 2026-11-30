import Route from "../models/Route.js";

/**
 * @desc    Create a new bus route with predefined bus stops
 * @route   POST /api/routes
 * @access  Protected (platform_employee, admin)
 */
export const createRoute = async (req, res) => {
  try {
    const {
      routeName,
      routeCode,
      serviceCategory = "intra_district",
      serviceType,
      operatingState = "Kerala",
      operatingDistrict = "Kannur",
      originStand,
      destinationStand,
      viaRoute,
      totalDistanceKm,
      estimatedDuration,
      stops,
    } = req.body;

    // Basic Validation
    if (!routeName || !serviceType || !originStand?.name || !destinationStand?.name) {
      return res.status(400).json({
        success: false,
        message: "Route Name, Service Type, Origin Stand, and Destination Stand are required.",
      });
    }

    if (!Array.isArray(stops) || stops.length < 2) {
      return res.status(400).json({
        success: false,
        message: "A route must contain at least 2 stops (origin and destination).",
      });
    }

    // Auto-generate routeCode if missing
    let finalRouteCode = routeCode?.trim()?.toUpperCase();
    if (!finalRouteCode) {
      const originPrefix = (originStand.name.replace(/[^a-zA-Z]/g, "") || "ORIG").slice(0, 3).toUpperCase();
      const destPrefix = (destinationStand.name.replace(/[^a-zA-Z]/g, "") || "DEST").slice(0, 3).toUpperCase();
      const randomSuffix = Math.floor(100 + Math.random() * 900);
      finalRouteCode = `RTE-${originPrefix}-${destPrefix}-${randomSuffix}`;
    }

    // Check duplicate code
    const existing = await Route.findOne({ routeCode: finalRouteCode });
    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Route with code '${finalRouteCode}' already exists. Please choose another code.`,
      });
    }

    // Ensure stops are sequentially ordered
    const formattedStops = stops.map((s, idx) => ({
      stopOrder: typeof s.stopOrder === "number" ? s.stopOrder : idx + 1,
      stopName: s.stopName?.trim() || `Stop ${idx + 1}`,
      district: s.district?.trim() || operatingDistrict,
      isMajorStop: Boolean(s.isMajorStop),
      fareStage: Number(s.fareStage) || idx,
      landmark: s.landmark?.trim() || "",
      estimatedTimeFromOriginMinutes: Number(s.estimatedTimeFromOriginMinutes) || 0,
    }));

    // Status logic:
    // platform_employee creates routes with "pending_approval" request to Admin
    // admin can create and immediately approve
    const isAdmin = req.user.role === "admin";
    const approvalStatus = isAdmin ? "approved" : "pending_approval";

    const newRoute = new Route({
      routeName: routeName.trim(),
      routeCode: finalRouteCode,
      serviceCategory,
      serviceType,
      operatingState: operatingState.trim(),
      operatingDistrict: operatingDistrict.trim(),
      originStand: {
        name: originStand.name.trim(),
        cityOrTown: originStand.cityOrTown?.trim() || "",
        district: originStand.district?.trim() || operatingDistrict.trim(),
        state: originStand.state?.trim() || operatingState.trim(),
      },
      destinationStand: {
        name: destinationStand.name.trim(),
        cityOrTown: destinationStand.cityOrTown?.trim() || "",
        district: destinationStand.district?.trim() || operatingDistrict.trim(),
        state: destinationStand.state?.trim() || operatingState.trim(),
      },
      viaRoute: viaRoute?.trim() || "",
      totalDistanceKm: Number(totalDistanceKm) || 0,
      estimatedDuration: estimatedDuration?.trim() || "",
      stops: formattedStops,
      approvalStatus,
      createdBy: req.user._id,
      approvedBy: isAdmin ? req.user._id : null,
      approvedAt: isAdmin ? new Date() : null,
      isActive: true,
    });

    await newRoute.save();
    await newRoute.populate("createdBy", "name email role platformEmployeeDetails");

    return res.status(201).json({
      success: true,
      message: isAdmin
        ? "Route created and active immediately."
        : "Route created successfully! Request submitted to Admin for approval.",
      route: newRoute,
    });
  } catch (error) {
    console.error("Create Route Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create route.",
    });
  }
};

/**
 * @desc    Get all routes with optional status and service filters
 * @route   GET /api/routes
 * @access  Protected
 */
export const getRoutes = async (req, res) => {
  try {
    const {
      approvalStatus,
      serviceType,
      serviceCategory,
      district,
      search,
      createdByMe,
    } = req.query;

    const query = {};

    // Role restrictions:
    // Platform employees or Admins can query any status.
    // Service Providers only see "approved" routes by default.
    const isStaffOrAdmin = ["admin", "platform_employee"].includes(req.user?.role);

    if (!isStaffOrAdmin) {
      query.approvalStatus = "approved";
      query.isActive = true;
    } else if (approvalStatus && approvalStatus !== "all") {
      query.approvalStatus = approvalStatus;
    }

    if (serviceType && serviceType !== "all") {
      query.serviceType = serviceType;
    }

    if (serviceCategory && serviceCategory !== "all") {
      query.serviceCategory = serviceCategory;
    }

    if (district && district !== "all") {
      query.operatingDistrict = new RegExp(`^${district}$`, "i");
    }

    if (createdByMe === "true" && req.user?._id) {
      query.createdBy = req.user._id;
    }

    if (search && search.trim()) {
      const sRegex = new RegExp(search.trim(), "i");
      query.$or = [
        { routeName: sRegex },
        { routeCode: sRegex },
        { "originStand.name": sRegex },
        { "destinationStand.name": sRegex },
        { viaRoute: sRegex },
        { "stops.stopName": sRegex },
      ];
    }

    const routes = await Route.find(query)
      .populate("createdBy", "name email role platformEmployeeDetails")
      .populate("approvedBy", "name email")
      .sort({ createdAt: -1 });

    // Count stats for staff/admin dashboard
    const stats = {
      total: await Route.countDocuments(),
      approved: await Route.countDocuments({ approvalStatus: "approved" }),
      pending: await Route.countDocuments({ approvalStatus: "pending_approval" }),
      rejected: await Route.countDocuments({ approvalStatus: "rejected" }),
    };

    return res.status(200).json({
      success: true,
      count: routes.length,
      stats,
      routes,
    });
  } catch (error) {
    console.error("Get Routes Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch routes.",
    });
  }
};

/**
 * @desc    Get matching approved predefined routes for Service Providers
 * @route   GET /api/routes/approved/match
 * @access  Protected (service_provider, provider_hr, operator, admin, platform_employee)
 */
export const getMatchingApprovedRoutes = async (req, res) => {
  try {
    const { serviceType, originStand, destinationStand, district, serviceCategory } = req.query;

    const query = {
      approvalStatus: "approved",
      isActive: true,
    };

    if (serviceCategory) {
      query.serviceCategory = serviceCategory;
    }

    if (serviceType && serviceType !== "all") {
      query.serviceType = serviceType;
    }

    if (district && district !== "all") {
      query.operatingDistrict = new RegExp(`^${district.trim()}$`, "i");
    }

    const conditions = [];

    if (originStand && originStand.trim()) {
      const origRegex = new RegExp(originStand.trim(), "i");
      conditions.push({
        $or: [
          { "originStand.name": origRegex },
          { "originStand.cityOrTown": origRegex },
          { "stops.stopName": origRegex },
        ],
      });
    }

    if (destinationStand && destinationStand.trim()) {
      const destRegex = new RegExp(destinationStand.trim(), "i");
      conditions.push({
        $or: [
          { "destinationStand.name": destRegex },
          { "destinationStand.cityOrTown": destRegex },
          { "stops.stopName": destRegex },
        ],
      });
    }

    if (conditions.length > 0) {
      query.$and = conditions;
    }

    const routes = await Route.find(query)
      .populate("createdBy", "name email")
      .sort({ routeName: 1 });

    return res.status(200).json({
      success: true,
      count: routes.length,
      routes,
    });
  } catch (error) {
    console.error("Matching Approved Routes Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to search approved routes.",
    });
  }
};

/**
 * @desc    Get a single route by ID
 * @route   GET /api/routes/:id
 * @access  Protected
 */
export const getRouteById = async (req, res) => {
  try {
    const route = await Route.findById(req.params.id)
      .populate("createdBy", "name email role platformEmployeeDetails")
      .populate("approvedBy", "name email");

    if (!route) {
      return res.status(404).json({
        success: false,
        message: "Route not found.",
      });
    }

    return res.status(200).json({
      success: true,
      route,
    });
  } catch (error) {
    console.error("Get Route By ID Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to retrieve route details.",
    });
  }
};

/**
 * @desc    Admin Approve or Reject a Route Request
 * @route   PATCH /api/routes/:id/approval
 * @access  Protected (admin only)
 */
export const updateRouteApproval = async (req, res) => {
  try {
    const { status, adminFeedback } = req.body;

    if (!["approved", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be either 'approved' or 'rejected'.",
      });
    }

    const route = await Route.findById(req.params.id);
    if (!route) {
      return res.status(404).json({
        success: false,
        message: "Route not found.",
      });
    }

    route.approvalStatus = status;
    route.approvedBy = req.user._id;
    route.approvedAt = new Date();
    if (adminFeedback !== undefined) {
      route.adminFeedback = adminFeedback.trim();
    }

    await route.save();
    await route.populate("createdBy", "name email");
    await route.populate("approvedBy", "name email");

    return res.status(200).json({
      success: true,
      message:
        status === "approved"
          ? `Route '${route.routeName}' approved and is now active for Service Providers!`
          : `Route '${route.routeName}' has been rejected.`,
      route,
    });
  } catch (error) {
    console.error("Update Route Approval Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update route approval.",
    });
  }
};

/**
 * @desc    Delete a route
 * @route   DELETE /api/routes/:id
 * @access  Protected (admin or creator)
 */
export const deleteRoute = async (req, res) => {
  try {
    const route = await Route.findById(req.params.id);
    if (!route) {
      return res.status(404).json({
        success: false,
        message: "Route not found.",
      });
    }

    const isAdmin = req.user.role === "admin";
    const isOwner = route.createdBy.toString() === req.user._id.toString();

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        success: false,
        message: "Unauthorized to delete this route.",
      });
    }

    await route.deleteOne();

    return res.status(200).json({
      success: true,
      message: `Route '${route.routeName}' deleted successfully.`,
    });
  } catch (error) {
    console.error("Delete Route Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete route.",
    });
  }
};

