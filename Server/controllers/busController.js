import Bus from "../models/Bus.js";
import Company from "../models/Company.js";

/**
 * @desc    Register a new Bus (Intra-District or Inter-District / Interstate)
 * @route   POST /api/buses/register
 * @access  Private (Service Provider & Admin)
 */
export const registerBus = async (req, res) => {
  try {
    const {
      serviceCategory,
      busNumber,
      fleetCode,
      busName,
      busMake,
      busModel,
      airConditioning,
      totalCapacity,
      intraDistrictDetails,
      interDistrictDetails,
      status,
    } = req.body;

    // ── 0. Strict Company Approval Gate ──────────────────────────────────────
    let ownerId = req.user._id;
    if (req.user.role === "provider_hr") {
      ownerId = req.user.serviceProviderId || req.user._id;
    }

    let verifiedCompany = null;

    // Super Admin bypasses, but all Service Providers & Staff must be approved
    if (req.user.role !== "admin") {
      verifiedCompany = await Company.findOne({ ownerId });

      if (!verifiedCompany) {
        return res.status(403).json({
          success: false,
          code: "COMPANY_NOT_REGISTERED",
          message:
            "Bus Registration blocked: You have not registered your company yet. Please register your company first under Company Registration to become an approved business partner.",
        });
      }

      if (verifiedCompany.registrationStatus !== "approved") {
        let statusMessage = "Your company registration is awaiting verification by Platform Admin or Platform Employee.";
        if (verifiedCompany.registrationStatus === "under_review") {
          statusMessage = "Your company registration is currently under review.";
        } else if (verifiedCompany.registrationStatus === "rejected") {
          statusMessage = `Your company registration was rejected. Reason: "${verifiedCompany.rejectionReason || "Requirements not met"}". Please update and resubmit your company registration.`;
        } else if (verifiedCompany.registrationStatus === "resubmission_required") {
          statusMessage = `Corrections were requested for your company registration. Remarks: "${verifiedCompany.correctionRemarks}". Please update details and resubmit.`;
        }

        return res.status(403).json({
          success: false,
          code: "COMPANY_NOT_APPROVED",
          registrationStatus: verifiedCompany.registrationStatus,
          message: `Bus Registration blocked: ${statusMessage}`,
        });
      }
    }

    // ── 1. Validate Category ────────────────────────────────────────────────
    if (!serviceCategory || !["intra_district", "inter_district"].includes(serviceCategory)) {
      return res.status(400).json({
        success: false,
        message: "Please choose a valid service category: 'intra_district' or 'inter_district'.",
      });
    }

    // ── 2. Validate Basic Shared Vehicle Details ────────────────────────────
    if (!busNumber || !busNumber.trim()) {
      return res.status(400).json({
        success: false,
        message: "Bus registration plate number is required.",
      });
    }

    if (!busMake || !busMake.trim()) {
      return res.status(400).json({
        success: false,
        message: "Bus manufacturer/make (e.g. Ashok Leyland, Tata, Volvo) is required.",
      });
    }

    if (!totalCapacity || Number(totalCapacity) < 10) {
      return res.status(400).json({
        success: false,
        message: "Total capacity is required and must be at least 10 seats.",
      });
    }

    const normalizedBusNumber = busNumber.trim().toUpperCase();

    // Check if duplicate bus plate exists
    const existingBus = await Bus.findOne({ busNumber: normalizedBusNumber });
    if (existingBus) {
      return res.status(400).json({
        success: false,
        message: `A bus with registration number "${normalizedBusNumber}" is already registered.`,
      });
    }

    // ── 3. Category-Specific Validation ─────────────────────────────────────
    let cleanedIntraDetails = null;
    let cleanedInterDetails = null;

    if (serviceCategory === "intra_district") {
      const {
        operatingState,
        operatingDistrict,
        serviceType,
        originTown,
        destinationTown,
        viaRoute,
        localStops,
      } = intraDistrictDetails || {};

      if (!operatingDistrict || !operatingDistrict.trim()) {
        return res.status(400).json({
          success: false,
          message: "Operating district is required for Intra-District service (e.g. Kannur).",
        });
      }

      if (!originTown || !originTown.trim()) {
        return res.status(400).json({
          success: false,
          message: "Starting town/stand inside the district is required.",
        });
      }

      if (!destinationTown || !destinationTown.trim()) {
        return res.status(400).json({
          success: false,
          message: "Destination town/stand inside the district is required.",
        });
      }

      // Clean local stops
      const parsedLocalStops = Array.isArray(localStops)
        ? localStops.map((s) => s.trim()).filter(Boolean)
        : typeof localStops === "string"
        ? localStops.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      cleanedIntraDetails = {
        operatingState: operatingState?.trim() || "Kerala",
        operatingDistrict: operatingDistrict.trim(),
        serviceType: serviceType || "ordinary",
        originTown: originTown.trim(),
        destinationTown: destinationTown.trim(),
        viaRoute: viaRoute?.trim() || null,
        localStops: parsedLocalStops,
      };
    } else {
      // serviceCategory === 'inter_district'
      const {
        seatingType,
        seatingLayout,
        origin,
        destination,
        majorStops,
        estimatedDuration,
        amenities,
      } = interDistrictDetails || {};

      if (!origin?.city || !origin.city.trim()) {
        return res.status(400).json({
          success: false,
          message: "Starting location city/town is required for Inter-District service.",
        });
      }

      if (!destination?.city || !destination.city.trim()) {
        return res.status(400).json({
          success: false,
          message: "Destination location city/town is required for Inter-District service.",
        });
      }

      const parsedMajorStops = Array.isArray(majorStops)
        ? majorStops.map((s) => s.trim()).filter(Boolean)
        : typeof majorStops === "string"
        ? majorStops.split(",").map((s) => s.trim()).filter(Boolean)
        : [];

      cleanedInterDetails = {
        seatingType: seatingType || "seater",
        seatingLayout: seatingLayout || "2+2",
        origin: {
          state: origin.state?.trim() || "",
          district: origin.district?.trim() || "",
          city: origin.city.trim(),
        },
        destination: {
          state: destination.state?.trim() || "",
          district: destination.district?.trim() || "",
          city: destination.city.trim(),
        },
        majorStops: parsedMajorStops,
        estimatedDuration: estimatedDuration?.trim() || null,
        amenities: {
          hasWifi: !!amenities?.hasWifi,
          hasChargingPoint: amenities?.hasChargingPoint !== false,
          hasReadingLight: amenities?.hasReadingLight !== false,
          hasBlanket: !!amenities?.hasBlanket,
          hasWaterBottle: !!amenities?.hasWaterBottle,
          hasEmergencyExit: amenities?.hasEmergencyExit !== false,
        },
      };
    }

    // ── 4. Instantiate & Save ────────────────────────────────────────────────
    const newBus = new Bus({
      serviceCategory,
      busNumber: normalizedBusNumber,
      fleetCode: fleetCode?.trim().toUpperCase() || null,
      busName: busName?.trim() || null,
      serviceProviderId: req.user._id,
      companyId: verifiedCompany?._id || null,
      busMake: busMake.trim(),
      busModel: busModel?.trim() || "",
      airConditioning: airConditioning || "NON_AC",
      totalCapacity: Number(totalCapacity),
      intraDistrictDetails: cleanedIntraDetails,
      interDistrictDetails: cleanedInterDetails,
      status: status || "active",
    });

    await newBus.save();

    return res.status(201).json({
      success: true,
      message: `Bus "${newBus.busNumber}" registered successfully under ${
        serviceCategory === "intra_district" ? "Intra-District" : "Inter-District / Interstate"
      } service.`,
      bus: newBus,
    });
  } catch (error) {
    console.error("Register Bus Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to register bus.",
    });
  }
};

