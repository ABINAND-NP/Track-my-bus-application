import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Bus,
  Plus,
  Search,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Sparkles,
  MapPin,
  Navigation,
  Wind,
  Users,
  Clock,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Filter,
  Check,
  Building,
  Milestone,
  Building2,
  Lock,
} from "lucide-react";
import {
  registerBusApi,
  getBusesApi,
  deleteBusApi,
  updateBusStatusApi,
  getApprovedRoutesApi,
  getMatchingApprovedRoutesApi,
  getMyCompanyApi,
} from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import ConfirmDeleteModal from "../../components/ConfirmDeleteModal";
import toast from "react-hot-toast";

const FALLBACK_APPROVED_ROUTES = [
  {
    _id: "approved-rte-1",
    routeName: "Kannur - Thalassery Coastal Highway (Ordinary)",
    routeCode: "RTE-KNR-TLS-ORD",
    serviceCategory: "intra_district",
    serviceType: "ordinary",
    operatingDistrict: "Kannur",
    originStand: { name: "Kannur Old Bus Stand" },
    destinationStand: { name: "Thalassery New Bus Stand" },
    viaRoute: "Via Thana, Thottada, Edakkad, Dharmadom",
    totalDistanceKm: 22,
    estimatedDuration: "50 mins",
    stops: [
      { stopName: "Kannur Old Bus Stand", isMajorStop: true },
      { stopName: "Thana Junction", isMajorStop: false },
      { stopName: "Thottada", isMajorStop: false },
      { stopName: "Chala", isMajorStop: false },
      { stopName: "Edakkad Town", isMajorStop: true },
      { stopName: "Muzhappilangad Beach", isMajorStop: false },
      { stopName: "Dharmadom Bridge", isMajorStop: true },
      { stopName: "Chirakkara", isMajorStop: false },
      { stopName: "Thalassery New Bus Stand", isMajorStop: true },
    ],
  },
  {
    _id: "approved-rte-2",
    routeName: "Kannur - Thalassery Limited Stop Express (LS)",
    routeCode: "RTE-KNR-TLS-LS",
    serviceCategory: "intra_district",
    serviceType: "limited_stop",
    operatingDistrict: "Kannur",
    originStand: { name: "Kannur Old Bus Stand" },
    destinationStand: { name: "Thalassery New Bus Stand" },
    viaRoute: "Via NH 66 Coastal Bypass",
    totalDistanceKm: 22,
    estimatedDuration: "35 mins",
    stops: [
      { stopName: "Kannur Old Bus Stand", isMajorStop: true },
      { stopName: "Thana Junction", isMajorStop: true },
      { stopName: "Edakkad Town", isMajorStop: true },
      { stopName: "Dharmadom Bridge", isMajorStop: true },
      { stopName: "Thalassery New Bus Stand", isMajorStop: true },
    ],
  },
  {
    _id: "approved-rte-3",
    routeName: "Kannur - Thalassery Fast Passenger Direct (FP)",
    routeCode: "RTE-KNR-TLS-FP",
    serviceCategory: "intra_district",
    serviceType: "fast_passenger",
    operatingDistrict: "Kannur",
    originStand: { name: "Kannur Old Bus Stand" },
    destinationStand: { name: "Thalassery New Bus Stand" },
    viaRoute: "Via NH 66 Direct Highway Corridor",
    totalDistanceKm: 22,
    estimatedDuration: "28 mins",
    stops: [
      { stopName: "Kannur Old Bus Stand", isMajorStop: true },
      { stopName: "Edakkad Town", isMajorStop: true },
      { stopName: "Thalassery New Bus Stand", isMajorStop: true },
    ],
  },
  {
    _id: "approved-rte-4",
    routeName: "Kannur - Payyanur North Trunk Line",
    routeCode: "RTE-KNR-PYR-ORD",
    serviceCategory: "intra_district",
    serviceType: "ordinary",
    operatingDistrict: "Kannur",
    originStand: { name: "Kannur New Bus Stand" },
    destinationStand: { name: "Payyanur New Bus Stand" },
    viaRoute: "Via Valapattanam, Pappinisseri, Pazhayangadi, Pilathara",
    totalDistanceKm: 44,
    estimatedDuration: "1 hr 15 mins",
    stops: [
      { stopName: "Kannur New Bus Stand", isMajorStop: true },
      { stopName: "Valapattanam Toll Bridge", isMajorStop: true },
      { stopName: "Pappinisseri", isMajorStop: false },
      { stopName: "Kannapuram", isMajorStop: false },
      { stopName: "Cherukunnu", isMajorStop: false },
      { stopName: "Pazhayangadi", isMajorStop: true },
      { stopName: "Pilathara", isMajorStop: true },
      { stopName: "Payyanur New Bus Stand", isMajorStop: true },
    ],
  },
];

