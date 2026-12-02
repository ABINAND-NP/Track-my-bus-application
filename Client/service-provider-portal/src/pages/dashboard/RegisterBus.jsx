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
  Clock,
  ArrowRight,
  AlertCircle,
  AlertTriangle,
  Check,
  Milestone,
  Building2,
  Lock,
  FileText,
  UploadCloud,
  Calendar,
  Eye,
  ExternalLink,
  X,
  XCircle,
  ShieldCheck,
} from "lucide-react";
import {
  registerBusApi,
  getBusesApi,
  deleteBusApi,
  updateBusStatusApi,
  getApprovedRoutesApi,
  getMyCompanyApi,
  getBusExpiryAlertsApi,
  getUploadedFileUrl,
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

const BUS_DOCUMENT_FIELDS = [
  {
    key: "rc_certificate",
    label: "RC Certificate",
    description: "Registration Certificate issued by RTO",
    required: true,
  },
  {
    key: "insurance_certificate",
    label: "Insurance Certificate",
    description: "Valid commercial passenger vehicle insurance policy",
    required: true,
  },
  {
    key: "fitness_certificate",
    label: "Fitness Certificate",
    description: "RTO Vehicle Fitness Certificate (Form 38)",
    required: true,
  },
  {
    key: "puc_certificate",
    label: "Pollution Under Control (PUC) Certificate",
    description: "Authorized emission & pollution clearance certificate",
    required: true,
  },
  {
    key: "bus_permit",
    label: "Bus Permit",
    description: "Stage carriage / contract carriage route permit",
    required: true,
  },
  {
    key: "road_tax_receipt",
    label: "Road Tax Receipt",
    description: "Quarterly / annual state motor vehicle tax receipt",
    required: false,
  },
];

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "application/pdf"];
const ALLOWED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".pdf"];
const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;

const createInitialDocUploads = () =>
  BUS_DOCUMENT_FIELDS.reduce((acc, field) => {
    acc[field.key] = { file: null, expiryDate: "" };
    return acc;
  }, {});

const getDaysUntilExpiry = (expiryDate) => {
  if (!expiryDate) return null;
  const now = new Date();
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const exp = new Date(expiryDate);
  const expStart = Date.UTC(exp.getUTCFullYear(), exp.getUTCMonth(), exp.getUTCDate());
  return Math.round((expStart - todayStart) / (24 * 60 * 60 * 1000));
};