/**
 * @desc    Get All Registered Buses (with optional category & search filter)
 * @route   GET /api/buses
 * @access  Private (Service Provider, Provider HR, Admin)
 */
export const getBuses = async (req, res) => {
  try {
    const { category, search, status } = req.query;

    const query = {};

    // Filter by Service Provider ownership (unless platform admin)
    if (req.user.role !== "admin") {
      query.serviceProviderId = req.user._id;
    }

    // Category filter
    if (category && ["intra_district", "inter_district"].includes(category)) {
      query.serviceCategory = category;
    }

    // Status filter
    if (status && ["active", "maintenance", "idle"].includes(status)) {
      query.status = status;
    }

    // Search query
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      query.$or = [
        { busNumber: regex },
        { fleetCode: regex },
        { busName: regex },
        { busMake: regex },
        { "intraDistrictDetails.operatingDistrict": regex },
        { "intraDistrictDetails.originTown": regex },
        { "intraDistrictDetails.destinationTown": regex },
        { "interDistrictDetails.origin.city": regex },
        { "interDistrictDetails.destination.city": regex },
      ];
    }

    const buses = await Bus.find(query).sort({ createdAt: -1 });

    // Category counts for quick stats
    const intraCount = await Bus.countDocuments({
      ...(req.user.role !== "admin" ? { serviceProviderId: req.user._id } : {}),
      serviceCategory: "intra_district",
    });

    const interCount = await Bus.countDocuments({
      ...(req.user.role !== "admin" ? { serviceProviderId: req.user._id } : {}),
      serviceCategory: "inter_district",
    });

    return res.status(200).json({
      success: true,
      count: buses.length,
      stats: {
        total: intraCount + interCount,
        intraDistrict: intraCount,
        interDistrict: interCount,
      },
      buses,
    });
  } catch (error) {
    console.error("Get Buses Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch registered buses.",
    });
  }
};

