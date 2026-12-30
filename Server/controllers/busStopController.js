import BusStop from "../models/BusStop.js";
import {
  INDIAN_STATES,
  STOP_CATEGORIES,
  findState,
  isValidStateDistrict,
} from "../data/indianStates.js";

const CODE_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,19}$/;

const normalizeCode = (value) =>
  String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const categoryLabel = (value) =>
  STOP_CATEGORIES.find((item) => item.value === value)?.label || value;

/**
 * Validate and normalize bus stop fields for both create and update operations.
 */
const validateBusStopPayload = async (body, excludeId = null) => {
  const { stopName, stopCode, town, landmark, category, state, district, latitude, longitude } = body;

  if (!stopName?.trim() || !town?.trim() || !category || !state?.trim() || !district?.trim()) {
    return {
      error: "Stop name, stop code, town, category, state, and district are required.",
    };
  }

  if (!STOP_CATEGORIES.some((item) => item.value === category)) {
    return { error: "Choose a valid stop category." };
  }

  const matchedState = findState(state);
  if (!matchedState) {
    return {
      error: "Select one of the 28 Indian states. Union Territories are not available.",
    };
  }

  if (!isValidStateDistrict(matchedState.name, district)) {
    return { error: `${district} is not a district of ${matchedState.name}.` };
  }

  const finalCode = normalizeCode(stopCode);
  if (!CODE_PATTERN.test(finalCode)) {
    return {
      error: "Stop code must be 3–20 characters using letters, numbers, and hyphens.",
    };
  }

  const lat = Number(latitude);
  const lng = Number(longitude);
  if (
    latitude === "" ||
    latitude === null ||
    latitude === undefined ||
    longitude === "" ||
    longitude === null ||
    longitude === undefined ||
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lng) ||
    lng < -180 ||
    lng > 180
  ) {
    return { error: "Enter a valid latitude (-90 to 90) and longitude (-180 to 180)." };
  }

  const duplicate = await BusStop.findOne({
    stopCode: finalCode,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });
  if (duplicate) {
    return { error: `Stop code '${finalCode}' is already used. Choose another code.` };
  }

  const matchedDistrict = matchedState.districts.find(
    (item) => item.toLowerCase() === district.trim().toLowerCase()
  );

  return {
    data: {
      stopName: stopName.trim(),
      stopCode: finalCode,
      town: town.trim(),
      landmark: landmark?.trim() || "",
      category,
      state: matchedState.name,
      district: matchedDistrict,
      latitude: lat,
      longitude: lng,
    },
  };
};

export const getBusStopLocations = async (_req, res) => {
  return res.status(200).json({
    success: true,
    stateCount: INDIAN_STATES.length,
    states: INDIAN_STATES.map(({ name, code, latitude, longitude, districts }) => ({
      name,
      code,
      latitude,
      longitude,
      districts,
    })),
    categories: STOP_CATEGORIES,
  });
};

export const checkStopCode = async (req, res) => {
  const stopCode = normalizeCode(req.query.code);
  if (!stopCode || !CODE_PATTERN.test(stopCode)) {
    return res.status(200).json({
      success: true,
      stopCode,
      available: false,
      message: "Use 3–20 letters, numbers, or hyphens.",
    });
  }

  const excludeId = req.query.excludeId;
  const existing = await BusStop.findOne({
    stopCode,
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).select("_id");

  return res.status(200).json({
    success: true,
    stopCode,
    available: !existing,
    message: existing ? "This stop code is already in use." : "Stop code is available.",
  });
};

export const createBusStop = async (req, res) => {
  try {
    const { data, error } = await validateBusStopPayload(req.body);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    // Both admin and platform_employee create bus stops independently (immediately active).
    // Newly created stops stay in the temporary queue (isConfirmed: false) until confirmed.
    const busStop = await BusStop.create({
      ...data,
      approvalStatus: "approved",
      isActive: true,
      isConfirmed: false,
      createdBy: req.user._id,
      creatorRole: req.user.role,
      reviewedBy: req.user._id,
      reviewerName: req.user.name || (req.user.role === "admin" ? "Admin" : "Platform Employee"),
      reviewedAt: new Date(),
    });

    await busStop.populate("createdBy", "name email role");

    return res.status(201).json({
      success: true,
      message: "Bus stop created and active immediately.",
      busStop,
    });
  } catch (error) {
    console.error("Create Bus Stop Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create bus stop.",
    });
  }
};

