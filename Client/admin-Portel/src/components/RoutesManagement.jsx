import { useState, useEffect } from "react";
import {
  Route as RouteIcon,
  Plus,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  ArrowRight,
  ShieldCheck,
  AlertCircle,
  Filter,
  Trash2,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Layers,
  Milestone,
  Check,
  X,
  Bus,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  getRoutesApi,
  createRouteApi,
  updateRouteApprovalApi,
  deleteRouteApi,
} from "../services/api";

const PRESET_CORRIDORS = [
  {
    label: "Kannur ➔ Thalassery (Coastal NH 66)",
    routeName: "Kannur - Thalassery Coastal Highway",
    origin: "Kannur Old Bus Stand",
    destination: "Thalassery New Bus Stand",
    via: "Via Thana, Thottada, Edakkad, Dharmadom",
    distance: 22,
    duration: "45 mins",
    district: "Kannur",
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
    label: "Kannur ➔ Payyanur (North Corridor)",
    routeName: "Kannur - Payyanur North Trunk Line",
    origin: "Kannur New Bus Stand",
    destination: "Payyanur New Bus Stand",
    via: "Via Valapattanam, Pappinisseri, Pazhayangadi, Pilathara",
    distance: 44,
    duration: "1 hr 15 mins",
    district: "Kannur",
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

export default function RoutesManagement({ isAdmin, isHR, user }) {
  const [routes, setRoutes] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("all"); // 'all' | 'pending_approval' | 'approved' | 'rejected'
  const [serviceTypeFilter, setServiceTypeFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedRouteId, setExpandedRouteId] = useState(null);

  // Create Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [rejectModalData, setRejectModalData] = useState(null); // route to reject
  const [rejectionFeedback, setRejectionFeedback] = useState("");

  // Route Form State
  const [form, setForm] = useState({
    routeName: "",
    routeCode: "",
    serviceCategory: "intra_district",
    serviceType: "ordinary",
    operatingState: "Kerala",
    operatingDistrict: "Kannur",
    originStandName: "",
    destinationStandName: "",
    viaRoute: "",
    totalDistanceKm: "",
    estimatedDuration: "",
    stops: [
      { stopOrder: 1, stopName: "", isMajorStop: true, district: "Kannur" },
      { stopOrder: 2, stopName: "", isMajorStop: true, district: "Kannur" },
    ],
  });

  // New Stop Input state inside modal
  const [newStopInput, setNewStopInput] = useState("");
  const [newStopIsMajor, setNewStopIsMajor] = useState(false);

  const fetchRoutes = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true);
      const params = {};
      if (activeTab !== "all") params.approvalStatus = activeTab;
      if (serviceTypeFilter !== "all") params.serviceType = serviceTypeFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const data = await getRoutesApi(params);
      if (data?.success) {
        setRoutes(data.routes || []);
        if (data.stats) setStats(data.stats);
        if (showToast) toast.success("Routes list updated!");
      }
    } catch (err) {
      console.error("Failed to load routes:", err);
      // Fallback demo mock if server offline
      setRoutes([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRoutes();
  }, [activeTab, serviceTypeFilter, searchQuery]);

  const handleApplyPreset = (preset) => {
    setForm({
      ...form,
      routeName: preset.routeName,
      routeCode: `RTE-${preset.origin.slice(0, 3).toUpperCase()}-${preset.destination.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`,
      originStandName: preset.origin,
      destinationStandName: preset.destination,
      viaRoute: preset.via,
      totalDistanceKm: preset.distance,
      estimatedDuration: preset.duration,
      operatingDistrict: preset.district,
      stops: preset.stops.map((s, idx) => ({
        stopOrder: idx + 1,
        stopName: s.stopName,
        isMajorStop: s.isMajorStop,
        district: preset.district,
        fareStage: idx + 1,
      })),
    });
    toast.success(`Loaded preset: ${preset.label}`);
  };

  const handleAddStop = () => {
    if (!newStopInput.trim()) {
      toast.error("Please enter a bus stop name.");
      return;
    }
    const newStop = {
      stopOrder: form.stops.length + 1,
      stopName: newStopInput.trim(),
      isMajorStop: newStopIsMajor,
      district: form.operatingDistrict,
      fareStage: form.stops.length + 1,
    };
    setForm({ ...form, stops: [...form.stops, newStop] });
    setNewStopInput("");
    setNewStopIsMajor(false);
  };

  const handleRemoveStop = (indexToRemove) => {
    if (form.stops.length <= 2) {
      toast.error("A route must have at least origin and destination stops.");
      return;
    }
    const updated = form.stops
      .filter((_, idx) => idx !== indexToRemove)
      .map((s, idx) => ({ ...s, stopOrder: idx + 1 }));
    setForm({ ...form, stops: updated });
  };

  const handleMoveStop = (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= form.stops.length) return;
    const reordered = [...form.stops];
    const temp = reordered[index];
    reordered[index] = reordered[targetIndex];
    reordered[targetIndex] = temp;
    const reindexed = reordered.map((s, idx) => ({ ...s, stopOrder: idx + 1 }));
    setForm({ ...form, stops: reindexed });
  };

  const handleCreateRouteSubmit = async (e) => {
    e.preventDefault();
    if (!form.routeName.trim()) {
      toast.error("Please provide a route name.");
      return;
    }
    if (!form.originStandName.trim() || !form.destinationStandName.trim()) {
      toast.error("Origin and Destination bus stands are required.");
      return;
    }
    if (form.stops.length < 2) {
      toast.error("Route must contain at least 2 stops.");
      return;
    }

    // Ensure first stop matches origin and last stop matches destination if blank
    const preparedStops = [...form.stops];
    if (!preparedStops[0].stopName.trim()) {
      preparedStops[0].stopName = form.originStandName.trim();
    }
    if (!preparedStops[preparedStops.length - 1].stopName.trim()) {
      preparedStops[preparedStops.length - 1].stopName = form.destinationStandName.trim();
    }

    setIsSubmitting(true);
    try {
      const payload = {
        routeName: form.routeName.trim(),
        routeCode: form.routeCode.trim(),
        serviceCategory: form.serviceCategory,
        serviceType: form.serviceType,
        operatingState: form.operatingState.trim(),
        operatingDistrict: form.operatingDistrict.trim(),
        originStand: {
          name: form.originStandName.trim(),
          district: form.operatingDistrict.trim(),
          state: form.operatingState.trim(),
        },
        destinationStand: {
          name: form.destinationStandName.trim(),
          district: form.operatingDistrict.trim(),
          state: form.operatingState.trim(),
        },
        viaRoute: form.viaRoute.trim(),
        totalDistanceKm: Number(form.totalDistanceKm) || 0,
        estimatedDuration: form.estimatedDuration.trim(),
        stops: preparedStops,
      };

      const res = await createRouteApi(payload);
      if (res?.success) {
        toast.success(
          isAdmin
            ? "Route created and approved immediately!"
            : "Route created & request sent to Admin for approval!",
          { icon: "🎉" }
        );
        setIsModalOpen(false);
        // Reset form
        setForm({
          routeName: "",
          routeCode: "",
          serviceCategory: "intra_district",
          serviceType: "ordinary",
          operatingState: "Kerala",
          operatingDistrict: "Kannur",
          originStandName: "",
          destinationStandName: "",
          viaRoute: "",
          totalDistanceKm: "",
          estimatedDuration: "",
          stops: [
            { stopOrder: 1, stopName: "", isMajorStop: true, district: "Kannur" },
            { stopOrder: 2, stopName: "", isMajorStop: true, district: "Kannur" },
          ],
        });
        fetchRoutes();
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to create route.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApproveRoute = async (routeId) => {
    try {
      const res = await updateRouteApprovalApi(routeId, { status: "approved" });
      if (res?.success) {
        toast.success("Route approved! It is now active for all Service Providers.", {
          icon: "✅",
        });
        fetchRoutes();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to approve route.");
    }
  };

  const handleRejectRoute = async () => {
    if (!rejectModalData) return;
    try {
      const res = await updateRouteApprovalApi(rejectModalData._id, {
        status: "rejected",
        adminFeedback: rejectionFeedback.trim(),
      });
      if (res?.success) {
        toast.error(`Route '${rejectModalData.routeName}' has been rejected.`);
        setRejectModalData(null);
        setRejectionFeedback("");
        fetchRoutes();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to reject route.");
    }
  };

  const handleDeleteRoute = async (routeId, name) => {
    if (!window.confirm(`Are you sure you want to delete route '${name}'?`)) return;
    try {
      const res = await deleteRouteApi(routeId);
      if (res?.success) {
        toast.success("Route deleted.");
        fetchRoutes();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete route.");
    }
  };

  const getServiceTypeBadge = (type) => {
    switch (type) {
      case "limited_stop":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-cyan-50 text-cyan-700 border border-cyan-200">
            <Bus className="w-3 h-3 text-cyan-600" />
            Limited Stop (LS)
          </span>
        );
      case "fast_passenger":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
            <Bus className="w-3 h-3 text-purple-600" />
            Fast Passenger (FP)
          </span>
        );
      case "city_circular":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
            <RefreshCw className="w-3 h-3 text-blue-600" />
            City Circular
          </span>
        );
      case "super_fast":
      case "express":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Milestone className="w-3 h-3 text-amber-600" />
            Super Fast / Express
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <Bus className="w-3 h-3 text-emerald-600" />
            Ordinary Local Service
          </span>
        );
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Approved & Active
          </span>
        );
      case "pending_approval":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 animate-pulse">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Pending Admin Approval
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="w-3.5 h-3.5 text-rose-600" />
            Rejected
          </span>
        );
      default:
        return (
          <span className="px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-600">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
              <RouteIcon className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {isHR ? "Predefined Routes & Bus Stops Creator" : "Transit Routes & Approval Requests"}
              </h2>
              <p className="text-xs text-slate-500">
                {isHR
                  ? "Define transit routes and bus stops by service type (Ordinary, LS, FP) and submit for Admin approval."
                  : "Review, approve, or reject route and bus stop creation requests submitted by Platform Employees."}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fetchRoutes(true)}
            disabled={refreshing}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Refresh routes"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-orange-600" : ""}`} />
          </button>

          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-sm transition-all flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{isHR ? "Create Route & Stops" : "New Route & Stops"}</span>
          </button>
        </div>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => setActiveTab("all")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeTab === "all"
              ? "bg-orange-50/70 border-orange-200 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Total Routes</span>
            <Layers className="w-4 h-4 text-orange-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{stats.total || routes.length}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">All defined corridors</p>
        </div>

        <div
          onClick={() => setActiveTab("pending_approval")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeTab === "pending_approval"
              ? "bg-amber-50/70 border-amber-300 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-amber-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Pending Approval</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-700">{stats.pending || 0}</span>
            {stats.pending > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                Action Needed
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Awaiting Admin review</p>
        </div>

        <div
          onClick={() => setActiveTab("approved")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeTab === "approved"
              ? "bg-emerald-50/70 border-emerald-300 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Approved & Active</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-700">{stats.approved || 0}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">Live for Service Providers</p>
        </div>

        <div
          onClick={() => setActiveTab("rejected")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeTab === "rejected"
              ? "bg-rose-50/70 border-rose-300 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-rose-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Rejected</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-rose-700">{stats.rejected || 0}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">Returned with feedback</p>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search stand, stop name, or route..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-orange-500"
          />
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {/* Service Type Filter */}
          <div className="flex items-center gap-1.5 text-xs">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={serviceTypeFilter}
              onChange={(e) => setServiceTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 focus:outline-none focus:border-orange-500"
            >
              <option value="all">All Service Types</option>
              <option value="ordinary">Ordinary Local Service</option>
              <option value="limited_stop">Limited Stop (LS)</option>
              <option value="fast_passenger">Fast Passenger (FP)</option>
              <option value="city_circular">City Circular</option>
            </select>
          </div>
        </div>
      </div>

      {/* Routes List */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
              Corridor Catalog & Stops ({routes.length})
            </span>
          </div>
          <span className="text-xs text-slate-400">
            {isHR
              ? "Submitted routes require Admin approval before Service Providers can select them"
              : "Approve pending requests to make routes selectable during bus registration"}
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-orange-600" />
            <p className="text-xs">Loading routes & stops...</p>
          </div>
        ) : routes.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-100 text-orange-600 mx-auto flex items-center justify-center">
              <RouteIcon className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No Routes Found</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              {activeTab === "pending_approval"
                ? "There are currently no pending route approval requests."
                : "No routes match the selected filters. Click below to create a predefined route."}
            </p>
            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Route & Bus Stops</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {routes.map((route) => {
              const isExpanded = expandedRouteId === route._id;
              const isPending = route.approvalStatus === "pending_approval";

              return (
                <div key={route._id} className="p-5 hover:bg-slate-50/60 transition-colors">
                  {/* Top Line: Name, Code, Badges & Actions */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900">{route.routeName}</h3>
                        <span className="font-mono text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200">
                          {route.routeCode}
                        </span>
                        {getServiceTypeBadge(route.serviceType)}
                        {getStatusBadge(route.approvalStatus)}
                      </div>

                      {/* Origin to Destination */}
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
                        <span className="font-semibold text-slate-900">
                          {route.originStand?.name}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-orange-500" />
                        <span className="font-semibold text-slate-900">
                          {route.destinationStand?.name}
                        </span>
                        {route.viaRoute && (
                          <span className="text-slate-400">({route.viaRoute})</span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                        <span>District: <strong className="text-slate-700">{route.operatingDistrict}</strong></span>
                        {route.totalDistanceKm > 0 && (
                          <span>Distance: <strong className="text-slate-700">{route.totalDistanceKm} km</strong></span>
                        )}
                        {route.estimatedDuration && (
                          <span>Duration: <strong className="text-slate-700">{route.estimatedDuration}</strong></span>
                        )}
                        <span>Total Stops: <strong className="text-slate-700">{route.stops?.length || 0} stops</strong></span>
                        <span>
                          Created by:{" "}
                          <strong className="text-slate-700">
                            {route.createdBy?.name || "Platform Staff"}
                          </strong>{" "}
                          ({route.createdBy?.platformEmployeeDetails?.employeeId || route.createdBy?.role || "Staff"})
                        </span>
                      </div>
                    </div>

                    {/* Action buttons */}
                    <div className="flex items-center gap-2 shrink-0">
                      {/* Admin Approval Controls */}
                      {isAdmin && isPending && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleApproveRoute(route._id)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                            <span>Approve Route</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setRejectModalData(route);
                              setRejectionFeedback("");
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold transition-all cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                            <span>Reject</span>
                          </button>
                        </>
                      )}

                      {/* Expand/Collapse Stops Toggle */}
                      <button
                        type="button"
                        onClick={() => setExpandedRouteId(isExpanded ? null : route._id)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        <span>{isExpanded ? "Hide Stops" : `View Stops (${route.stops?.length || 0})`}</span>
                        {isExpanded ? (
                          <ChevronUp className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {/* Delete */}
                      <button
                        type="button"
                        onClick={() => handleDeleteRoute(route._id, route.routeName)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Delete Route"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Admin Feedback Box (if rejected) */}
                  {route.approvalStatus === "rejected" && route.adminFeedback && (
                    <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
                      <strong>Admin Rejection Feedback:</strong> {route.adminFeedback}
                    </div>
                  )}

                  {/* Expanded Stops Sequence Timeline */}
                  {isExpanded && (
                    <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase">
                        <span>Predefined Bus Stops Sequence ({route.stops?.length} Stops)</span>
                        <span className="text-[11px] font-normal text-slate-400">
                          Stops marked <span className="text-orange-600 font-bold">Major</span> are served by LS / FP services.
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
                        {route.stops?.map((stop, sIdx) => {
                          const isFirst = sIdx === 0;
                          const isLast = sIdx === route.stops.length - 1;

                          return (
                            <div
                              key={stop._id || sIdx}
                              className={`p-3 rounded-xl border transition-all ${
                                isFirst || isLast
                                  ? "bg-orange-50/60 border-orange-200 text-slate-900"
                                  : stop.isMajorStop
                                  ? "bg-slate-50/90 border-slate-200 text-slate-800"
                                  : "bg-white border-slate-200/60 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-200/70 text-slate-700">
                                  #{stop.stopOrder || sIdx + 1}
                                </span>

                                {isFirst ? (
                                  <span className="text-[10px] font-bold text-orange-600 uppercase">
                                    Origin Stand
                                  </span>
                                ) : isLast ? (
                                  <span className="text-[10px] font-bold text-orange-600 uppercase">
                                    Terminus
                                  </span>
                                ) : stop.isMajorStop ? (
                                  <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                                    Major Hub
                                  </span>
                                ) : (
                                  <span className="text-[10px] text-slate-400">Local Stop</span>
                                )}
                              </div>

                              <p className="font-bold text-xs mt-1 truncate" title={stop.stopName}>
                                {stop.stopName}
                              </p>
                              {stop.landmark && (
                                <p className="text-[10px] text-slate-400 truncate">{stop.landmark}</p>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL: Create New Route & Bus Stops */}
      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="relative w-full max-w-3xl my-8 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden transform animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between p-6 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
                  <RouteIcon className="w-5 h-5 stroke-[2]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {isHR ? "Predefine Route & Stops Request" : "Create & Activate Route"}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isHR
                      ? "As platform employee, submit this route for Admin approval."
                      : "Route will be immediately available to all Service Providers."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleCreateRouteSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
              {/* Quick Presets for Demo */}
              <div className="p-3.5 rounded-xl bg-orange-50/60 border border-orange-200/80">
                <div className="flex items-center gap-1.5 text-xs font-bold text-orange-900 mb-2">
                  <Sparkles className="w-3.5 h-3.5 text-orange-600" />
                  <span>Quick Load Known Kerala Corridors:</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {PRESET_CORRIDORS.map((p, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleApplyPreset(p)}
                      className="text-xs px-3 py-1 rounded-lg bg-white border border-orange-200 text-orange-800 hover:bg-orange-100/70 font-medium transition-colors cursor-pointer shadow-2xs"
                    >
                      + {p.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Basic Route Identity */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Route Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kannur - Thalassery Coastal Line"
                    value={form.routeName}
                    onChange={(e) => setForm({ ...form, routeName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Route Code (Optional Auto)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. RTE-KNR-TLS-01"
                    value={form.routeCode}
                    onChange={(e) => setForm({ ...form, routeCode: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 uppercase placeholder-slate-400 focus:outline-none focus:border-orange-500 font-mono"
                  />
                </div>
              </div>

              {/* Service Category & Service Type */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Category <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={form.serviceCategory}
                    onChange={(e) => setForm({ ...form, serviceCategory: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  >
                    <option value="intra_district">Intra-District (Local District)</option>
                    <option value="inter_district">Inter-District / Interstate</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Bus Service Type <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={form.serviceType}
                    onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 font-semibold focus:outline-none focus:border-orange-500"
                  >
                    <option value="ordinary">Ordinary Local Service</option>
                    <option value="limited_stop">Limited Stop (LS)</option>
                    <option value="fast_passenger">Fast Passenger (FP)</option>
                    <option value="city_circular">City Circular / Shuttle</option>
                    <option value="super_fast">Super Fast</option>
                    <option value="express">Express</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    District <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kannur"
                    value={form.operatingDistrict}
                    onChange={(e) => setForm({ ...form, operatingDistrict: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* Stands & Via Route */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Origin Bus Stand <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Kannur Old Bus Stand"
                    value={form.originStandName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => {
                        const updatedStops = [...prev.stops];
                        if (updatedStops.length > 0) updatedStops[0].stopName = val;
                        return { ...prev, originStandName: val, stops: updatedStops };
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Destination Bus Stand <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Thalassery New Bus Stand"
                    value={form.destinationStandName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setForm((prev) => {
                        const updatedStops = [...prev.stops];
                        if (updatedStops.length > 1) updatedStops[updatedStops.length - 1].stopName = val;
                        return { ...prev, destinationStandName: val, stops: updatedStops };
                      });
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Via Highway / Corridors
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Via Thottada, Edakkad, Dharmadom"
                    value={form.viaRoute}
                    onChange={(e) => setForm({ ...form, viaRoute: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Est. Duration
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 45 mins"
                    value={form.estimatedDuration}
                    onChange={(e) => setForm({ ...form, estimatedDuration: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                  />
                </div>
              </div>

              {/* ── Bus Stops Sequence Builder ──────────────────────────────── */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Predefined Ordered Bus Stops Sequence ({form.stops.length})
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Add stops in order from origin to destination. Mark major junction hubs for Limited Stop (LS) and Fast Passenger (FP) services.
                    </p>
                  </div>
                </div>

                {/* Add Stop Input Row */}
                <div className="flex flex-col sm:flex-row items-center gap-2 pt-1">
                  <div className="relative flex-1 w-full">
                    <MapPin className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Enter intermediate or next stop name..."
                      value={newStopInput}
                      onChange={(e) => setNewStopInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddStop();
                        }
                      }}
                      className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-white border border-slate-200 text-slate-900 focus:outline-none focus:border-orange-500"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer select-none shrink-0 px-2">
                    <input
                      type="checkbox"
                      checked={newStopIsMajor}
                      onChange={(e) => setNewStopIsMajor(e.target.checked)}
                      className="w-4 h-4 rounded text-orange-600 focus:ring-orange-500 cursor-pointer"
                    />
                    <span>Major Hub (LS / FP Stop)</span>
                  </label>

                  <button
                    type="button"
                    onClick={handleAddStop}
                    className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    + Add Stop
                  </button>
                </div>

                {/* Stops Table / List */}
                <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
                  {form.stops.map((stop, sIdx) => {
                    const isFirst = sIdx === 0;
                    const isLast = sIdx === form.stops.length - 1;

                    return (
                      <div
                        key={sIdx}
                        className="p-2.5 sm:px-3 flex items-center justify-between gap-3 text-xs hover:bg-slate-50/70"
                      >
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <span className="w-6 h-6 rounded-md bg-slate-100 text-slate-700 font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                            #{stop.stopOrder || sIdx + 1}
                          </span>

                          <input
                            type="text"
                            value={stop.stopName}
                            onChange={(e) => {
                              const updated = [...form.stops];
                              updated[sIdx].stopName = e.target.value;
                              setForm({ ...form, stops: updated });
                            }}
                            placeholder={isFirst ? "Origin Stand" : isLast ? "Terminus" : "Stop Name"}
                            className="flex-1 px-2.5 py-1 text-xs font-medium text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-orange-500 focus:outline-none"
                          />

                          {isFirst ? (
                            <span className="text-[10px] font-bold text-orange-600 uppercase px-1.5 py-0.5 rounded bg-orange-50 shrink-0">
                              Origin Stand
                            </span>
                          ) : isLast ? (
                            <span className="text-[10px] font-bold text-orange-600 uppercase px-1.5 py-0.5 rounded bg-orange-50 shrink-0">
                              Final Stand
                            </span>
                          ) : null}

                          <label className="flex items-center gap-1.5 text-[11px] text-slate-600 cursor-pointer shrink-0 ml-2">
                            <input
                              type="checkbox"
                              checked={stop.isMajorStop}
                              onChange={(e) => {
                                const updated = [...form.stops];
                                updated[sIdx].isMajorStop = e.target.checked;
                                setForm({ ...form, stops: updated });
                              }}
                              className="w-3.5 h-3.5 rounded text-orange-600 focus:ring-orange-500 cursor-pointer"
                            />
                            <span>Major</span>
                          </label>
                        </div>

                        {/* Move / Delete controls */}
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={sIdx === 0}
                            onClick={() => handleMoveStop(sIdx, -1)}
                            className="p-1 rounded text-slate-400 hover:text-slate-600 disabled:opacity-30 cursor-pointer"
                            title="Move Up"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={sIdx === form.stops.length - 1}
                            onClick={() => handleMoveStop(sIdx, 1)}
                            className="p-1 rounded text-slate-400 hover:text-slate-600 disabled:opacity-30 cursor-pointer"
                            title="Move Down"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                          {!isFirst && !isLast && (
                            <button
                              type="button"
                              onClick={() => handleRemoveStop(sIdx)}
                              className="p-1 rounded text-slate-400 hover:text-rose-600 transition-colors cursor-pointer"
                              title="Delete Stop"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-md shadow-orange-600/20 transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Saving Corridor...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>
                        {isHR ? "Submit Route to Admin for Approval" : "Create & Activate Route"}
                      </span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: Reject Route Feedback */}
      {rejectModalData && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setRejectModalData(null)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
                <XCircle className="w-5 h-5 stroke-[2]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Reject Route Request</h3>
                <p className="text-xs text-slate-500">Provide feedback to the Platform Employee</p>
              </div>
            </div>

            <p className="text-xs text-slate-600">
              You are about to reject the corridor:{" "}
              <strong className="text-slate-900">{rejectModalData.routeName}</strong>
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Reason / Feedback (Optional)
              </label>
              <textarea
                rows={3}
                placeholder="e.g. Please add Edakkad major stop or correct origin stand name."
                value={rejectionFeedback}
                onChange={(e) => setRejectionFeedback(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRejectModalData(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRejectRoute}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
              >
                Confirm Reject
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