export default function RegisterBus() {
  const { user } = useAuth();
  const [buses, setBuses] = useState([]);
  const [busStats, setBusStats] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [expiryAlerts, setExpiryAlerts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeCategoryFilter, setActiveCategoryFilter] = useState("ALL");
  const [activeApprovalFilter, setActiveApprovalFilter] = useState("ALL");
  const [searchTerm, setSearchTerm] = useState("");
  const [isFormOpen, setIsFormOpen] = useState(false);

  // Document viewer modal state
  const [viewingBusDocs, setViewingBusDocs] = useState(null);

  // Delete State
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Form State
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

  // Vehicle Compliance Documents State (6 separate slots)
  const [docUploads, setDocUploads] = useState(createInitialDocUploads);

  const isOperator = user?.role === "operator";

  // Approved Predefined Routes State
  const [approvedRoutes, setApprovedRoutes] = useState(FALLBACK_APPROVED_ROUTES);
  const [selectedRouteId, setSelectedRouteId] = useState(null);

  const fetchApprovedRoutes = async () => {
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
    } catch {
      const filtered = FALLBACK_APPROVED_ROUTES.filter(
        (r) =>
          r.serviceCategory === serviceCategory &&
          (!intraServiceType || r.serviceType === intraServiceType)
      );
      setApprovedRoutes(filtered.length > 0 ? filtered : FALLBACK_APPROVED_ROUTES);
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

  // Company Approval Gate State
  const [companyData, setCompanyData] = useState(null);

  const fetchCompanyStatus = async () => {
    try {
      const res = await getMyCompanyApi();
      if (res.data?.success && res.data.company) {
        setCompanyData(res.data.company);
      } else {
        setCompanyData(null);
      }
    } catch (err) {
      console.warn("Could not check company approval status:", err);
      setCompanyData(null);
    }
  };

  const fetchBusesAndAlerts = async () => {
    setIsLoading(true);
    try {
      const [busesRes, alertsRes] = await Promise.allSettled([
        getBusesApi(),
        getBusExpiryAlertsApi(),
      ]);

      if (busesRes.status === "fulfilled" && busesRes.value.data?.success) {
        setBuses(busesRes.value.data.buses || []);
        if (busesRes.value.data.stats) {
          setBusStats(busesRes.value.data.stats);
        }
      }

      if (alertsRes.status === "fulfilled" && alertsRes.value.data?.success) {
        setExpiryAlerts(alertsRes.value.data.alerts || []);
      }
    } catch (err) {
      console.warn("Failed to load buses/alerts:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanyStatus();
    fetchBusesAndAlerts();
  }, []);

  const isCompanyApproved =
    user?.role === "admin" || companyData?.registrationStatus === "approved";

  // Handle Document File Input Change
  const handleDocFileChange = (docKey, file, label) => {
    if (!file) {
      setDocUploads((prev) => ({
        ...prev,
        [docKey]: { ...prev[docKey], file: null },
      }));
      return;
    }

    const ext = file.name.slice(file.name.lastIndexOf(".")).toLowerCase();
    if (!ALLOWED_MIME_TYPES.includes(file.type) || !ALLOWED_EXTENSIONS.includes(ext)) {
      toast.error(
        `Invalid file format for ${label}. Only JPG, JPEG, PNG, and PDF files are allowed.`
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      toast.error(`${label} exceeds the 10 MB maximum file size.`);
      return;
    }

    setDocUploads((prev) => ({
      ...prev,
      [docKey]: { ...prev[docKey], file },
    }));
  };

  const handleDocExpiryChange = (docKey, expiryDate) => {
    setDocUploads((prev) => ({
      ...prev,
      [docKey]: { ...prev[docKey], expiryDate },
    }));
  };

  // Submit Bus Registration Request Handler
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

    // Validate category-specific fields
    let intraDetailsPayload = null;
    let interDetailsPayload = null;

    if (serviceCategory === "intra_district") {
      if (!operatingDistrict.trim()) {
        toast.error("Operating district is required (e.g. Kannur).");
        return;
      }
      if (!originTown.trim() || !destinationTown.trim()) {
        toast.error("Both starting town and destination town within the district are required.");
        return;
      }

      intraDetailsPayload = {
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
      if (!originCity.trim() || !destCity.trim()) {
        toast.error("Both origin city and destination city are required.");
        return;
      }

      interDetailsPayload = {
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

    // Validate Required Vehicle Documents + Expiry Dates
    const expiryDatesPayload = {};
    for (const field of BUS_DOCUMENT_FIELDS) {
      const entry = docUploads[field.key];
      if (field.required) {
        if (!entry?.file) {
          toast.error(`${field.label} file (JPG, JPEG, PNG, or PDF) is required.`);
          return;
        }
        if (!entry?.expiryDate) {
          toast.error(`Please select an expiry date for ${field.label}.`);
          return;
        }
      } else {
        // Optional Road Tax Receipt: if either file or date is provided, both must be provided
        if (entry?.file && !entry?.expiryDate) {
          toast.error(`Please provide the expiry date for ${field.label}.`);
          return;
        }
        if (!entry?.file && entry?.expiryDate) {
          toast.error(`Please upload the ${field.label} file along with its expiry date.`);
          return;
        }
      }

      if (entry?.expiryDate) {
        expiryDatesPayload[field.key] = entry.expiryDate;
      }
    }

    const formData = new FormData();
    formData.append("serviceCategory", serviceCategory);
    formData.append("busNumber", busNumber.trim());
    if (fleetCode.trim()) formData.append("fleetCode", fleetCode.trim());
    if (busName.trim()) formData.append("busName", busName.trim());
    formData.append("busMake", busMake.trim());
    formData.append("busModel", busModel.trim() || "");
    formData.append("airConditioning", airConditioning);
    formData.append("totalCapacity", String(Number(totalCapacity)));
    formData.append("status", "active");

    if (intraDetailsPayload) {
      formData.append("intraDistrictDetails", JSON.stringify(intraDetailsPayload));
    }
    if (interDetailsPayload) {
      formData.append("interDistrictDetails", JSON.stringify(interDetailsPayload));
    }
    formData.append("expiryDates", JSON.stringify(expiryDatesPayload));

    for (const field of BUS_DOCUMENT_FIELDS) {
      const file = docUploads[field.key]?.file;
      if (file) {
        formData.append(field.key, file);
      }
    }

    setIsSubmitting(true);
    try {
      const res = await registerBusApi(formData);
      if (res.data?.success) {
        toast.success(
          `Bus registration request for ${busNumber.trim().toUpperCase()} submitted! Awaiting Admin or Platform Employee verification.`,
          { duration: 5000 }
        );
        if (res.data.bus) {
          setBuses((prev) => [res.data.bus, ...prev]);
          setBusStats((prev) => ({
            ...prev,
            pending: (prev.pending || 0) + 1,
          }));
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
        setDocUploads(createInitialDocUploads());
        setIsFormOpen(false);
        fetchBusesAndAlerts();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to submit bus registration request.");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete Handlers
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteBusApi(deleteTarget._id);
      setBuses((prev) => prev.filter((b) => b._id !== deleteTarget._id));
      toast.success(`Bus ${deleteTarget.busNumber} removed.`);
      setDeleteTarget(null);
      fetchBusesAndAlerts();
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete bus.");
    } finally {
      setIsDeleting(false);
    }
  };

  // Status toggle (only for approved buses)
  const handleToggleStatus = async (bus) => {
    if (bus.approvalStatus !== "approved") {
      toast.error("Only approved buses can toggle Active / Maintenance status.");
      return;
    }
    const nextStatus = bus.status === "active" ? "maintenance" : "active";
    try {
      await updateBusStatusApi(bus._id, nextStatus);
      setBuses((prev) =>
        prev.map((b) => (b._id === bus._id ? { ...b, status: nextStatus } : b))
      );
      toast.success(`Bus ${bus.busNumber} marked as ${nextStatus}.`);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update bus status.");
    }
  };

  // Filtered List
  const filteredBuses = buses.filter((bus) => {
    const matchesCategory =
      activeCategoryFilter === "ALL" || bus.serviceCategory === activeCategoryFilter;

    const approval = bus.approvalStatus || "approved";
    const matchesApproval =
      activeApprovalFilter === "ALL" || approval === activeApprovalFilter;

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

    return matchesCategory && matchesApproval && matchesSearch;
  });

  const intraCount = buses.filter((b) => b.serviceCategory === "intra_district").length;
  const interCount = buses.filter((b) => b.serviceCategory === "inter_district").length;
  const pendingCount = buses.filter((b) => (b.approvalStatus || "approved") === "pending").length;
  const approvedCount = buses.filter((b) => (b.approvalStatus || "approved") === "approved").length;
  const rejectedCount = buses.filter((b) => b.approvalStatus === "rejected").length;

  const getApprovalBadge = (bus) => {
    const status = bus.approvalStatus || "approved";
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
          <ShieldCheck className="w-3 h-3 text-emerald-400" />
          Approved & Registered
        </span>
      );
    }
    if (status === "rejected") {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">
          <XCircle className="w-3 h-3 text-rose-400" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
        <Clock className="w-3 h-3 text-amber-400 animate-pulse" />
        Pending Verification
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* ── Top Header Banner ────────────────────────────────────────────── */}
      <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-semibold text-emerald-400 mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              Fleet Compliance & Verification Workflow
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              Bus Registration Requests
            </h2>
            <p className="text-sm text-slate-300 mt-1 max-w-2xl leading-relaxed">
              Submit a bus registration request with required compliance documents for{" "}
              <strong className="text-emerald-400 font-semibold">Intra-District</strong> (local single-district service, walk-in boarding) or{" "}
              <strong className="text-cyan-400 font-semibold">Inter-District / Interstate</strong> routes. Requests activate once verified by Admin or Platform Employee.
            </p>
          </div>

          {!isOperator && (
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!isCompanyApproved) {
                    toast.error(
                      "Please register your company first and await approval by Admin/Platform Employee."
                    );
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
                    <span>
                      {isFormOpen ? "Close Request Form" : "New Bus Registration Request"}
                    </span>
                  </>
                )}
              </button>

              <button
                onClick={fetchBusesAndAlerts}
                className="p-2.5 rounded-xl text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-750 border border-slate-700 transition-colors cursor-pointer"
                title="Refresh Fleet & Alerts"
              >
                <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── 1-MONTH DOCUMENT EXPIRY ALERTS PANEL ─────────────────────────── */}
      {expiryAlerts.length > 0 && (
        <div className="p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-rose-500/10 via-amber-500/10 to-slate-900 border border-amber-500/40 shadow-xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-bold text-white">
                    Document Expiry Alerts (Within 30 Days / Expired)
                  </h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/20 text-rose-300 border border-rose-500/30">
                    {expiryAlerts.length} Alert{expiryAlerts.length !== 1 ? "s" : ""}
                  </span>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  These tracked documents on your approved buses are expired or expiring within 1 month. Please renew them promptly.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {expiryAlerts.map((alert) => {
              const isExpired = alert.severity === "expired";
              return (
                <div
                  key={alert._id}
                  className={`p-4 rounded-xl border space-y-2 ${
                    isExpired
                      ? "bg-rose-950/30 border-rose-500/40"
                      : "bg-amber-950/20 border-amber-500/30"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-bold text-xs text-white">
                      {alert.busNumber}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                        isExpired
                          ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          : "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                      }`}
                    >
                      {isExpired
                        ? `Expired ${Math.abs(alert.daysRemaining)}d ago`
                        : alert.daysRemaining === 0
                        ? "Expires Today"
                        : `Expires in ${alert.daysRemaining}d`}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-slate-200">
                    {alert.documentLabel}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1 border-t border-slate-800/80">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {new Date(alert.expiryDate).toLocaleDateString()}
                    </span>
                    <a
                      href={getUploadedFileUrl(alert.fileUrl)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-semibold"
                    >
                      <span>View File</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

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
                  <h3 className="text-base font-bold text-white">Bus Registration is Locked</h3>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 uppercase">
                    Company Approval Required
                  </span>
                </div>
                <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
                  {!companyData || companyData.registrationStatus === "not_submitted"
                    ? "You must first register your company and have it approved by Platform Admin or Platform Employee before you can submit bus registration requests."
                    : companyData.registrationStatus === "pending"
                    ? `Your company registration for '${companyData.companyName}' is awaiting verification by Platform Admin or Platform Employee.`
                    : companyData.registrationStatus === "under_review"
                    ? `Your company registration for '${companyData.companyName}' is currently under review.`
                    : companyData.registrationStatus === "rejected"
                    ? `Your company registration was rejected. Reason: "${companyData.rejectionReason}". Please update and resubmit.`
                    : companyData.registrationStatus === "resubmission_required"
                    ? `Reviewers requested corrections: "${companyData.correctionRemarks}". Please update and resubmit.`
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
                  : companyData.registrationStatus === "rejected" ||
                    companyData.registrationStatus === "resubmission_required"
                  ? "Update & Resubmit Company"
                  : "View Company Status"}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* ── Bus Registration Request Form ───────────────────────────────── */}
      {isFormOpen && !isOperator && isCompanyApproved && (
        <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl space-y-8 animate-in fade-in duration-200">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
              Step 1 of 3
            </span>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Select Bus Service Category
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Choose the operational scope. The form adapts dynamically for Intra-District vs. Inter-District buses.
            </p>
          </div>

          {/* Category Choice Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <button
              type="button"
              onClick={() => setServiceCategory("intra_district")}
              className={`p-5 rounded-2xl text-left border transition-all relative overflow-hidden group cursor-pointer ${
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
                For buses operating locally inside <strong>one specific district</strong> (e.g.{" "}
                <em>Kannur District, Kerala</em>).
              </p>
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                <span className="text-emerald-400 font-medium">Walk-In Local Boarding</span>
                <span className="text-slate-400">No Seat Reservation Flow</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setServiceCategory("inter_district")}
              className={`p-5 rounded-2xl text-left border transition-all relative overflow-hidden group cursor-pointer ${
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
              <h4 className="text-base font-bold text-white mb-1">
                Inter-District / Interstate Bus
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                For long-distance transit traveling <strong>across districts or interstate</strong> (e.g.{" "}
                <em>Kannur to Bangalore</em>).
              </p>
              <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                <span className="text-cyan-400 font-medium">Long Distance Hubs</span>
                <span className="text-slate-400">Multi-Stop Highway Transit</span>
              </div>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-8 pt-4 border-t border-slate-800">
            {/* ── Section A: Basic Vehicle Info (Shared) ─────────────────── */}
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                Step 2 of 3
              </span>
              <h4 className="text-base font-bold text-white tracking-tight mb-4">
                Basic Vehicle & Route Details
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Model Specification
                  </label>
                  <input
                    type="text"
                    value={busModel}
                    onChange={(e) => setBusModel(e.target.value)}
                    placeholder="e.g. Viking 160 HP"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Air Conditioning <span className="text-emerald-400">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAirConditioning("NON_AC")}
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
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
                      className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        airConditioning === "AC"
                          ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-300 shadow-sm"
                          : "bg-slate-950 border-slate-800 text-slate-400 hover:text-white"
                      }`}
                    >
                      AC
                    </button>
                  </div>
                </div>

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
              <div className="p-5 rounded-2xl bg-emerald-500/5 border border-emerald-500/25 space-y-5">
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
                  </div>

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

                {/* Predefined Approved Routes Catalog Picker */}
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
                          Click any route below to auto-fill certified stands & stops.
                        </p>
                      </div>
                    </div>

                    {selectedRouteId && (
                      <button
                        type="button"
                        onClick={handleClearPredefinedRoute}
                        className="text-xs font-semibold text-rose-400 hover:text-rose-300 transition-colors cursor-pointer"
                      >
                        ✕ Clear & Use Custom Stands
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                    {approvedRoutes
                      .filter((r) => r.serviceCategory === "intra_district")
                      .map((route) => {
                        const isSelected = selectedRouteId === (route._id || route.routeCode);
                        return (
                          <div
                            key={route._id || route.routeCode}
                            onClick={() => handleSelectPredefinedRoute(route)}
                            className={`p-3.5 rounded-xl border transition-all cursor-pointer text-left space-y-2 ${
                              isSelected
                                ? "bg-emerald-500/15 border-emerald-500 ring-1 ring-emerald-500/50"
                                : "bg-slate-900/80 border-slate-800 hover:border-emerald-500/50"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-xs font-bold text-white block">
                                  {route.routeName}
                                </span>
                                <div className="flex items-center gap-1.5 text-xs text-slate-300 mt-1">
                                  <span className="font-semibold text-emerald-400">
                                    {route.originStand?.name}
                                  </span>
                                  <ArrowRight className="w-3 h-3 text-slate-500 shrink-0" />
                                  <span className="font-semibold text-cyan-400">
                                    {route.destinationStand?.name}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg shrink-0 ${
                                  isSelected
                                    ? "bg-emerald-500 text-slate-950"
                                    : "bg-slate-800 text-slate-200"
                                }`}
                              >
                                {isSelected ? "✓ Selected" : "Use Route"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
                    Local Route Stops (Comma separated)
                  </label>
                  <input
                    type="text"
                    value={localStopsInput}
                    onChange={(e) => setLocalStopsInput(e.target.value)}
                    placeholder="e.g. Edakkad, Kadalayi, Muzhappilangad Beach, Dharmadam"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 text-xs text-slate-400 flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Notice:</strong> As per transit guidelines, seat reservation and online advance booking workflows are omitted for Intra-District services. Passengers board directly at local stops.
                  </span>
                </div>
              </div>
            )}

            {/* ── Section B2: INTER-DISTRICT / INTERSTATE EXCLUSIVE FIELDS ── */}
            {serviceCategory === "inter_district" && (
              <div className="p-5 rounded-2xl bg-cyan-500/5 border border-cyan-500/25 space-y-5">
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2">
                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      <MapPin className="w-3.5 h-3.5" />
                      Starting Location (Origin)
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">
                          State
                        </label>
                        <input
                          type="text"
                          required
                          value={originState}
                          onChange={(e) => setOriginState(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">
                          District
                        </label>
                        <input
                          type="text"
                          required
                          value={originDistrict}
                          onChange={(e) => setOriginDistrict(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">
                          City/Town *
                        </label>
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

                  <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-3">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-400 uppercase tracking-wider">
                      <MapPin className="w-3.5 h-3.5" />
                      Destination Location
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">
                          State
                        </label>
                        <input
                          type="text"
                          required
                          value={destState}
                          onChange={(e) => setDestState(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">
                          District
                        </label>
                        <input
                          type="text"
                          required
                          value={destDistrict}
                          onChange={(e) => setDestDistrict(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-cyan-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-slate-400 uppercase mb-1">
                          City/Town *
                        </label>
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
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2">
                    Onboard Amenities
                  </label>
                  <div className="flex flex-wrap gap-4 text-xs text-slate-300">
                    {[
                      { key: "hasChargingPoint", label: "Mobile Charging Point" },
                      { key: "hasWifi", label: "Wi-Fi" },
                      { key: "hasReadingLight", label: "Reading Lamp" },
                      { key: "hasBlanket", label: "Blanket & Pillow" },
                      { key: "hasWaterBottle", label: "Water Bottle" },
                    ].map((item) => (
                      <label key={item.key} className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={amenities[item.key]}
                          onChange={(e) =>
                            setAmenities({ ...amenities, [item.key]: e.target.checked })
                          }
                          className="rounded border-slate-750 text-cyan-500 focus:ring-0"
                        />
                        <span>{item.label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* ── Step 3 of 3: REQUIRED VEHICLE COMPLIANCE DOCUMENTS ───────── */}
            <div className="pt-4 border-t border-slate-800 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Step 3 of 3
                  </span>
                  <h4 className="text-base font-bold text-white tracking-tight flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-400" />
                    <span>Vehicle Compliance Documents & Expiry Dates</span>
                  </h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Upload clear JPG, JPEG, PNG, or PDF files (max 10 MB each) and enter the exact expiry date for 1-month renewal tracking.
                  </p>
                </div>
                <span className="text-[11px] font-semibold px-3 py-1 rounded-full bg-slate-800 text-slate-300 border border-slate-700 self-start">
                  Allowed: JPG, JPEG, PNG, PDF
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {BUS_DOCUMENT_FIELDS.map((field) => {
                  const current = docUploads[field.key];
                  const hasFile = !!current?.file;
                  return (
                    <div
                      key={field.key}
                      className={`p-4 rounded-xl border transition-all space-y-3 ${
                        hasFile && current.expiryDate
                          ? "bg-emerald-500/5 border-emerald-500/40"
                          : "bg-slate-950/70 border-slate-800"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <h5 className="text-xs font-bold text-white">{field.label}</h5>
                            {field.required ? (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                                Required
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-800 text-slate-400">
                                Optional
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">{field.description}</p>
                        </div>
                        {hasFile && current.expiryDate && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* File upload */}
                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                            Document File {field.required && <span className="text-emerald-400">*</span>}
                          </label>
                          <label className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 hover:border-emerald-500/60 cursor-pointer text-xs text-slate-300 transition-colors overflow-hidden">
                            <UploadCloud className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span className="truncate">
                              {current?.file ? current.file.name : "Choose JPG / PNG / PDF"}
                            </span>
                            <input
                              type="file"
                              accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                              onChange={(e) =>
                                handleDocFileChange(field.key, e.target.files?.[0] || null, field.label)
                              }
                              className="hidden"
                            />
                          </label>
                        </div>

                        {/* Expiry date */}
                        <div>
                          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                            Expiry Date {field.required && <span className="text-emerald-400">*</span>}
                          </label>
                          <input
                            type="date"
                            required={field.required}
                            value={current?.expiryDate || ""}
                            onChange={(e) => handleDocExpiryChange(field.key, e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-500"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Submit & Cancel Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center gap-3 justify-end">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-750 border border-slate-700 cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2 disabled:opacity-60 active:scale-[0.99] cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                    <span>Uploading & Submitting Request...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      Submit Bus Registration Request (
                      {serviceCategory === "intra_district" ? "Intra-District" : "Inter-District"})
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── Bus Requests & Approved Fleet Table ──────────────────────────── */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 shadow-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex flex-col gap-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white tracking-tight">
                Bus Registration Requests & Approved Fleet
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {filteredBuses.length} vehicle{filteredBuses.length !== 1 ? "s" : ""} shown •{" "}
                <span className="text-amber-400">{pendingCount} pending</span> •{" "}
                <span className="text-emerald-400">{approvedCount} approved</span> •{" "}
                <span className="text-rose-400">{rejectedCount} rejected</span>
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* Approval Status Filter */}
              <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold">
                {[
                  { key: "ALL", label: `All (${buses.length})` },
                  { key: "pending", label: `Pending (${pendingCount})` },
                  { key: "approved", label: `Approved (${approvedCount})` },
                  { key: "rejected", label: `Rejected (${rejectedCount})` },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveApprovalFilter(tab.key)}
                    className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                      activeApprovalFilter === tab.key
                        ? "bg-slate-800 text-white shadow-sm"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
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

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-2 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveCategoryFilter("ALL")}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                activeCategoryFilter === "ALL"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All Categories ({buses.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveCategoryFilter("intra_district")}
              className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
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
              className={`px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                activeCategoryFilter === "inter_district"
                  ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                  : "text-slate-400 hover:text-cyan-400"
              }`}
            >
              <Milestone className="w-3 h-3" />
              <span>Inter-District ({interCount})</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 uppercase font-semibold text-slate-400 tracking-wider border-b border-slate-800">
              <tr>
                <th className="px-5 py-3.5">Vehicle / Fleet Code</th>
                <th className="px-5 py-3.5">Category & Specs</th>
                <th className="px-5 py-3.5">Route & Operational Scope</th>
                <th className="px-5 py-3.5">Verification & Docs</th>
                <th className="px-5 py-3.5">Operational Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredBuses.length > 0 ? (
                filteredBuses.map((bus) => {
                  const isIntra = bus.serviceCategory === "intra_district";
                  const approval = bus.approvalStatus || "approved";
                  const docs = bus.documents || [];
                  const expiringDocsCount = docs.filter((d) => {
                    const days = getDaysUntilExpiry(d.expiryDate);
                    return days !== null && days <= 30;
                  }).length;

                  return (
                    <tr key={bus._id} className="hover:bg-slate-850/60 transition-colors group">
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

                      <td className="px-5 py-4 whitespace-nowrap space-y-1">
                        <div>
                          {isIntra ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              <Navigation className="w-3 h-3" />
                              <span>Intra-District</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                              <Milestone className="w-3 h-3" />
                              <span>Inter-District</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {bus.busMake} • {bus.airConditioning} • {bus.totalCapacity} Seats
                        </div>
                      </td>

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
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-medium text-slate-100 flex items-center gap-1">
                              <span>{bus.interDistrictDetails?.origin?.city || "Origin"}</span>
                              <ArrowRight className="w-3 h-3 text-cyan-400 shrink-0" />
                              <span>
                                {bus.interDistrictDetails?.destination?.city || "Destination"}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {bus.interDistrictDetails?.origin?.state} ➔{" "}
                              {bus.interDistrictDetails?.destination?.state}
                            </div>
                          </div>
                        )}
                      </td>

                      <td className="px-5 py-4 space-y-1.5">
                        <div>{getApprovalBadge(bus)}</div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[11px] text-slate-400">
                            {docs.length} Document{docs.length !== 1 ? "s" : ""}
                          </span>
                          {approval === "approved" && expiringDocsCount > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                              <AlertTriangle className="w-3 h-3" />
                              {expiringDocsCount} Expiring/Expired
                            </span>
                          )}
                        </div>
                        {approval === "rejected" && bus.rejectionReason && (
                          <p className="text-[11px] text-rose-300 max-w-xs">
                            Reason: {bus.rejectionReason}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap">
                        {approval === "approved" ? (
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(bus)}
                            title="Click to toggle Active / Maintenance"
                            className="cursor-pointer"
                          >
                            {bus.status === "active" ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                                Active
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-rose-500/15 text-rose-400 border border-rose-500/30 hover:bg-rose-500/25">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-400" />
                                Maintenance
                              </span>
                            )}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500 italic">
                            Locked until approved
                          </span>
                        )}
                      </td>

                      <td className="px-5 py-4 whitespace-nowrap text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => setViewingBusDocs(bus)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-emerald-400 hover:text-white bg-emerald-500/10 hover:bg-emerald-500/25 border border-emerald-500/30 transition-all cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Docs ({docs.length})
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(bus)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold text-rose-400 hover:text-white bg-rose-500/0 hover:bg-rose-500/15 border border-transparent hover:border-rose-500/30 transition-all cursor-pointer"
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
                    {isLoading
                      ? "Loading bus registration requests..."
                      : "No bus registration requests found. Click 'New Bus Registration Request' to submit your first bus."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ── BUS DOCUMENTS VIEWER MODAL ────────────────────────────────────── */}
      {viewingBusDocs && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto"
          onClick={() => setViewingBusDocs(null)}
        >
          <div
            className="relative w-full max-w-3xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 space-y-5 my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-lg font-bold text-white font-mono">
                    {viewingBusDocs.busNumber}
                  </h3>
                  {getApprovalBadge(viewingBusDocs)}
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Submitted Vehicle Documents & Tracked Expiry Dates ({viewingBusDocs.documents?.length || 0} files)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingBusDocs(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {(!viewingBusDocs.documents || viewingBusDocs.documents.length === 0) ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                No compliance documents attached to this bus record.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[60vh] overflow-y-auto pr-1">
                {viewingBusDocs.documents.map((doc, idx) => {
                  const days = getDaysUntilExpiry(doc.expiryDate);
                  const isExpired = days !== null && days < 0;
                  const isExpiringSoon = days !== null && days >= 0 && days <= 30;

                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl border space-y-2.5 ${
                        isExpired
                          ? "bg-rose-950/25 border-rose-500/40"
                          : isExpiringSoon
                          ? "bg-amber-950/20 border-amber-500/40"
                          : "bg-slate-950/70 border-slate-800"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="text-xs font-bold text-white">{doc.documentLabel}</h4>
                          <p className="text-[11px] text-slate-400 truncate max-w-[210px]">
                            {doc.fileName} • {doc.fileSize}
                          </p>
                        </div>
                        {isExpired ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30">
                            Expired
                          </span>
                        ) : isExpiringSoon ? (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            {days}d left
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Valid
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-[11px]">
                        <span className="text-slate-300 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          Expires:{" "}
                          <strong>{new Date(doc.expiryDate).toLocaleDateString()}</strong>
                        </span>
                        <a
                          href={getUploadedFileUrl(doc.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-bold"
                        >
                          <span>Preview</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Confirmation Delete Modal ─────────────────────────────────────── */}
      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
        title="Delete Bus Record"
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