export const updateBusStop = async (req, res) => {
  try {
    const busStop = await BusStop.findById(req.params.id);
    if (!busStop) {
      return res.status(404).json({ success: false, message: "Bus stop not found." });
    }

    if (!["admin", "platform_employee"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to edit this bus stop.",
      });
    }

    const { data, error } = await validateBusStopPayload(req.body, busStop._id);
    if (error) {
      return res.status(400).json({ success: false, message: error });
    }

    Object.assign(busStop, data);
    busStop.approvalStatus = "approved";
    busStop.isActive = true;

    await busStop.save();
    await busStop.populate("createdBy", "name email role");
    await busStop.populate("reviewedBy", "name email");

    return res.status(200).json({
      success: true,
      message: `Bus stop '${busStop.stopName}' updated successfully.`,
      busStop,
    });
  } catch (error) {
    console.error("Update Bus Stop Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update bus stop.",
    });
  }
};

export const deleteBusStop = async (req, res) => {
  try {
    const busStop = await BusStop.findById(req.params.id);
    if (!busStop) {
      return res.status(404).json({ success: false, message: "Bus stop not found." });
    }

    if (!["admin", "platform_employee"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this bus stop.",
      });
    }

    const stopName = busStop.stopName;
    await busStop.deleteOne();

    return res.status(200).json({
      success: true,
      message: `Bus stop '${stopName}' deleted successfully.`,
      deletedId: req.params.id,
    });
  } catch (error) {
    console.error("Delete Bus Stop Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete bus stop.",
    });
  }
};

export const confirmBusStop = async (req, res) => {
  try {
    const busStop = await BusStop.findById(req.params.id);
    if (!busStop) {
      return res.status(404).json({ success: false, message: "Bus stop not found." });
    }

    const isAdmin = req.user.role === "admin";
    const isOwner = busStop.createdBy?.toString() === req.user._id.toString();

    if (!isAdmin && !isOwner) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to confirm this bus stop.",
      });
    }

    busStop.isConfirmed = true;
    busStop.confirmedBy = req.user._id;
    busStop.confirmedAt = new Date();
    busStop.approvalStatus = "approved";
    busStop.isActive = true;
    await busStop.save();

    return res.status(200).json({
      success: true,
      message: `Bus stop '${busStop.stopName}' confirmed and removed from the temporary list.`,
      confirmedId: busStop._id,
      busStop,
    });
  } catch (error) {
    console.error("Confirm Bus Stop Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to confirm bus stop.",
    });
  }
};

export const getBusStops = async (req, res) => {
  try {
    const { approvalStatus, state, district, search, temporary } = req.query;
    const query = {};

    if (temporary === "true") {
      query.isConfirmed = false;
      if (req.user.role !== "admin") {
        query.createdBy = req.user._id;
      }
    }

    if (approvalStatus && approvalStatus !== "all") {
      query.approvalStatus = approvalStatus;
    }
    if (state && state !== "all") query.state = state;
    if (district && district !== "all") query.district = district;

    if (search?.trim()) {
      const escapedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const pattern = new RegExp(escapedSearch, "i");
      query.$or = [
        { stopName: pattern },
        { stopCode: pattern },
        { town: pattern },
        { district: pattern },
        { landmark: pattern },
      ];
    }

    const busStops = await BusStop.find(query)
      .populate("createdBy", "name email role")
      .populate("reviewedBy", "name email")
      .sort({ createdAt: -1 });

    const stats = {
      total: await BusStop.countDocuments(),
      temporary: await BusStop.countDocuments({
        isConfirmed: false,
        ...(req.user.role !== "admin" ? { createdBy: req.user._id } : {}),
      }),
      pending: await BusStop.countDocuments({ approvalStatus: "pending" }),
      approved: await BusStop.countDocuments({ approvalStatus: "approved" }),
      rejected: await BusStop.countDocuments({ approvalStatus: "rejected" }),
    };

    return res.status(200).json({ success: true, count: busStops.length, stats, busStops });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch bus stops.",
    });
  }
};

export const reviewBusStop = async (req, res) => {
  try {
    const { decision, remarks } = req.body;
    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Decision must be approved or rejected.",
      });
    }
    if (decision === "rejected" && !remarks?.trim()) {
      return res.status(400).json({
        success: false,
        message: "A reason is required to reject a bus stop.",
      });
    }

    const busStop = await BusStop.findById(req.params.id);
    if (!busStop) {
      return res.status(404).json({ success: false, message: "Bus stop not found." });
    }
    if (busStop.approvalStatus !== "pending") {
      return res.status(400).json({
        success: false,
        message: "Only pending bus stops can be reviewed.",
      });
    }

    busStop.approvalStatus = decision;
    busStop.isActive = decision === "approved";
    busStop.reviewedBy = req.user._id;
    busStop.reviewerName = req.user.name || "Admin";
    busStop.reviewRemarks = remarks?.trim() || "";
    busStop.reviewedAt = new Date();
    await busStop.save();

    return res.status(200).json({
      success: true,
      message:
        decision === "approved"
          ? `${busStop.stopName} is approved and active.`
          : `${busStop.stopName} was rejected.`,
      busStop,
      categoryLabel: categoryLabel(busStop.category),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to review bus stop.",
    });
  }
};