const DEFAULT_FALLBACK_BUSES = [
  {
    _id: "bus-demo-1",
    serviceCategory: "intra_district",
    busNumber: "KL-13-AB-4021",
    fleetCode: "KNR-101",
    busName: "Malabar Ordinary Express",
    busMake: "Ashok Leyland",
    busModel: "Viking 160 HP",
    airConditioning: "NON_AC",
    totalCapacity: 48,
    status: "active",
    intraDistrictDetails: {
      operatingState: "Kerala",
      operatingDistrict: "Kannur",
      serviceType: "limited_stop",
      originTown: "Kannur Old Bus Stand",
      destinationTown: "Thalassery New Stand",
      viaRoute: "Via NH 66 Coastal Road",
      localStops: ["Edakkad", "Kadalayi", "Muzhappilangad Beach", "Dharmadam"],
    },
    createdAt: new Date().toISOString(),
  },
  {
    _id: "bus-demo-2",
    serviceCategory: "inter_district",
    busNumber: "KL-13-AK-8899",
    fleetCode: "EXP-204",
    busName: "Kannur-Bangalore Royal Line",
    busMake: "Volvo",
    busModel: "9600 Multi-Axle",
    airConditioning: "AC",
    totalCapacity: 36,
    status: "active",
    interDistrictDetails: {
      seatingType: "seater_cum_sleeper",
      seatingLayout: "2+1",
      origin: { state: "Kerala", district: "Kannur", city: "Kannur Central" },
      destination: { state: "Karnataka", district: "Bangalore Urban", city: "Bangalore Majestic" },
      majorStops: ["Mattannur", "Iritty", "Virajpet", "Gonikoppal", "Mysore", "Mandya"],
      estimatedDuration: "8 hrs 30 mins",
      amenities: {
        hasWifi: true,
        hasChargingPoint: true,
        hasBlanket: true,
        hasWaterBottle: true,
        hasReadingLight: true,
        hasEmergencyExit: true,
      },
    },
    createdAt: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    _id: "bus-demo-3",
    serviceCategory: "inter_district",
    busNumber: "KL-13-F-1122",
    fleetCode: "TVM-09",
    busName: "Malabar Super Express",
    busMake: "BharatBenz",
    busModel: "1624 Glider",
    airConditioning: "AC",
    totalCapacity: 40,
    status: "active",
    interDistrictDetails: {
      seatingType: "semi_sleeper",
      seatingLayout: "2+2",
      origin: { state: "Kerala", district: "Kannur", city: "Kannur Town" },
      destination: { state: "Kerala", district: "Thiruvananthapuram", city: "Trivandrum Thampanoor" },
      majorStops: ["Kozhikode", "Malappuram", "Thrissur", "Ernakulam", "Kollam"],
      estimatedDuration: "10 hrs 15 mins",
      amenities: {
        hasWifi: false,
        hasChargingPoint: true,
        hasBlanket: false,
        hasWaterBottle: true,
        hasReadingLight: true,
        hasEmergencyExit: true,
      },
    },
    createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

export default function RegisterBus() {
  const { user } = useAuth();
  const [buses, setBuses] = useState(DEFAULT_FALLBACK_BUSES);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);

  // ── Delete State ────────────────────────────────────────────────────────
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // ── Form State ──────────────────────────────────────────────────────────
  const [serviceCategory, setServiceCategory] = useState("intra_district");

  // Common Fields
  const [busNumber, setBusNumber] = useState("");
  const [fleetCode, setFleetCode] = useState("");
  const [busName, setBusName] = useState("");
  const [busMake, setBusMake] = useState("Ashok Leyland");
  const [busModel, setBusModel] = useState("");
  const [airConditioning, setAirConditioning] = useState("NON_AC");
  const [totalCapacity, setTotalCapacity] = useState(48);

  // Intra-District Fields
  const [operatingState, setOperatingState] = useState("Kerala");
  const [operatingDistrict, setOperatingDistrict] = useState("Kannur");
  const [intraServiceType, setIntraServiceType] = useState("limited_stop");
  const [originTown, setOriginTown] = useState("");
  const [destinationTown, setDestinationTown] = useState("");
  const [viaRoute, setViaRoute] = useState("");
  const [localStopsInput, setLocalStopsInput] = useState("");

  // Inter-District / Interstate Fields
  const [seatingType, setSeatingType] = useState("semi_sleeper");
  const [seatingLayout, setSeatingLayout] = useState("2+2");
  const [originState, setOriginState] = useState("Kerala");
  const [originDistrict, setOriginDistrict] = useState("Kannur");
  const [originCity, setOriginCity] = useState("");
  const [destState, setDestState] = useState("Karnataka");
  const [destDistrict, setDestDistrict] = useState("Bangalore Urban");
  const [destCity, setDestCity] = useState("");
  const [majorStopsInput, setMajorStopsInput] = useState("");
  const [estimatedDuration, setEstimatedDuration] = useState("");
  const [amenities, setAmenities] = useState({
    hasWifi: false,
    hasChargingPoint: true,
    hasReadingLight: true,
    hasBlanket: false,
    hasWaterBottle: false,
  });

  const isOperator = user?.role === "operator";

  // ── Approved Predefined Routes State ──────────────────────────────────────
  const [approvedRoutes, setApprovedRoutes] = useState(FALLBACK_APPROVED_ROUTES);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [loadingRoutes, setLoadingRoutes] = useState(false);

  // Fetch approved routes from backend
  const fetchApprovedRoutes = async () => {
    setLoadingRoutes(true);
    try {
      const res = await getApprovedRoutesApi({
        serviceCategory,
        serviceType: serviceCategory === "intra_district" ? intraServiceType : undefined,
        district: serviceCategory === "intra_district" ? operatingDistrict : undefined,
      });
      if (res.data?.success && res.data.routes?.length > 0) {
        setApprovedRoutes(res.data.routes);
      } else {
        const filtered = FALLBACK_APPROVED_ROUTES.filter(
          (r) =>
            r.serviceCategory === serviceCategory &&
            (!intraServiceType || r.serviceType === intraServiceType)
        );
        setApprovedRoutes(filtered.length > 0 ? filtered : FALLBACK_APPROVED_ROUTES);
      }
    } catch (err) {
      const filtered = FALLBACK_APPROVED_ROUTES.filter(
        (r) =>
          r.serviceCategory === serviceCategory &&
          (!intraServiceType || r.serviceType === intraServiceType)
      );
      setApprovedRoutes(filtered.length > 0 ? filtered : FALLBACK_APPROVED_ROUTES);
    } finally {
      setLoadingRoutes(false);
    }
  };

  useEffect(() => {
    fetchApprovedRoutes();
  }, [serviceCategory, intraServiceType, operatingDistrict]);

  const handleSelectPredefinedRoute = (route) => {
    setSelectedRouteId(route._id || route.routeCode);

    if (serviceCategory === "intra_district") {
      if (route.operatingDistrict) setOperatingDistrict(route.operatingDistrict);
      if (route.serviceType) setIntraServiceType(route.serviceType);
      if (route.originStand?.name) setOriginTown(route.originStand.name);
      if (route.destinationStand?.name) setDestinationTown(route.destinationStand.name);
      if (route.viaRoute) setViaRoute(route.viaRoute);

      const stopNames = route.stops?.map((s) => s.stopName) || [];
      setLocalStopsInput(stopNames.join(", "));

      toast.success(
        `Predefined Route applied: ${route.routeName} (${route.stops?.length || 0} stops)!`,
        { icon: "🛣️" }
      );
    } else {
      if (route.originStand?.name) setOriginCity(route.originStand.name);
      if (route.destinationStand?.name) setDestCity(route.destinationStand.name);
      if (route.viaRoute) setViaRoute(route.viaRoute);
      const stopNames = route.stops?.map((s) => s.stopName) || [];
      setMajorStopsInput(stopNames.join(", "));
      if (route.estimatedDuration) setEstimatedDuration(route.estimatedDuration);

      toast.success(`Predefined corridor applied: ${route.routeName}!`, { icon: "🛣️" });
    }
  };

  const handleClearPredefinedRoute = () => {
    setSelectedRouteId(null);
    setOriginTown("");
    setDestinationTown("");
    setViaRoute("");
    setLocalStopsInput("");
    toast("Predefined route cleared. You can type custom stands.", { icon: "🧹" });
  };

  // ── Company Approval Gate State ─────────────────────────────────────────
  const [companyData, setCompanyData] = useState(null);
  const [checkingCompany, setCheckingCompany] = useState(true);

  const fetchCompanyStatus = async () => {
    try {
      setCheckingCompany(true);
      const res = await getMyCompanyApi();
      if (res.data?.success && res.data.company) {
        setCompanyData(res.data.company);
      } else {
        setCompanyData(null);
      }
    } catch (err) {
      console.warn("Could not check company approval status:", err);
      setCompanyData(null);
    } finally {
      setCheckingCompany(false);
    }
  };

  useEffect(() => {
    fetchCompanyStatus();
  }, []);

  const isCompanyApproved = user?.role === "admin" || companyData?.registrationStatus === "approved";

  // Fetch registered buses from backend
  const fetchBuses = async () => {
    setIsLoading(true);
    try {
      const res = await getBusesApi();
      if (res.data?.success && res.data.buses?.length > 0) {
        setBuses(res.data.buses);
      }
    } catch (err) {
      console.log("Using initial/cached fleet list.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBuses();
  }, []);

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isCompanyApproved) {
      toast.error(
        "Bus registration is locked! You must first register your company and have it approved by Platform Admin or Platform Employee."
      );
      return;
    }

    if (!busNumber.trim()) {
      toast.error("Bus registration plate number is required.");
      return;
    }
    if (!busMake.trim()) {
      toast.error("Bus manufacturer/make is required.");
      return;
    }
    if (!totalCapacity || Number(totalCapacity) < 10) {
      toast.error("Total seating capacity must be at least 10.");
      return;
    }

    let payload = {
      serviceCategory,
      busNumber: busNumber.trim(),
      fleetCode: fleetCode.trim() || null,
      busName: busName.trim() || null,
      busMake: busMake.trim(),
      busModel: busModel.trim() || "",
      airConditioning,
      totalCapacity: Number(totalCapacity),
      status: "active",
    };

    if (serviceCategory === "intra_district") {
      if (!operatingDistrict.trim()) {
        toast.error("Operating district is required (e.g. Kannur).");
        return;
      }
      if (!originTown.trim() || !destinationTown.trim()) {
        toast.error("Both starting town and destination town within the district are required.");
        return;
      }

      payload.intraDistrictDetails = {
        operatingState: operatingState.trim(),
        operatingDistrict: operatingDistrict.trim(),
        serviceType: intraServiceType,
        originTown: originTown.trim(),
        destinationTown: destinationTown.trim(),
        viaRoute: viaRoute.trim() || null,
        localStops: localStopsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      };
    } else {
      // inter_district
      if (!originCity.trim() || !destCity.trim()) {
        toast.error("Both origin city and destination city are required.");
        return;
      }

      payload.interDistrictDetails = {
        seatingType,
        seatingLayout,
        origin: {
          state: originState.trim(),
          district: originDistrict.trim(),
          city: originCity.trim(),
        },
        destination: {
          state: destState.trim(),
          district: destDistrict.trim(),
          city: destCity.trim(),
        },
        majorStops: majorStopsInput
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        estimatedDuration: estimatedDuration.trim() || null,
        amenities,
      };
    }

    setIsSubmitting(true);
    try {
      const res = await registerBusApi(payload);
      if (res.data?.success) {
        toast.success(
          `Bus ${payload.busNumber} registered successfully as ${
            serviceCategory === "intra_district" ? "Intra-District" : "Inter-District"
          }!`
        );
        if (res.data.bus) {
          setBuses((prev) => [res.data.bus, ...prev]);
        }
        // Reset form
        setBusNumber("");
        setFleetCode("");
        setBusName("");
        setBusModel("");
        setOriginTown("");
        setDestinationTown("");
        setViaRoute("");
        setLocalStopsInput("");
        setOriginCity("");
        setDestCity("");
        setMajorStopsInput("");
        setEstimatedDuration("");
        setIsFormOpen(false);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to register bus.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Handlers
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      try {
        await deleteBusApi(deleteTarget._id);
      } catch (apiErr) {
        if (!deleteTarget._id.startsWith("bus-demo-")) throw apiErr;
      }
      setBuses((prev) => prev.filter((b) => b._id !== deleteTarget._id));
      toast.success(`Bus ${deleteTarget.busNumber} removed from fleet.`);
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete bus.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Status toggle
  const handleToggleStatus = async (bus) => {
    const nextStatus = bus.status === "active" ? "maintenance" : "active";
    try {
      await updateBusStatusApi(bus._id, nextStatus);
      setBuses((prev) =>
        prev.map((b) => (b._id === bus._id ? { ...b, status: nextStatus } : b))
      );
      toast.success(`Bus ${bus.busNumber} marked as ${nextStatus}.`);
    } catch (err) {
      // Fallback local state toggle
      setBuses((prev) =>
        prev.map((b) => (b._id === bus._id ? { ...b, status: nextStatus } : b))
      );
      toast.success(`Bus ${bus.busNumber} updated to ${nextStatus}.`);
    }
  };

  // Filtered List
  const filteredBuses = buses.filter((bus) => {
    const matchesCategory =
      activeCategoryFilter === "ALL" || bus.serviceCategory === activeCategoryFilter;

    const query = searchTerm.toLowerCase();
    const matchesSearch =
      bus.busNumber.toLowerCase().includes(query) ||
      (bus.fleetCode && bus.fleetCode.toLowerCase().includes(query)) ||
      (bus.busName && bus.busName.toLowerCase().includes(query)) ||
      (bus.busMake && bus.busMake.toLowerCase().includes(query)) ||
      (bus.intraDistrictDetails?.operatingDistrict &&
        bus.intraDistrictDetails.operatingDistrict.toLowerCase().includes(query)) ||
      (bus.intraDistrictDetails?.originTown &&
        bus.intraDistrictDetails.originTown.toLowerCase().includes(query)) ||
      (bus.intraDistrictDetails?.destinationTown &&
        bus.intraDistrictDetails.destinationTown.toLowerCase().includes(query)) ||
      (bus.interDistrictDetails?.origin?.city &&
        bus.interDistrictDetails.origin.city.toLowerCase().includes(query)) ||
      (bus.interDistrictDetails?.destination?.city &&
        bus.interDistrictDetails.destination.city.toLowerCase().includes(query));

    return matchesCategory && matchesSearch;
  });

  const intraCount = buses.filter((b) => b.serviceCategory === "intra_district").length;
  const interCount = buses.filter((b) => b.serviceCategory === "inter_district").length;

  return (
    <div className="space-y-8">
      {/* ── Top Header Banner ────────────────────────────────────────────── */}
      <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-400 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Fleet Registration & Categorization
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Bus Registration
            </h2>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Register vehicles under <strong className="text-emerald-400 font-semibold">Intra-District</strong> (local single-district service, walk-in boarding) or{" "}
              <strong className="text-cyan-400 font-semibold">Inter-District / Interstate</strong> (long-distance routes crossing districts or state borders).
            </p>
          </div>

          {!isOperator && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!isCompanyApproved) {
                    toast.error("Please register your company first and await approval by Admin/Platform Employee.");
                    return;
                  }
                  setIsFormOpen(!isFormOpen);
                }}
                className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold transition-all shadow-lg ${
                  !isCompanyApproved
                    ? "bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed opacity-90"
                    : isFormOpen
                    ? "bg-slate-800 text-slate-200 border border-slate-700 hover:bg-slate-750 cursor-pointer"
                    : "bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 shadow-emerald-500/20 cursor-pointer"
                }`}
              >
                {!isCompanyApproved ? (
                  <>
                    <Lock className="w-4 h-4 text-amber-400" />
                    <span>Company Approval Required</span>
                  </>
                ) : (
                  <>
                    <Plus className={`w-4 h-4 ${isFormOpen ? "rotate-45" : ""} transition-transform`} />
                    <span>{isFormOpen ? "Close Registration Form" : "Register New Bus"}</span>
                  </>
                )}
              </button>

              <button
                onClick={fetchBuses}
                className="p-2.5 rounded-xl text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-750 border border-slate-700 transition-colors"
                title="Refresh Fleet"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── COMPANY APPROVAL GATE CARD ──────────────────────────────────── */}
      {!isCompanyApproved && (
        <div className="p-6 rounded-2xl bg-gradient-to-r from-amber-500/10 via-slate-900 to-amber-500/5 border border-amber-500/30 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 mt-0.5">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-white">
                    Bus Registration is Locked
                  </h3>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                    Company Approval Required
                  </span>
                </div>
                <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                  {!companyData || companyData.registrationStatus === "not_submitted"
                    ? "You must first register your company and have it approved by Platform Admin or Platform Employee before you can register fleet buses."
                    : companyData.registrationStatus === "pending"
                    ? `Your company registration for '${companyData.companyName}' is awaiting verification by Platform Admin or Platform Employee. Bus registration will unlock as soon as one reviewer approves your request.`
                    : companyData.registrationStatus === "under_review"
                    ? `Your company registration for '${companyData.companyName}' is currently under review.`
                    : companyData.registrationStatus === "rejected"
                    ? `Your company registration was rejected. Reason: "${companyData.rejectionReason}". Please update your company details or documents and resubmit.`
                    : companyData.registrationStatus === "resubmission_required"
                    ? `Reviewers requested corrections on your company registration. Remarks: "${companyData.correctionRemarks}". Please update and resubmit to unlock bus registration.`
                    : "Company verification is required."}
                </p>
              </div>
            </div>

            <Link
              to="/dashboard/company-registration"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 shadow-md shadow-amber-500/20 transition-all shrink-0 cursor-pointer self-start sm:self-auto"
            >
              <Building2 className="w-4 h-4" />
              <span>
                {!companyData || companyData.registrationStatus === "not_submitted"
                  ? "Register Company Now"
                  : companyData.registrationStatus === "rejected" || companyData.registrationStatus === "resubmission_required"
                  ? "Update & Resubmit Company"
                  : "View Company Status"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* ── Registration Form (Collapsible / Toggleable) ──────────────────── */}
      {isFormOpen && !isOperator && isCompanyApproved && (
        <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl space-y-8 animate-in fade-in duration-200">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Step 1 of 2
            </span>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Select Bus Service Category
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose the operational scope. The registration form will adapt dynamically to display only relevant route fields.
            </p>
          </div>

          {/* Category Choice Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Card 1: Intra-District */}
            <button
              type="button"
              onClick={() => setServiceCategory("intra_district")}
              className={`p-5 rounded-2xl text-left border transition-all relative overflow-hidden group ${
                serviceCategory === "intra_district"
                  ? "bg-gradient-to-br from-emerald-500/15 via-emerald-950/30 to-slate-900 border-emerald-500/60 shadow-lg shadow-emerald-500/15"
                  : "bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-950"
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold ${
                    serviceCategory === "intra_district"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-slate-850 text-slate-400 group-hover:text-slate-200"
                  }`}
                >
                  <Navigation className="w-5 h-5" />
                </div>
                {serviceCategory === "intra_district" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500 text-slate-950 text-[10px] font-bold">
                    <Check className="w-3 h-3" /> Selected
                  </span>
                )}
              </div>

              <h4 className="text-base font-bold text-white mb-1">Intra-District Bus</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                For buses operating locally inside <strong>one specific district</strong> (e.g. Services running only within <em>Kannur District, Kerala</em>).
              </p>

              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                <span className="text-emerald-400 font-medium">Walk-In Local Boarding</span>
                <span className="text-slate-400">Single District Route</span>
              </div>
            </button>

            {/* Card 2: Inter-District / Interstate */}
            <button
              type="button"
              onClick={() => setServiceCategory("inter_district")}
              className={`p-5 rounded-2xl text-left border transition-all relative overflow-hidden group ${
                serviceCategory === "inter_district"
                  ? "bg-gradient-to-br from-cyan-500/15 via-cyan-950/30 to-slate-900 border-cyan-500/60 shadow-lg shadow-cyan-500/15"
                  : "bg-slate-950/70 border-slate-800 hover:border-slate-700 hover:bg-slate-950"
              }`}
            >
              <div className="flex items-start justify-between mb-3">
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center font-bold ${
                    serviceCategory === "inter_district"
                      ? "bg-cyan-500/20 text-cyan-300"
                      : "bg-slate-850 text-slate-400 group-hover:text-slate-200"
                  }`}
                >
                  <Milestone className="w-5 h-5" />
                </div>
                {serviceCategory === "inter_district" && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-400 text-slate-950 text-[10px] font-bold">
                    <Check className="w-3 h-3" /> Selected
                  </span>
                )}
              </div>

              <h4 className="text-base font-bold text-white mb-1">Inter-District / Interstate Bus</h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                For long-distance transit traveling <strong>across districts or interstate</strong> (e.g. <em>Kannur to Bangalore</em> or <em>Kannur to Trivandrum</em>).
              </p>

              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                <span className="text-cyan-400 font-medium">Long Distance Hubs</span>
                <span className="text-slate-400">Multi-Stop Highway Transit</span>
              </div>
            </button>
          </div>

          {/* Form Fields Container */}
          <form onSubmit={handleSubmit} className="space-y-7 pt-4 border-t border-slate-800">
            {/* ── Section A: Basic Vehicle Info (Shared) ─────────────────── */}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Step 2 of 2
              </span>
              <h4 className="text-base font-bold text-white tracking-tight mb-4">
                Basic Vehicle Details
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Bus Number (Plate) */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Registration Plate <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={busNumber}
                    onChange={(e) => setBusNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. KL-13-AB-4021"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 uppercase"
                  />
                </div>

                {/* Fleet / Callsign Code */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Fleet / Bus Code
                  </label>
                  <input
                    type="text"
                    value={fleetCode}
                    onChange={(e) => setFleetCode(e.target.value.toUpperCase())}
                    placeholder="e.g. KNR-101 / EXP-04"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500 uppercase"
                  />
                </div>

                {/* Bus Service / Commercial Name */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Bus / Service Name
                  </label>
                  <input
                    type="text"
                    value={busName}
                    onChange={(e) => setBusName(e.target.value)}
                    placeholder="e.g. Malabar Express"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Manufacturer / Make */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Bus Make / Chassis <span className="text-emerald-400">*</span>
                  </label>
                  <select
                    value={busMake}
                    onChange={(e) => setBusMake(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Ashok Leyland">Ashok Leyland</option>
                    <option value="Tata Motors">Tata Motors</option>
                    <option value="Eicher">Eicher</option>
                    <option value="Volvo">Volvo</option>
                    <option value="BharatBenz">BharatBenz</option>
                    <option value="Scania">Scania</option>
                    <option value="SML Isuzu">SML Isuzu</option>
                  </select>
                </div>

                {/* Model */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Model Specification
                  </label>
                  <input
                    type="text"
                    value={busModel}
                    onChange={(e) => setBusModel(e.target.value)}
                    placeholder="e.g. Viking 160 HP, 9600 Luxury"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Air Conditioning */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Air Conditioning <span className="text-emerald-400">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAirConditioning("NON_AC")}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        airConditioning === "NON_AC"
                          ? "bg-slate-800 border-slate-600 text-white shadow-sm"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      Non-AC
                    </button>
                    <button
                      type="button"
                      onClick={() => setAirConditioning("AC")}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all ${
                        airConditioning === "AC"
                          ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300 shadow-sm"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      AC
                    </button>
                  </div>
                </div>

                {/* Total Capacity */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Total Seat Capacity <span className="text-emerald-400">*</span>
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={80}
                    required
                    value={totalCapacity}
                    onChange={(e) => setTotalCapacity(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            {/* ── Section B1: INTRA-DISTRICT EXCLUSIVE FIELDS ──────────────── */}
            {serviceCategory === "intra_district" && (
              <div className="p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/25 space-y-5 animate-in fade-in duration-150">
                <div className="flex items-center justify-between border-b border-emerald-500/20 pb-3">
                  <div className="flex items-center gap-2">
                    <Navigation className="w-4 h-4 text-emerald-400" />
                    <h5 className="text-sm font-bold text-white">
                      Intra-District Local Operating Scope & Stops
                    </h5>
                  </div>
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                    Single District Service
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Operating State */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Operating State
                    </label>
                    <input
                      type="text"
                      required
                      value={operatingState}
                      onChange={(e) => setOperatingState(e.target.value)}
                      placeholder="e.g. Kerala"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Operating District */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Single Operating District <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={operatingDistrict}
                      onChange={(e) => setOperatingDistrict(e.target.value)}
                      placeholder="e.g. Kannur"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                    <span className="text-[10px] text-slate-400 mt-1 block">
                      Operates exclusively inside this single district boundary.
                    </span>
                  </div>

                  {/* Local Service Type */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Local Service Type
                    </label>
                    <select
                      value={intraServiceType}
                      onChange={(e) => setIntraServiceType(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                    >
                      <option value="ordinary">Ordinary Local Service</option>
                      <option value="limited_stop">Limited Stop (LS)</option>
                      <option value="fast_passenger">Fast Passenger (FP)</option>
                      <option value="city_circular">City Circular / Shuttle</option>
                    </select>
                  </div>

                  {/* Origin Town / Stand */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Origin Town / Stand <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={originTown}
                      onChange={(e) => setOriginTown(e.target.value)}
                      placeholder="e.g. Kannur Old Bus Stand"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Destination Town / Stand */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Destination Town / Stand <span className="text-emerald-400">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      value={destinationTown}
                      onChange={(e) => setDestinationTown(e.target.value)}
                      placeholder="e.g. Thalassery New Stand"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Via Route Description */}
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Via Route Description
                    </label>
                    <input
                      type="text"
                      value={viaRoute}
                      onChange={(e) => setViaRoute(e.target.value)}
                      placeholder="e.g. Via NH 66 Coastal Road"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* ── Predefined Approved Routes Catalog Picker ──────────────── */}
                <div className="p-4 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-3.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-850 pb-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                        <Milestone className="w-4 h-4" />
                      </div>
                      <div>
                        <h6 className="text-xs font-bold text-white flex items-center gap-2">
                          <span>Approved Predefined Routes & Stops</span>
                          <span className="text-[10px] font-mono px-2 py-0.2 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                            Admin Approved
                          </span>
                        </h6>
                        <p className="text-[11px] text-slate-400">
                          Predefined by Platform HR according to service type ({intraServiceType === "limited_stop" ? "LS" : intraServiceType === "fast_passenger" ? "FP" : "Ordinary"}). Click any route below to auto-fill certified stands & stops.
                        </p>
                      </div>
                    </div>

                    {selectedRouteId && (
                      <button
                        type="button"
                        onClick={handleClearPredefinedRoute}
                        className="text-xs font-semibold text-rose-400 hover:text-rose-300 transition-colors cursor-pointer self-start sm:self-auto"
                      >
                        ✕ Clear & Use Custom Stands
                      </button>
                    )}
                  </div>

                  {/* Filtered Approved Routes Grid */}
                  {approvedRoutes.filter((r) => r.serviceCategory === "intra_district").length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-400">
                      No approved routes found for this category. You can manually enter origin, destination, and stops above.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {approvedRoutes
                        .filter((r) => r.serviceCategory === "intra_district")
                        .map((route) => {
                          const isSelected = selectedRouteId === (route._id || route.routeCode);
                          const matchesServiceType = !intraServiceType || route.serviceType === intraServiceType;
                          const matchesOrigin = !originTown.trim() || route.originStand?.name?.toLowerCase().includes(originTown.toLowerCase()) || route.stops?.some(s => s.stopName.toLowerCase().includes(originTown.toLowerCase()));
                          const matchesDest = !destinationTown.trim() || route.destinationStand?.name?.toLowerCase().includes(destinationTown.toLowerCase()) || route.stops?.some(s => s.stopName.toLowerCase().includes(destinationTown.toLowerCase()));
                          const isRecommended = matchesServiceType && (matchesOrigin || matchesDest);

                          return (
                            <div
                              key={route._id || route.routeCode}
                              onClick={() => handleSelectPredefinedRoute(route)}
                              className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left space-y-2 group ${
                                isSelected
                                  ? "bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/50 shadow-md"
                                  : isRecommended
                                  ? "bg-slate-900/90 border-slate-700 hover:border-emerald-500/60 hover:bg-slate-850"
                                  : "bg-slate-950/60 border-slate-850 opacity-80 hover:opacity-100 hover:border-slate-700"
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-bold text-white group-hover:text-emerald-300 transition-colors">
                                      {route.routeName}
                                    </span>
                                    <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded bg-slate-800 text-slate-300">
                                      {route.routeCode}
                                    </span>
                                    {route.serviceType === "limited_stop" && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                                        LS
                                      </span>
                                    )}
                                    {route.serviceType === "fast_passenger" && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30">
                                        FP
                                      </span>
                                    )}
                                    {route.serviceType === "ordinary" && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                        Ordinary
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5 text-xs text-slate-300 mt-1">
                                    <span className="font-semibold text-emerald-400">{route.originStand?.name}</span>
                                    <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                                    <span className="font-semibold text-cyan-400">{route.destinationStand?.name}</span>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSelectPredefinedRoute(route);
                                  }}
                                  className={`text-[10px] font-bold px-2.5 py-1 rounded-lg shrink-0 transition-all cursor-pointer ${
                                    isSelected
                                      ? "bg-emerald-500 text-slate-950 shadow-xs"
                                      : "bg-slate-800 text-slate-200 group-hover:bg-emerald-500/20 group-hover:text-emerald-400"
                                  }`}
                                >
                                  {isSelected ? "✓ Selected" : "Use Route"}
                                </button>
                              </div>

                              {route.viaRoute && (
                                <p className="text-[11px] text-slate-400 truncate">{route.viaRoute}</p>
                              )}

                              {/* Stops Sequence Preview */}
                              <div className="pt-1 border-t border-slate-850/80">
                                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                                  Approved Stops ({route.stops?.length || 0}):
                                </div>
                                <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                                  {route.stops?.map((stop, sIdx) => (
                                    <span
                                      key={sIdx}
                                      className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                        stop.isMajorStop
                                          ? "bg-amber-500/10 text-amber-300 border-amber-500/30 font-medium"
                                          : "bg-slate-900 text-slate-400 border-slate-800"
                                      }`}
                                      title={stop.isMajorStop ? "Major Stand (Served by LS / FP)" : "Local Stop"}
                                    >
                                      {stop.stopName}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Local Stops inside district */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Local Route Stops (Comma separated)
                  </label>
                  <input
                    type="text"
                    value={localStopsInput}
                    onChange={(e) => setLocalStopsInput(e.target.value)}
                    placeholder="e.g. Edakkad, Kadalayi, Muzhappilangad Beach, Dharmadam, Koduvally"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Intermediate boarding junctions inside {operatingDistrict || "the district"}.
                  </span>
                </div>

                {/* Reservation Notice Box */}
                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Notice:</strong> As per transit guidelines, seat reservation and online advance booking workflows are omitted for Intra-District services. Passengers board locally at stops.
                  </span>
                </div>
              </div>
            )}

            {/* ── Section B2: INTER-DISTRICT / INTERSTATE EXCLUSIVE FIELDS ── */}
            {serviceCategory === "inter_district" && (
              <div className="p-5 rounded-2xl bg-cyan-500/5 border border-cyan-500/25 space-y-5 animate-in fade-in duration-150">
                <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
                  <div className="flex items-center gap-2">
                    <Milestone className="w-4 h-4 text-cyan-400" />
                    <h5 className="text-sm font-bold text-white">
                      Inter-District / Interstate Long-Distance Route & Layout
                    </h5>
                  </div>
                  <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                    Cross-District / Highway
                  </span>
                </div>

                {/* Seating Type & Layout */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Seating Configuration
                    </label>
                    <select
                      value={seatingType}
                      onChange={(e) => setSeatingType(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="semi_sleeper">Semi-Sleeper (Pushback Recliner)</option>
                      <option value="seater">Seater (Standard Comfort)</option>
                      <option value="sleeper">Full Sleeper Berth</option>
                      <option value="seater_cum_sleeper">Seater + Sleeper Combined</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Seating Grid Layout
                    </label>
                    <select
                      value={seatingLayout}
                      onChange={(e) => setSeatingLayout(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                    >
                      <option value="2+2">2+2 Configuration</option>
                      <option value="2+1">2+1 Luxury Sleeper / Recliner</option>
                      <option value="1+2">1+2 Executive Single Aisle</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                      Estimated Route Duration
                    </label>
                    <input
                      type="text"
                      value={estimatedDuration}
                      onChange={(e) => setEstimatedDuration(e.target.value)}
                      placeholder="e.g. 8 hrs 30 mins"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                    />
                  </div>
                </div>

                {/* Origin vs Destination Coordinate Columns */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  {/* Origin */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      <MapPin className="w-3.5 h-3.5" />
                      Starting Location (Origin)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">State</label>
                        <input
                          type="text"
                          required
                          value={originState}
                          onChange={(e) => setOriginState(e.target.value)}
                          placeholder="Kerala"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">District</label>
                        <input
                          type="text"
                          required
                          value={originDistrict}
                          onChange={(e) => setOriginDistrict(e.target.value)}
                          placeholder="Kannur"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">City/Town *</label>
                        <input
                          type="text"
                          required
                          value={originCity}
                          onChange={(e) => setOriginCity(e.target.value)}
                          placeholder="Kannur Central"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Destination */}
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-400 uppercase tracking-wider">
                      <MapPin className="w-3.5 h-3.5" />
                      Destination Location
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">State</label>
                        <input
                          type="text"
                          required
                          value={destState}
                          onChange={(e) => setDestState(e.target.value)}
                          placeholder="Karnataka"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">District</label>
                        <input
                          type="text"
                          required
                          value={destDistrict}
                          onChange={(e) => setDestDistrict(e.target.value)}
                          placeholder="Bangalore Urban"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">City/Town *</label>
                        <input
                          type="text"
                          required
                          value={destCity}
                          onChange={(e) => setDestCity(e.target.value)}
                          placeholder="Bangalore Majestic"
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Major Stops along the way */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Major En-Route Stops (Comma separated)
                  </label>
                  <input
                    type="text"
                    value={majorStopsInput}
                    onChange={(e) => setMajorStopsInput(e.target.value)}
                    placeholder="e.g. Mattannur, Iritty, Virajpet, Hunsur, Mysore, Mandya"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                  <span className="text-[10px] text-slate-400 mt-1 block">
                    Important transit hubs where passengers can board/alight along the highway.
                  </span>
                </div>

                {/* Amenities checklist */}
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                    Onboard Amenities
                  </label>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={amenities.hasChargingPoint}
                        onChange={(e) =>
                          setAmenities({ ...amenities, hasChargingPoint: e.target.checked })
                        }
                        className="rounded border-slate-750 text-cyan-500 focus:ring-0"
                      />
                      <span>Mobile Charging Point</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={amenities.hasWifi}
                        onChange={(e) =>
                          setAmenities({ ...amenities, hasWifi: e.target.checked })
                        }
                        className="rounded border-slate-750 text-cyan-500 focus:ring-0"
                      />
                      <span>Wi-Fi</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={amenities.hasReadingLight}
                        onChange={(e) =>
                          setAmenities({ ...amenities, hasReadingLight: e.target.checked })
                        }
                        className="rounded border-slate-750 text-cyan-500 focus:ring-0"
                      />
                      <span>Reading Lamp</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={amenities.hasBlanket}
                        onChange={(e) =>
                          setAmenities({ ...amenities, hasBlanket: e.target.checked })
                        }
                        className="rounded border-slate-750 text-cyan-500 focus:ring-0"
                      />
                      <span>Blanket & Pillow</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={amenities.hasWaterBottle}
                        onChange={(e) =>
                          setAmenities({ ...amenities, hasWaterBottle: e.target.checked })
                        }
                        className="rounded border-slate-750 text-cyan-500 focus:ring-0"
                      />
                      <span>Water Bottle</span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {/* Submit & Cancel Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3 justify-end">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-750 border border-slate-700"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.99]"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    <span>Registering Vehicle...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Complete Registration (
                      {serviceCategory === "intra_district" ? "Intra-District" : "Inter-District"}
                      )
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Registered Buses Overview & Filter Tabs ───────────────────────── */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden space-y-0">
        {/* Toolbar Header */}
        <div className="p-5 border-b border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-white tracking-tight">
              Registered Fleet Inventory
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              {filteredBuses.length} vehicle{filteredBuses.length !== 1 ? "s" : ""} matching filter criteria
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Category Filter Tabs */}
            <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setActiveCategoryFilter("ALL")}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  activeCategoryFilter === "ALL"
                    ? "bg-slate-800 text-white shadow-sm"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                All Fleet ({buses.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveCategoryFilter("intra_district")}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  activeCategoryFilter === "intra_district"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                    : "text-slate-400 hover:text-emerald-400"
                }`}
              >
                <Navigation className="w-3 h-3" />
                <span>Intra-District ({intraCount})</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveCategoryFilter("inter_district")}
                className={`px-3 py-1.5 rounded-lg transition-all flex items-center gap-1.5 ${
                  activeCategoryFilter === "inter_district"
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                    : "text-slate-400 hover:text-cyan-400"
                }`}
              >
                <Milestone className="w-3 h-3" />
                <span>Inter-District ({interCount})</span>
              </button>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                placeholder="Search bus, town, district..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 uppercase font-semibold text-slate-400 tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Vehicle / Fleet Code</th>
                <th className="px-5 py-3.5">Service Category</th>
                <th className="px-5 py-3.5">Route & Operational Scope</th>
                <th className="px-5 py-3.5">Specifications</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredBuses.length > 0 ? (
                filteredBuses.map((bus) => {
                  const isIntra = bus.serviceCategory === "intra_district";
                  return (
                    <tr key={bus._id} className="hover:bg-slate-850/60 transition-colors group">
                      {/* Vehicle Number & Code */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold shrink-0 ${
                              isIntra
                                ? "bg-emerald-500/15 text-emerald-400"
                                : "bg-cyan-500/15 text-cyan-400"
                            }`}
                          >
                            <Bus className="w-4 h-4" />
                          </div>
                          <div>
                            <span className="font-bold text-white font-mono block">
                              {bus.busNumber}
                            </span>
                            <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                              <span>{bus.fleetCode || "NO CODE"}</span>
                              {bus.busName && (
                                <>
                                  <span>•</span>
                                  <span className="text-slate-300 font-medium truncate max-w-[120px]">
                                    {bus.busName}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Category Badge */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        {isIntra ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            <Navigation className="w-3 h-3" />
                            <span>Intra-District</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                            <Milestone className="w-3 h-3" />
                            <span>Inter-District</span>
                          </span>
                        )}
                      </td>

                      {/* Route & Scope */}
                      <td className="px-5 py-4">
                        {isIntra ? (
                          <div>
                            <div className="font-medium text-slate-100 flex items-center gap-1">
                              <span>{bus.intraDistrictDetails?.originTown || "Depot"}</span>
                              <ArrowRight className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span>{bus.intraDistrictDetails?.destinationTown || "Terminus"}</span>
                            </div>
                            <div className="text-[11px] text-emerald-400/90 mt-0.5 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              <span>{bus.intraDistrictDetails?.operatingDistrict} District</span>
                              {bus.intraDistrictDetails?.viaRoute && (
                                <span className="text-slate-400">
                                  ({bus.intraDistrictDetails.viaRoute})
                                </span>
                              )}
                            </div>
                            {bus.intraDistrictDetails?.localStops?.length > 0 && (
                              <div className="text-[10px] text-slate-400 mt-1 truncate max-w-xs">
                                Stops: {bus.intraDistrictDetails.localStops.join(" • ")}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <div className="font-medium text-slate-100 flex items-center gap-1">
                              <span>
                                {bus.interDistrictDetails?.origin?.city || "Origin"}
                              </span>
                              <ArrowRight className="w-3 h-3 text-cyan-400 shrink-0" />
                              <span>
                                {bus.interDistrictDetails?.destination?.city || "Destination"}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {bus.interDistrictDetails?.origin?.state} ➔{" "}
                              {bus.interDistrictDetails?.destination?.state}
                              {bus.interDistrictDetails?.estimatedDuration && (
                                <span className="text-cyan-400 ml-1.5 font-mono">
                                  ({bus.interDistrictDetails.estimatedDuration})
                                </span>
                              )}
                            </div>
                            {bus.interDistrictDetails?.majorStops?.length > 0 && (
                              <div className="text-[10px] text-slate-400 mt-1 truncate max-w-xs">
                                Via: {bus.interDistrictDetails.majorStops.join(" ➔ ")}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Technical Specs */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="text-slate-200 font-medium">
                          {bus.busMake} {bus.busModel && <span className="text-slate-400">{bus.busModel}</span>}
                        </div>
                        <div className="text-[11px] text-slate-400 flex items-center gap-2 mt-0.5">
                          <span
                            className={`px-1.5 py-0.2 rounded text-[10px] font-bold ${
                              bus.airConditioning === "AC"
                                ? "bg-cyan-500/20 text-cyan-300"
                                : "bg-slate-800 text-slate-400"
                            }`}
                          >
                            {bus.airConditioning}
                          </span>
                          <span>{bus.totalCapacity} Seats</span>
                          {!isIntra && bus.interDistrictDetails?.seatingType && (
                            <span className="capitalize text-slate-300">
                              • {bus.interDistrictDetails.seatingType.replace("_", " ")}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(bus)}
                          title="Click to toggle Active / Maintenance"
                          className="cursor-pointer"
                        >
                          {bus.status === "active" ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                              Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25 transition-colors">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                              Maintenance
                            </span>
                          )}
                        </button>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(bus)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-rose-400 hover:text-white bg-rose-500/0 hover:bg-rose-500/15 border border-transparent hover:border-rose-500/30 transition-all group-hover:opacity-100 opacity-60"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="6" className="text-center py-12 text-slate-500">
                    No buses registered under &quot;{activeCategoryFilter}&quot; filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── Confirmation Delete Modal ─────────────────────────────────────── */}
      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
        title="Delete Registered Bus"
        itemName={deleteTarget?.busNumber || ""}
        itemRole={
          deleteTarget?.serviceCategory === "intra_district"
            ? "Intra-District Bus"
            : "Inter-District / Interstate Bus"
        }
      />
    </div>
  );
}