/**
 * @desc    Get Single Bus by ID
 * @route   GET /api/buses/:id
 * @access  Private
 */
export const getBusById = async (req, res) => {
  try {
    const { id } = req.params;
    const bus = await Bus.findById(id);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found.",
      });
    }

    // Check ownership
    if (req.user.role !== "admin" && bus.serviceProviderId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this bus.",
      });
    }

    return res.status(200).json({
      success: true,
      bus,
    });
  } catch (error) {
    console.error("Get Bus Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch bus details.",
    });
  }
};

/**
 * @desc    Delete a registered Bus
 * @route   DELETE /api/buses/:id
 * @access  Private (Service Provider, Admin)
 */
export const deleteBus = async (req, res) => {
  try {
    const { id } = req.params;
    const bus = await Bus.findById(id);

    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found.",
      });
    }

    if (req.user.role !== "admin" && bus.serviceProviderId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this bus.",
      });
    }

    await Bus.findByIdAndDelete(id);

    return res.status(200).json({
      success: true,
      message: `Bus "${bus.busNumber}" deleted successfully from fleet.`,
      deletedId: id,
    });
  } catch (error) {
    console.error("Delete Bus Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete bus.",
    });
  }
};

/**
 * @desc    Update Bus Status (active, maintenance, idle)
 * @route   PATCH /api/buses/:id/status
 * @access  Private (Service Provider, Provider HR, Admin)
 */
export const updateBusStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!["active", "maintenance", "idle"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be 'active', 'maintenance', or 'idle'.",
      });
    }

    const bus = await Bus.findById(id);
    if (!bus) {
      return res.status(404).json({
        success: false,
        message: "Bus not found.",
      });
    }

    if (req.user.role !== "admin" && bus.serviceProviderId.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to modify this bus.",
      });
    }

    bus.status = status;
    await bus.save();

    return res.status(200).json({
      success: true,
      message: `Bus status updated to ${status}.`,
      bus,
    });
  } catch (error) {
    console.error("Update Bus Status Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update bus status.",
    });
  }
};

