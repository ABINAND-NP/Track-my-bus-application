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
    const { stopName, stopCode, town, landmark, category, state, district, latitude, longitude } = req.body;

    if (!stopName?.trim() || !town?.trim() || !category || !state?.trim() || !district?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Stop name, stop code, town, category, state, and district are required.",
      });
    }

    if (!STOP_CATEGORIES.some((item) => item.value === category)) {
      return res.status(400).json({ success: false, message: "Choose a valid stop category." });
    }

    const matchedState = findState(state);
    if (!matchedState) {
      return res.status(400).json({
        success: false,
        message: "Select one of the 28 Indian states. Union Territories are not available.",
      });
    }

    if (!isValidStateDistrict(matchedState.name, district)) {
      return res.status(400).json({
        success: false,
        message: `${district} is not a district of ${matchedState.name}.`,
      });
    }

    const finalCode = normalizeCode(stopCode);
    if (!CODE_PATTERN.test(finalCode)) {
      return res.status(400).json({
        success: false,
        message: "Stop code must be 3–20 characters using letters, numbers, and hyphens.",
      });
    }

    const lat = Number(latitude);
    const lng = Number(longitude);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid latitude and longitude, or drop a pin on the map.",
      });
    }

    const duplicate = await BusStop.findOne({ stopCode: finalCode });
    if (duplicate) {
      return res.status(400).json({
        success: false,
        message: `Stop code '${finalCode}' is already used. Choose another code.`,
      });
    }

    const isAdmin = req.user.role === "admin";
    const busStop = await BusStop.create({
      stopName: stopName.trim(),
      stopCode: finalCode,
      town: town.trim(),
      landmark: landmark?.trim() || "",
      category,
      state: matchedState.name,
      district: matchedState.districts.find(
        (item) => item.toLowerCase() === district.trim().toLowerCase()
      ),
      latitude: lat,
      longitude: lng,
      approvalStatus: isAdmin ? "approved" : "pending",
      isActive: isAdmin,
      createdBy: req.user._id,
      creatorRole: req.user.role,
      reviewedBy: isAdmin ? req.user._id : null,
      reviewerName: isAdmin ? req.user.name || "Admin" : "",
      reviewedAt: isAdmin ? new Date() : null,
    });

    await busStop.populate("createdBy", "name email role");

    return res.status(201).json({
      success: true,
      message: isAdmin
        ? "Bus stop created and active immediately."
        : "Bus stop submitted. An admin must approve it before it becomes active.",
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

export const getBusStops = async (req, res) => {
  try {
    const { approvalStatus, state, district, search } = req.query;
    const query = {};

    if (approvalStatus && approvalStatus !== "all") {
      query.approvalStatus = approvalStatus;
    }
    if (state && state !== "all") query.state = state;
    if (district && district !== "all") query.district = district;

    if (search?.trim()) {
      const pattern = new RegExp(search.trim(), "i");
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
