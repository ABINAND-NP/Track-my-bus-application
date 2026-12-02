import { useState, useEffect, useMemo } from "react";
import {
  Bus,
  ShieldCheck,
  Search,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Clock,
  ExternalLink,
  FileText,
  UserCheck,
  Mail,
  Phone,
  MapPin,
  Calendar,
  X,
  Check,
  RefreshCw,
  Eye,
  Navigation,
  Milestone,
  Send,
  Loader2,
  Lock,
  Building2,
  ArrowLeft,
  ArrowRight,
  CheckSquare,
  Square,
  Info,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  getBusRequestsApi,
  getBusRequestByIdApi,
  reviewBusRequestApi,
  getBusExpiryAlertsApi,
  triggerBusExpiryCheckApi,
  sendBusExpiryEmailApi,
  sendEmailToBusProviderApi,
  getUploadedFileUrl,
} from "../services/api";

const getDaysUntilExpiry = (expiryDate) => {
  if (!expiryDate) return null;
  const now = new Date();
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const exp = new Date(expiryDate);
  const expStart = Date.UTC(exp.getUTCFullYear(), exp.getUTCMonth(), exp.getUTCDate());
  return Math.round((expStart - todayStart) / (24 * 60 * 60 * 1000));
};

export default function BusRequestsVerification({
  isAdmin,
  initialViewMode = "requests",
  onQueueUpdated,
}) {
  const [viewMode, setViewMode] = useState(
    initialViewMode === "expiry_alerts" ? "expiry_alerts" : "requests"
  );
  const [allBuses, setAllBuses] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [expiryAlerts, setExpiryAlerts] = useState([]);
  const [expirySummary, setExpirySummary] = useState({
    totalAlerts: 0,
    expiredCount: 0,
    expiringSoonCount: 0,
    lastAutomatedCheckAt: null,
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Company List search
  const [companySearch, setCompanySearch] = useState("");

  // Selected Company inside the "Bus Requests and Doc" outlet
  const [selectedCompanyKey, setSelectedCompanyKey] = useState(null);
  const [isCompanyDetailModalOpen, setIsCompanyDetailModalOpen] = useState(false);

  // Middle section: Selectable requests state
  const [selectedRequestIds, setSelectedRequestIds] = useState([]);
  const [focusedRequestId, setFocusedRequestId] = useState(null);

  // Bottom section: Accepted bus detail modal
  const [acceptedBusModal, setAcceptedBusModal] = useState(null);

  // Inline File Preview Modal State (Image / PDF)
  const [previewDoc, setPreviewDoc] = useState(null);

  // Review Action Modal State (supports single OR multi-selected requests)
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [actionType, setActionType] = useState(null); // 'approved' | 'rejected'
  const [actionTargetIds, setActionTargetIds] = useState([]);
  const [remarksInput, setRemarksInput] = useState("");
  const [customEmailMessage, setCustomEmailMessage] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Manual Send Email Modal State
  const [emailTargetBus, setEmailTargetBus] = useState(null);
  const [messageSubject, setMessageSubject] = useState("");
  const [messageBody, setMessageBody] = useState("");
  const [isSendingMessage, setIsSendingMessage] = useState(false);

  // Expiry email sending state
  const [sendingEmailKey, setSendingEmailKey] = useState(null);
  const [runningDailyCheck, setRunningDailyCheck] = useState(false);

  const fetchAllData = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true);
      const [reqData, alertsData] = await Promise.allSettled([
        getBusRequestsApi({}),
        getBusExpiryAlertsApi(),
      ]);

      if (reqData.status === "fulfilled" && reqData.value?.success) {
        setAllBuses(reqData.value.requests || []);
        if (reqData.value.stats) setStats(reqData.value.stats);
      }

      if (alertsData.status === "fulfilled" && alertsData.value?.success) {
        setExpiryAlerts(alertsData.value.alerts || []);
        if (alertsData.value.summary) setExpirySummary(alertsData.value.summary);
      }

      if (showToast) toast.success("Bus requests & document alerts refreshed!");
    } catch (err) {
      console.error("Failed to fetch bus requests:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setViewMode(initialViewMode === "expiry_alerts" ? "expiry_alerts" : "requests");
  }, [initialViewMode]);

  useEffect(() => {
    fetchAllData();
  }, []);

  // Group all bus records by Company (fallback to Service Provider if companyId missing)
  const companyGroups = useMemo(() => {
    const map = new Map();

    for (const bus of allBuses) {
      const comp = bus.companyId && typeof bus.companyId === "object" ? bus.companyId : null;
      const prov =
        bus.serviceProviderId && typeof bus.serviceProviderId === "object"
          ? bus.serviceProviderId
          : null;

      const key = comp?._id || (prov?._id ? `provider_${prov._id}` : `bus_${bus._id}`);

      if (!map.has(key)) {
        map.set(key, {
          key,
          company: comp,
          provider: prov,
          companyName: comp?.companyName || prov?.name || "Registered Service Provider",
          businessType: comp?.businessType || "Fleet Operator",
          panNumber: comp?.panNumber || "N/A",
          gstin: comp?.gstin || "N/A",
          email: comp?.companyEmail || prov?.email || "—",
          phone: comp?.companyPhone || prov?.phone || "—",
          location:
            comp?.district && comp?.state
              ? `${comp.district}, ${comp.state}`
              : comp?.state || "—",
          buses: [],
          pendingRequests: [],
          rejectedRequests: [],
          acceptedBuses: [],
        });
      }

      const group = map.get(key);
      if (!group.company && comp) group.company = comp;
      if (!group.provider && prov) group.provider = prov;

      group.buses.push(bus);
      if (bus.approvalStatus === "pending") {
        group.pendingRequests.push(bus);
      } else if (bus.approvalStatus === "approved") {
        group.acceptedBuses.push(bus);
      } else if (bus.approvalStatus === "rejected") {
        group.rejectedRequests.push(bus);
      }
    }

    // Only keep companies that currently have one or more pending bus registration requests
    return Array.from(map.values())
      .filter((group) => group.pendingRequests.length > 0)
      .sort((a, b) => b.pendingRequests.length - a.pendingRequests.length);
  }, [allBuses]);

  const filteredCompanyGroups = useMemo(() => {
    const q = companySearch.trim().toLowerCase();
    return companyGroups.filter((group) => {
      if (!q) return true;
      return (
        group.companyName.toLowerCase().includes(q) ||
        group.panNumber.toLowerCase().includes(q) ||
        group.location.toLowerCase().includes(q) ||
        group.email.toLowerCase().includes(q) ||
        (group.provider?.name && group.provider.name.toLowerCase().includes(q)) ||
        group.pendingRequests.some((b) => b.busNumber?.toLowerCase().includes(q))
      );
    });
  }, [companyGroups, companySearch]);

  const activeCompanyGroup = useMemo(
    () => companyGroups.find((g) => g.key === selectedCompanyKey) || null,
    [companyGroups, selectedCompanyKey]
  );

  // Requests shown in Middle section: only active pending bus registration requests for this company
  const visibleCompanyRequests = useMemo(() => {
    if (!activeCompanyGroup) return [];
    return activeCompanyGroup.pendingRequests;
  }, [activeCompanyGroup]);

  const focusedRequest = useMemo(() => {
    if (!visibleCompanyRequests.length) return null;
    return (
      visibleCompanyRequests.find((r) => r._id === focusedRequestId) ||
      visibleCompanyRequests[0]
    );
  }, [visibleCompanyRequests, focusedRequestId]);

  const handleOpenCompanyOutlet = (group) => {
    setSelectedCompanyKey(group.key);
    setSelectedRequestIds([]);
    const firstReq = group.pendingRequests[0] || null;
    setFocusedRequestId(firstReq?._id || null);
  };

  const handleBackToCompanyList = () => {
    setSelectedCompanyKey(null);
    setSelectedRequestIds([]);
    setFocusedRequestId(null);
    setIsCompanyDetailModalOpen(false);
  };

  // Selection toggles for Middle section
  const toggleSelectRequest = (busId) => {
    setSelectedRequestIds((prev) =>
      prev.includes(busId) ? prev.filter((id) => id !== busId) : [...prev, busId]
    );
  };

  const selectablePendingIds = useMemo(
    () => visibleCompanyRequests.filter((r) => r.approvalStatus !== "approved").map((r) => r._id),
    [visibleCompanyRequests]
  );

  const allPendingSelected =
    selectablePendingIds.length > 0 &&
    selectablePendingIds.every((id) => selectedRequestIds.includes(id));

  const toggleSelectAllPending = () => {
    if (allPendingSelected) {
      setSelectedRequestIds([]);
    } else {
      setSelectedRequestIds(selectablePendingIds);
    }
  };

  // Open Accept / Reject confirmation modal for single or multiple requests
  const handleOpenReviewModal = (type, ids) => {
    const targetIds = Array.isArray(ids) ? ids : [ids];
    if (targetIds.length === 0) {
      toast.error("Please select at least one bus registration request.");
      return;
    }
    setActionType(type);
    setActionTargetIds(targetIds);
    setRemarksInput("");
    setCustomEmailMessage("");
    setIsActionModalOpen(true);
  };

  const handleSubmitReview = async () => {
    if (actionTargetIds.length === 0 || !actionType) return;

    if (actionType === "rejected" && !remarksInput.trim()) {
      toast.error("Please provide a rejection reason.");
      return;
    }

    setIsSubmittingReview(true);
    try {
      const results = await Promise.allSettled(
        actionTargetIds.map((id) =>
          reviewBusRequestApi(id, {
            decision: actionType,
            remarks: remarksInput.trim(),
            customMessage: customEmailMessage.trim(),
          })
        )
      );

      const succeeded = results.filter((r) => r.status === "fulfilled" && r.value?.success);
      const failed = results.filter(
        (r) => r.status === "rejected" || !r.value?.success
      );

      if (succeeded.length > 0) {
        // Compute updated bus list immediately so the processed request disappears from Middle
        // and any approved bus moves to Bottom Accepted Buses List right away
        const updatedById = new Map();
        succeeded.forEach((res) => {
          if (res.value?.bus?._id) {
            updatedById.set(res.value.bus._id, res.value.bus);
          }
        });

        const nextBuses = allBuses.map((b) => updatedById.get(b._id) || b);
        setAllBuses(nextBuses);

        // Determine remaining pending requests for the currently active company
        const currentKey = selectedCompanyKey;
        const remainingPendingForCompany = nextBuses.filter((b) => {
          if (b.approvalStatus !== "pending") return false;
          const comp = b.companyId && typeof b.companyId === "object" ? b.companyId : null;
          const prov =
            b.serviceProviderId && typeof b.serviceProviderId === "object"
              ? b.serviceProviderId
              : null;
          const key = comp?._id || (prov?._id ? `provider_${prov._id}` : `bus_${b._id}`);
          return key === currentKey;
        });

        if (remainingPendingForCompany.length === 0) {
          const companyName = activeCompanyGroup?.companyName || "this company";
          setSelectedCompanyKey(null);
          setFocusedRequestId(null);
          setIsCompanyDetailModalOpen(false);
          toast.success(
            `All pending bus requests for ${companyName} have been ${
              actionType === "approved" ? "approved" : "processed"
            }. Removed from active review queue.`,
            { icon: "🎉", duration: 5000 }
          );
        } else {
          setFocusedRequestId(remainingPendingForCompany[0]._id);
          toast.success(
            actionType === "approved"
              ? `${succeeded.length} bus registration request(s) approved & moved to Accepted Buses!`
              : `${succeeded.length} bus registration request(s) rejected and removed from queue.`,
            { icon: actionType === "approved" ? "✅" : "❌" }
          );
        }
      }

      if (failed.length > 0) {
        const firstErr =
          failed[0]?.reason?.response?.data?.message || "Some requests could not be processed.";
        toast.error(firstErr);
      }

      setIsActionModalOpen(false);
      setSelectedRequestIds([]);
      await fetchAllData();
      if (typeof onQueueUpdated === "function") {
        onQueueUpdated();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to process review decision.");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // Manual Send Email Message handlers
  const handleOpenSendMessage = (bus) => {
    setEmailTargetBus(bus);
    setMessageSubject(`Regarding Bus Registration Request (${bus?.busNumber || ""})`);
    setMessageBody("");
  };

  const handleSendManualMessage = async () => {
    if (!emailTargetBus) return;
    if (!messageSubject.trim()) {
      toast.error("Please enter an email subject.");
      return;
    }
    if (!messageBody.trim()) {
      toast.error("Please enter a message to send.");
      return;
    }

    try {
      setIsSendingMessage(true);
      const res = await sendEmailToBusProviderApi(emailTargetBus._id, {
        subject: messageSubject.trim(),
        message: messageBody.trim(),
      });
      if (res?.success) {
        toast.success(res.message || "Email sent to Service Provider!");
        setEmailTargetBus(null);
        setMessageSubject("");
        setMessageBody("");
      } else {
        toast.error(res?.message || "Failed to send email.");
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message || "Failed to send email. Check SMTP configuration."
      );
    } finally {
      setIsSendingMessage(false);
    }
  };

  const handleSendExpiryEmail = async (busId, documentType, busNumber, docLabel) => {
    const key = `${busId}_${documentType}`;
    try {
      setSendingEmailKey(key);
      const res = await sendBusExpiryEmailApi(busId, { documentType });
      if (res?.success) {
        toast.success(
          res.message || `Expiry reminder email sent for ${busNumber} (${docLabel})!`
        );
        await fetchAllData();
        if (acceptedBusModal && acceptedBusModal._id === busId) {
          const fresh = await getBusRequestByIdApi(busId);
          if (fresh?.success && fresh.bus) setAcceptedBusModal(fresh.bus);
        }
      } else {
        toast.error(res?.message || "Failed to send expiry reminder email.");
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          "Failed to send expiry reminder email. Check SMTP settings."
      );
    } finally {
      setSendingEmailKey(null);
    }
  };

  const handleRunDailyCheck = async () => {
    try {
      setRunningDailyCheck(true);
      const res = await triggerBusExpiryCheckApi();
      if (res?.success) {
        toast.success(res.message || "Daily document expiry check completed.");
        fetchAllData();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to run expiry check.");
    } finally {
      setRunningDailyCheck(false);
    }
  };

  const getStatusBadge = (status) => {
    if (status === "approved") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          Approved
        </span>
      );
    }
    if (status === "rejected") {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <XCircle className="w-3.5 h-3.5 text-rose-600" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
        <Clock className="w-3.5 h-3.5 text-amber-600" />
        Pending
      </span>
    );
  };

  const getDocExpiryBadge = (expiryDate) => {
    const days = getDaysUntilExpiry(expiryDate);
    if (days === null) return null;
    if (days < 0) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
          <AlertTriangle className="w-3 h-3" />
          Expired {Math.abs(days)}d ago
        </span>
      );
    }
    if (days <= 30) {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
          <AlertTriangle className="w-3 h-3" />
          {days === 0 ? "Expires Today" : `Expires in ${days}d`}
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        Valid ({days}d)
      </span>
    );
  };

  const companiesWithPendingCount = companyGroups.filter(
    (g) => g.pendingRequests.length > 0
  ).length;

  return (
    <div className="space-y-6">
      {/* ── Top Outlet Header ─────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
            <Bus className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Bus Requests and Doc</h2>
            <p className="text-xs text-slate-500">
              Manage incoming bus registration requests grouped by company, inspect compliance documents, and review accepted buses.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setViewMode("requests")}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              viewMode === "requests"
                ? "bg-orange-600 text-white border-orange-600"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            Companies & Requests ({stats.pending} Pending)
          </button>

          <button
            type="button"
            onClick={() => setViewMode("expiry_alerts")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              viewMode === "expiry_alerts"
                ? "bg-rose-600 text-white border-rose-600"
                : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>Expiry Alerts ({expirySummary.totalAlerts || 0})</span>
          </button>

          <button
            type="button"
            onClick={() => fetchAllData(true)}
            disabled={refreshing}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-orange-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* ── VIEW MODE 1: COMPANIES & REQUESTS ─────────────────────────────── */}
      {viewMode === "requests" && (
        <>
          {/* ── DEFAULT VIEW: COMPANY REQUEST LIST VIEW ───────────────────── */}
          {!activeCompanyGroup ? (
            <div className="space-y-5">
              {/* Summary Metrics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className="p-4 rounded-xl border bg-white border-slate-200/80 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Companies in Queue</span>
                    <Building2 className="w-4 h-4 text-orange-600" />
                  </div>
                  <div className="mt-2 text-2xl font-black text-slate-900">
                    {companyGroups.length}
                  </div>
                </div>

                <div className="p-4 rounded-xl border bg-white border-slate-200/80 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Pending Bus Requests</span>
                    <Clock className="w-4 h-4 text-amber-600" />
                  </div>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-black text-amber-700">
                      {stats.pending || 0}
                    </span>
                    {companiesWithPendingCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        {companiesWithPendingCount} Compan{companiesWithPendingCount === 1 ? "y" : "ies"}
                      </span>
                    )}
                  </div>
                </div>

                <div className="p-4 rounded-xl border bg-white border-slate-200/80 shadow-2xs">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Accepted Buses</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  </div>
                  <div className="mt-2 text-2xl font-black text-emerald-700">
                    {stats.approved || 0}
                  </div>
                </div>

                <div
                  onClick={() => setViewMode("expiry_alerts")}
                  className="p-4 rounded-xl border bg-white border-slate-200/80 hover:border-rose-300 cursor-pointer transition-all shadow-2xs"
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
                    <span>Expiring Docs (≤ 30d)</span>
                    <AlertTriangle className="w-4 h-4 text-rose-600" />
                  </div>
                  <div className="mt-2 text-2xl font-black text-rose-700">
                    {expirySummary.totalAlerts || 0}
                  </div>
                </div>
              </div>

              {/* Search Toolbar */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="relative w-full sm:w-96">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search companies with pending bus requests..."
                    value={companySearch}
                    onChange={(e) => setCompanySearch(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-orange-500"
                  />
                </div>

                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>
                    Active Review Queue • <strong>{companyGroups.length}</strong> Compan
                    {companyGroups.length === 1 ? "y" : "ies"} Pending • Reviewer:{" "}
                    <strong>{isAdmin ? "Super Admin" : "Platform Employee (HR)"}</strong>
                  </span>
                </div>
              </div>

              {/* Company Cards List */}
              {loading ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center text-slate-400">
                  <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-orange-600" />
                  <p className="text-xs">Loading companies with pending bus requests...</p>
                </div>
              ) : filteredCompanyGroups.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-800">
                    All Bus Registration Requests Processed
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    There are currently no companies with pending bus registration requests in the review queue. Approved buses remain permanently stored in the fleet database.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredCompanyGroups.map((group) => {
                    const pendingCount = group.pendingRequests.length;

                    return (
                      <div
                        key={group.key}
                        className="bg-white rounded-2xl border border-amber-300/90 ring-1 ring-amber-200/50 p-5 shadow-2xs transition-all hover:shadow-md flex flex-col justify-between gap-4"
                      >
                        <div className="space-y-3">
                          {/* Company Name & Pending Request Count Badge */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                                <Building2 className="w-5 h-5" />
                              </div>
                              <div className="min-w-0">
                                <h3 className="text-base font-bold text-slate-900 truncate">
                                  {group.companyName}
                                </h3>
                                <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px] text-slate-500">
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-semibold">
                                    {group.businessType}
                                  </span>
                                  <span className="font-mono">PAN: {group.panNumber}</span>
                                </div>
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border bg-amber-50 text-amber-800 border-amber-300">
                                <Clock className="w-3.5 h-3.5 text-amber-600" />
                                <span>
                                  {pendingCount} Pending Request{pendingCount !== 1 ? "s" : ""}
                                </span>
                              </span>
                            </div>
                          </div>

                          {/* Required Status Message */}
                          <div className="px-3.5 py-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between gap-2 bg-amber-50/90 border-amber-200 text-amber-900">
                            <span>this company is request for a new bus registration.</span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-200/80 text-amber-900 shrink-0">
                              {pendingCount} Pending
                            </span>
                          </div>

                          {/* Key Summary Info */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
                            <div className="flex items-center gap-1.5 truncate">
                              <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">
                                Owner: <strong>{group.provider?.name || "—"}</strong>
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 truncate">
                              <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{group.location}</span>
                            </div>
                            <div className="flex items-center gap-1.5 truncate">
                              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{group.email}</span>
                            </div>
                            <div className="flex items-center gap-1.5 truncate">
                              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{group.phone}</span>
                            </div>
                          </div>
                        </div>

                        {/* Footer Counts + "View Detail and Doc" Button */}
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                          <div className="flex items-center gap-3 text-[11px] font-semibold">
                            <span className="text-amber-700">
                              Pending Requests: {pendingCount}
                            </span>
                            <span className="text-slate-300">•</span>
                            <span className="text-emerald-700">
                              Accepted Buses: {group.acceptedBuses.length}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleOpenCompanyOutlet(group)}
                            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Detail and Doc</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            /* ── COMPANY DETAIL & SELECTABLE BUS REQUESTS VIEW (INSIDE OUTLET) ── */
            <div className="space-y-6">
              {/* Back Navigation Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleBackToCompanyList}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold shadow-2xs transition-colors cursor-pointer self-start"
                >
                  <ArrowLeft className="w-4 h-4 text-orange-600" />
                  <span>Back to Company Request List</span>
                </button>

                <div className="text-xs text-slate-500">
                  Reviewing company:{" "}
                  <strong className="text-slate-900">{activeCompanyGroup.companyName}</strong>
                </div>
              </div>

              {/* ── TOP: COMPANY SUMMARY CARD ───────────────────────────────── */}
              <section className="bg-white rounded-2xl border border-slate-200/90 p-6 shadow-2xs space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                      <Building2 className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-slate-900">
                          {activeCompanyGroup.companyName}
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                          {activeCompanyGroup.businessType}
                        </span>
                        {activeCompanyGroup.company?.registrationStatus === "approved" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <ShieldCheck className="w-3 h-3" />
                            Verified Company Partner
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        PAN: <span className="font-mono font-semibold text-slate-700">{activeCompanyGroup.panNumber}</span>
                        {" • "}GSTIN: <span className="font-mono font-semibold text-slate-700">{activeCompanyGroup.gstin}</span>
                        {" • "}Location: <strong className="text-slate-700">{activeCompanyGroup.location}</strong>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsCompanyDetailModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer self-start md:self-auto shrink-0"
                  >
                    <Info className="w-4 h-4 text-orange-400" />
                    <span>View Details</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-100 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-[11px] text-slate-400 block">Service Provider</span>
                    <span className="font-bold text-slate-800">
                      {activeCompanyGroup.provider?.name || "—"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-[11px] text-slate-400 block">Contact Email</span>
                    <span className="font-medium text-slate-800 truncate block">
                      {activeCompanyGroup.email}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                    <span className="text-[11px] text-slate-400 block">Contact Phone</span>
                    <span className="font-medium text-slate-800">{activeCompanyGroup.phone}</span>
                  </div>
                  <div className="p-3 rounded-xl bg-orange-50/70 border border-orange-200/70">
                    <span className="text-[11px] text-orange-700 block font-semibold">
                      Company Fleet Requests
                    </span>
                    <span className="font-bold text-slate-900">
                      {activeCompanyGroup.pendingRequests.length} Pending •{" "}
                      {activeCompanyGroup.acceptedBuses.length} Accepted
                    </span>
                  </div>
                </div>
              </section>

              {/* ── MIDDLE: BUS REGISTRATION REQUESTS (SELECTABLE) ─────────── */}
              <section className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-amber-600" />
                      <span>
                        Bus Registration Requests ({activeCompanyGroup.pendingRequests.length} Pending)
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Select one or multiple pending requests using checkboxes, inspect bus details & compliance documents, and Approve or Reject. Processed requests are removed immediately.
                    </p>
                  </div>

                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 self-start sm:self-auto">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>{activeCompanyGroup.pendingRequests.length} Active in Queue</span>
                  </span>
                </div>

                {/* Selection & Bulk Action Toolbar */}
                {visibleCompanyRequests.length > 0 && (
                  <div className="px-5 py-3 bg-slate-50 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={toggleSelectAllPending}
                      className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 hover:text-orange-600 cursor-pointer"
                    >
                      {allPendingSelected ? (
                        <CheckSquare className="w-4 h-4 text-orange-600" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-400" />
                      )}
                      <span>
                        {allPendingSelected ? "Deselect All" : "Select All"} (
                        {selectablePendingIds.length})
                      </span>
                    </button>

                    {selectedRequestIds.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-lg border border-orange-200">
                          {selectedRequestIds.length} request
                          {selectedRequestIds.length !== 1 ? "s" : ""} selected
                        </span>

                        <button
                          type="button"
                          onClick={() =>
                            handleOpenReviewModal("approved", selectedRequestIds)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Approve Selected</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleOpenReviewModal("rejected", selectedRequestIds)
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-2xs cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Reject Selected</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {visibleCompanyRequests.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-800">
                      No Pending Bus Registration Requests
                    </h4>
                    <p className="text-xs text-slate-500">
                      All bus registration requests from this company have been reviewed. Check the Accepted Buses List below.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-100">
                    {/* Left Column: Selectable Request Cards */}
                    <div className="xl:col-span-5 divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
                      {visibleCompanyRequests.map((req) => {
                        const isChecked = selectedRequestIds.includes(req._id);
                        const isFocused = focusedRequest?._id === req._id;
                        const isIntra = req.serviceCategory === "intra_district";

                        return (
                          <div
                            key={req._id}
                            onClick={() => setFocusedRequestId(req._id)}
                            className={`p-4 cursor-pointer transition-colors flex items-start gap-3 ${
                              isFocused
                                ? "bg-orange-50/70 border-l-4 border-l-orange-600"
                                : "hover:bg-slate-50"
                            }`}
                          >
                            {/* Checkbox */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectRequest(req._id);
                              }}
                              className="mt-0.5 text-slate-500 hover:text-orange-600 cursor-pointer shrink-0"
                              title="Select bus request"
                            >
                              {isChecked ? (
                                <CheckSquare className="w-4 h-4 text-orange-600" />
                              ) : (
                                <Square className="w-4 h-4 text-slate-400" />
                              )}
                            </button>

                            <div className="flex-1 min-w-0 space-y-1.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-mono font-bold text-sm text-slate-900">
                                    {req.busNumber}
                                  </span>
                                  {req.fleetCode && (
                                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                                      {req.fleetCode}
                                    </span>
                                  )}
                                </div>
                                {getStatusBadge(req.approvalStatus)}
                              </div>

                              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                <span
                                  className={`px-2 py-0.5 rounded-full font-bold border ${
                                    isIntra
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : "bg-cyan-50 text-cyan-700 border-cyan-200"
                                  }`}
                                >
                                  {isIntra ? "Intra-District" : "Inter-District"}
                                </span>
                                <span className="text-slate-600 font-medium">
                                  {req.busMake} • {req.airConditioning} • {req.totalCapacity} Seats
                                </span>
                              </div>

                              <div className="text-xs text-slate-600 flex items-center gap-1 truncate">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">
                                  {isIntra
                                    ? `${req.intraDistrictDetails?.originTown} → ${req.intraDistrictDetails?.destinationTown}`
                                    : `${req.interDistrictDetails?.origin?.city} → ${req.interDistrictDetails?.destination?.city}`}
                                </span>
                              </div>

                              <div className="flex items-center justify-between text-[11px] text-slate-400 pt-1">
                                <span>{req.documents?.length || 0} documents</span>
                                <span>
                                  {new Date(req.submittedAt || req.createdAt).toLocaleDateString()}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {/* Right Column: Focused Request Details & Compliance Documents Inspector */}
                    <div className="xl:col-span-7 p-5 space-y-5 bg-slate-50/40">
                      {focusedRequest ? (
                        <>
                          {/* Request Header & Direct Actions */}
                          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-base font-bold font-mono text-slate-900">
                                  {focusedRequest.busNumber}
                                </h4>
                                {focusedRequest.busName && (
                                  <span className="text-xs font-semibold text-slate-600">
                                    ({focusedRequest.busName})
                                  </span>
                                )}
                                {getStatusBadge(focusedRequest.approvalStatus)}
                              </div>
                              <p className="text-xs text-slate-500 mt-1">
                                {focusedRequest.busMake} {focusedRequest.busModel} •{" "}
                                {focusedRequest.airConditioning} • {focusedRequest.totalCapacity} Seats
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenSendMessage(focusedRequest)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold cursor-pointer"
                              >
                                <Mail className="w-3.5 h-3.5" />
                                <span>Send Message</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenReviewModal("approved", focusedRequest._id)
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Approve</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  handleOpenReviewModal("rejected", focusedRequest._id)
                                }
                                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Reject</span>
                              </button>
                            </div>
                          </div>

                          {focusedRequest.approvalStatus === "rejected" &&
                            focusedRequest.rejectionReason && (
                              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                                <strong>Previous Rejection Reason:</strong>{" "}
                                {focusedRequest.rejectionReason}
                              </div>
                            )}

                          {/* Route & Operational Details (Intra vs Inter — no reservation flow for intra-district) */}
                          <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                              <h5 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                                {focusedRequest.serviceCategory === "intra_district" ? (
                                  <Navigation className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Milestone className="w-3.5 h-3.5 text-cyan-600" />
                                )}
                                <span>
                                  {focusedRequest.serviceCategory === "intra_district"
                                    ? "Intra-District Route & Boarding Scope"
                                    : "Inter-District / Interstate Route Details"}
                                </span>
                              </h5>
                              {focusedRequest.serviceCategory === "intra_district" && (
                                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  Walk-in Boarding (No Reservation)
                                </span>
                              )}
                            </div>

                            {focusedRequest.serviceCategory === "intra_district" ? (
                              <div className="space-y-1.5 text-slate-700">
                                <p>
                                  <strong>Origin → Destination:</strong>{" "}
                                  {focusedRequest.intraDistrictDetails?.originTown} →{" "}
                                  {focusedRequest.intraDistrictDetails?.destinationTown}
                                </p>
                                <p>
                                  <strong>Operating District / State:</strong>{" "}
                                  {focusedRequest.intraDistrictDetails?.operatingDistrict},{" "}
                                  {focusedRequest.intraDistrictDetails?.operatingState} (
                                  {focusedRequest.intraDistrictDetails?.serviceType})
                                </p>
                                {focusedRequest.intraDistrictDetails?.viaRoute && (
                                  <p>
                                    <strong>Via:</strong>{" "}
                                    {focusedRequest.intraDistrictDetails.viaRoute}
                                  </p>
                                )}
                                {focusedRequest.intraDistrictDetails?.localStops?.length > 0 && (
                                  <p>
                                    <strong>Local Stops:</strong>{" "}
                                    {focusedRequest.intraDistrictDetails.localStops.join(" • ")}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-1.5 text-slate-700">
                                <p>
                                  <strong>Route:</strong>{" "}
                                  {focusedRequest.interDistrictDetails?.origin?.city} (
                                  {focusedRequest.interDistrictDetails?.origin?.state}) →{" "}
                                  {focusedRequest.interDistrictDetails?.destination?.city} (
                                  {focusedRequest.interDistrictDetails?.destination?.state})
                                </p>
                                <p>
                                  <strong>Seating:</strong>{" "}
                                  {focusedRequest.interDistrictDetails?.seatingType} (
                                  {focusedRequest.interDistrictDetails?.seatingLayout})
                                  {focusedRequest.interDistrictDetails?.estimatedDuration &&
                                    ` • Est. ${focusedRequest.interDistrictDetails.estimatedDuration}`}
                                </p>
                                {focusedRequest.interDistrictDetails?.majorStops?.length > 0 && (
                                  <p>
                                    <strong>Major Stops:</strong>{" "}
                                    {focusedRequest.interDistrictDetails.majorStops.join(" → ")}
                                  </p>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Uploaded Compliance Documents */}
                          <div className="space-y-2.5">
                            <h5 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                              Submitted Vehicle Compliance Documents (
                              {focusedRequest.documents?.length || 0})
                            </h5>
                            {!focusedRequest.documents || focusedRequest.documents.length === 0 ? (
                              <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs text-slate-400 text-center">
                                No documents attached to this bus request.
                              </div>
                            ) : (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {focusedRequest.documents.map((doc, idx) => (
                                  <div
                                    key={idx}
                                    className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-2"
                                  >
                                    <div className="flex items-start justify-between gap-2">
                                      <div className="flex items-center gap-2 min-w-0">
                                        <FileText className="w-4 h-4 text-orange-600 shrink-0" />
                                        <div className="min-w-0">
                                          <p className="text-xs font-bold text-slate-900 truncate">
                                            {doc.documentLabel}
                                          </p>
                                          <p className="text-[10px] text-slate-400 truncate">
                                            {doc.fileName} • {doc.fileSize}
                                          </p>
                                        </div>
                                      </div>
                                      {getDocExpiryBadge(doc.expiryDate)}
                                    </div>

                                    <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                                      <span className="text-slate-600 flex items-center gap-1">
                                        <Calendar className="w-3 h-3 text-slate-400" />
                                        Exp: <strong>{new Date(doc.expiryDate).toLocaleDateString()}</strong>
                                      </span>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => setPreviewDoc(doc)}
                                          className="inline-flex items-center gap-1 text-orange-600 hover:text-orange-700 font-bold cursor-pointer"
                                        >
                                          <Eye className="w-3 h-3" />
                                          <span>Preview</span>
                                        </button>
                                        <a
                                          href={getUploadedFileUrl(doc.fileUrl)}
                                          target="_blank"
                                          rel="noreferrer"
                                          className="text-slate-500 hover:text-slate-700"
                                          title="Open in new tab"
                                        >
                                          <ExternalLink className="w-3 h-3" />
                                        </a>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        <div className="p-8 text-center text-xs text-slate-400">
                          Click any bus registration request on the left to inspect its details and documents.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* ── BOTTOM: ACCEPTED BUSES LIST ─────────────────────────────── */}
              <section className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden">
                <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>
                        Accepted Buses List ({activeCompanyGroup.acceptedBuses.length})
                      </span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Already-approved buses belonging to {activeCompanyGroup.companyName}. Click any bus to inspect full vehicle details, route stops, and tracked document expiry dates.
                    </p>
                  </div>
                </div>

                {activeCompanyGroup.acceptedBuses.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <Bus className="w-9 h-9 text-slate-300 mx-auto" />
                    <h4 className="text-sm font-bold text-slate-700">No Accepted Buses Yet</h4>
                    <p className="text-xs text-slate-500">
                      Approved buses from {activeCompanyGroup.companyName} will appear here once verified.
                    </p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {activeCompanyGroup.acceptedBuses.map((bus) => {
                      const isIntra = bus.serviceCategory === "intra_district";
                      const expiringDocsCount = (bus.documents || []).filter((d) => {
                        const days = getDaysUntilExpiry(d.expiryDate);
                        return days !== null && days <= 30;
                      }).length;

                      return (
                        <div
                          key={bus._id}
                          className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                        >
                          <div className="space-y-1.5 flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono font-bold text-sm text-slate-900">
                                {bus.busNumber}
                              </span>
                              {bus.busName && (
                                <span className="text-xs font-semibold text-slate-700">
                                  ({bus.busName})
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                  isIntra
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-cyan-50 text-cyan-700 border-cyan-200"
                                }`}
                              >
                                {isIntra ? "Intra-District" : "Inter-District"}
                              </span>
                              <span
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize border ${
                                  bus.status === "active"
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-amber-50 text-amber-700 border-amber-200"
                                }`}
                              >
                                Status: {bus.status || "active"}
                              </span>
                              {expiringDocsCount > 0 && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                  <AlertTriangle className="w-3 h-3" />
                                  {expiringDocsCount} Expiring/Expired Doc
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                              <span>
                                {bus.busMake} {bus.busModel} • {bus.airConditioning} •{" "}
                                {bus.totalCapacity} Seats
                              </span>
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3.5 h-3.5 text-slate-400" />
                                {isIntra
                                  ? `${bus.intraDistrictDetails?.originTown} → ${bus.intraDistrictDetails?.destinationTown} (${bus.intraDistrictDetails?.operatingDistrict})`
                                  : `${bus.interDistrictDetails?.origin?.city} → ${bus.interDistrictDetails?.destination?.city}`}
                              </span>
                            </div>

                            <div className="text-[11px] text-slate-400 flex flex-wrap gap-x-4">
                              <span>{bus.documents?.length || 0} Tracked Documents</span>
                              {bus.reviewedAt && (
                                <span>
                                  Approved on {new Date(bus.reviewedAt).toLocaleDateString()} by{" "}
                                  {bus.reviewerName || "Reviewer"}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setAcceptedBusModal(bus)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-all cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>View Full Bus Details</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            </div>
          )}
        </>
      )}

      {/* ── VIEW MODE 2: 1-MONTH DOCUMENT EXPIRY ALERTS ───────────────────── */}
      {viewMode === "expiry_alerts" && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>Documents Expiring Within 30 Days or Already Expired</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Last automated daily check:{" "}
                {expirySummary.lastAutomatedCheckAt
                  ? new Date(expirySummary.lastAutomatedCheckAt).toLocaleString()
                  : "Just now"}
              </p>
            </div>

            <button
              type="button"
              onClick={handleRunDailyCheck}
              disabled={runningDailyCheck}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-200 transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${runningDailyCheck ? "animate-spin" : ""}`} />
              <span>{runningDailyCheck ? "Checking..." : "Run Daily Check Now"}</span>
            </button>
          </div>

          {expiryAlerts.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800">All Tracked Documents Are Up to Date</h4>
              <p className="text-xs text-slate-500">
                No approved bus documents are expiring within the next 30 days.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {expiryAlerts.map((alert) => {
                const emailKey = `${alert.busId}_${alert.documentType}`;
                const isSending = sendingEmailKey === emailKey;
                const isExpired = alert.severity === "expired";

                return (
                  <div
                    key={alert._id}
                    className={`p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                      isExpired ? "bg-rose-50/40" : "bg-amber-50/30"
                    }`}
                  >
                    <div className="space-y-1.5 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-sm text-slate-900">
                          {alert.busNumber}
                        </span>
                        {alert.busName && (
                          <span className="text-xs text-slate-600">({alert.busName})</span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-800 border border-slate-200">
                          {alert.documentLabel}
                        </span>
                        {getDocExpiryBadge(alert.expiryDate)}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span>
                          Provider:{" "}
                          <strong>{alert.serviceProvider?.name || "Unknown"}</strong> (
                          {alert.serviceProvider?.email || "No email"})
                        </span>
                        {alert.companyName && <span>Company: {alert.companyName}</span>}
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          Expiry Date:{" "}
                          <strong>{new Date(alert.expiryDate).toLocaleDateString()}</strong>
                        </span>
                      </div>

                      {alert.lastExpiryReminderSentAt && (
                        <p className="text-[11px] text-indigo-600 font-medium">
                          Last reminder email sent:{" "}
                          {new Date(alert.lastExpiryReminderSentAt).toLocaleString()}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewDoc({
                            documentLabel: alert.documentLabel,
                            fileName: alert.fileName,
                            fileUrl: alert.fileUrl,
                            mimeType: alert.mimeType,
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 text-xs font-bold cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>

                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() =>
                          handleSendExpiryEmail(
                            alert.busId,
                            alert.documentType,
                            alert.busNumber,
                            alert.documentLabel
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer disabled:opacity-60"
                      >
                        {isSending ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Sending...</span>
                          </>
                        ) : (
                          <>
                            <Mail className="w-3.5 h-3.5" />
                            <span>Send Expiry Email</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── FULL COMPANY DETAILS MODAL (Opened from Top Summary Card "View Details") ── */}
      {isCompanyDetailModalOpen && activeCompanyGroup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
          onClick={() => setIsCompanyDetailModalOpen(false)}
        >
          <div
            className="relative w-full max-w-3xl my-8 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 pb-4 border-b border-slate-100 flex items-start justify-between">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    {activeCompanyGroup.companyName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Full Company Legal Profile, Authorised Representative & Documents
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCompanyDetailModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto text-xs">
              {activeCompanyGroup.company ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">Business Type</span>
                      <span className="font-bold text-slate-900">
                        {activeCompanyGroup.company.businessType}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">PAN Number</span>
                      <span className="font-mono font-bold text-slate-900">
                        {activeCompanyGroup.company.panNumber}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">GSTIN</span>
                      <span className="font-mono text-slate-900">
                        {activeCompanyGroup.company.gstin || "Not Registered"}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">Registration No.</span>
                      <span className="font-mono text-slate-900">
                        {activeCompanyGroup.company.registrationNumber || "N/A"}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">Year Established</span>
                      <span className="text-slate-900">
                        {activeCompanyGroup.company.yearOfEstablishment || "—"}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">Verification Status</span>
                      <span className="font-bold capitalize text-emerald-700">
                        {activeCompanyGroup.company.registrationStatus}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">Company Email</span>
                      <span className="text-slate-900">
                        {activeCompanyGroup.company.companyEmail}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">Company Phone</span>
                      <span className="text-slate-900">
                        {activeCompanyGroup.company.companyPhone}
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">District / State / PIN</span>
                      <span className="text-slate-900">
                        {activeCompanyGroup.company.district}, {activeCompanyGroup.company.state} -{" "}
                        {activeCompanyGroup.company.pinCode}
                      </span>
                    </div>
                    <div className="sm:col-span-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block text-[11px]">Registered Address</span>
                      <span className="text-slate-900">
                        {activeCompanyGroup.company.businessAddress}
                      </span>
                    </div>
                  </div>

                  {activeCompanyGroup.company.ownerInfo && (
                    <div className="space-y-2">
                      <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                        Authorised Representative
                      </h4>
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3">
                        <div>
                          <span className="text-slate-400 block text-[11px]">Name</span>
                          <span className="font-bold text-slate-900">
                            {activeCompanyGroup.company.ownerInfo.fullName}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Designation</span>
                          <span className="font-semibold text-orange-600">
                            {activeCompanyGroup.company.ownerInfo.designation}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Contact</span>
                          <span className="text-slate-800">
                            {activeCompanyGroup.company.ownerInfo.contactNumber}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-400 block text-[11px]">Email</span>
                          <span className="text-slate-800">
                            {activeCompanyGroup.company.ownerInfo.email}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeCompanyGroup.company.documents?.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                        Company Verification Documents (
                        {activeCompanyGroup.company.documents.length})
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {activeCompanyGroup.company.documents.map((doc, i) => (
                          <div
                            key={i}
                            className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">{doc.fileName}</p>
                              <p className="text-[10px] text-slate-400 capitalize">
                                {doc.documentType?.replace(/_/g, " ")}
                              </p>
                            </div>
                            <a
                              href={getUploadedFileUrl(doc.fileUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-orange-600 hover:text-orange-700 font-bold shrink-0"
                            >
                              <span>Open</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <p className="font-bold text-slate-900">
                    Service Provider: {activeCompanyGroup.provider?.name || "—"}
                  </p>
                  <p className="text-slate-600">
                    Email: {activeCompanyGroup.provider?.email || "—"}
                  </p>
                  <p className="text-slate-600">
                    Phone: {activeCompanyGroup.provider?.phone || "—"}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── ACCEPTED BUS FULL DETAILS MODAL (Opened from Bottom Accepted Buses List) ── */}
      {acceptedBusModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
          onClick={() => setAcceptedBusModal(null)}
        >
          <div
            className="relative w-full max-w-4xl my-8 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between p-6 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600 shrink-0">
                  <Bus className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-bold font-mono text-slate-900">
                      {acceptedBusModal.busNumber}
                    </h3>
                    {acceptedBusModal.busName && (
                      <span className="text-sm font-semibold text-slate-600">
                        — {acceptedBusModal.busName}
                      </span>
                    )}
                    {getStatusBadge("approved")}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Fleet Code: {acceptedBusModal.fleetCode || "N/A"} •{" "}
                    {acceptedBusModal.busMake} {acceptedBusModal.busModel} •{" "}
                    {acceptedBusModal.airConditioning} • {acceptedBusModal.totalCapacity} Seats •{" "}
                    Status: <strong className="capitalize">{acceptedBusModal.status || "active"}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAcceptedBusModal(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto text-xs">
              {/* Approval Lock Banner */}
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-3">
                <Lock className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-bold text-sm">Accepted & Tracked Vehicle</h4>
                  <p className="mt-0.5 text-xs text-emerald-700">
                    Approved by{" "}
                    <strong>
                      {acceptedBusModal.reviewerRole === "admin"
                        ? "Platform Administrator"
                        : "Platform Employee"}
                    </strong>{" "}
                    ({acceptedBusModal.reviewerName || "Staff"}) on{" "}
                    {new Date(
                      acceptedBusModal.reviewedAt || acceptedBusModal.updatedAt
                    ).toLocaleString()}
                    .
                  </p>
                </div>
              </div>

              {/* Vehicle Specs & Route / Stops */}
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Route, Stops & Operational Configuration
                  </h4>
                  {acceptedBusModal.serviceCategory === "intra_district" && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Intra-District (No Reservation Flow)
                    </span>
                  )}
                </div>

                {acceptedBusModal.serviceCategory === "intra_district" ? (
                  <div className="space-y-1 text-slate-700">
                    <p>
                      <strong>Route:</strong> {acceptedBusModal.intraDistrictDetails?.originTown} →{" "}
                      {acceptedBusModal.intraDistrictDetails?.destinationTown}
                    </p>
                    <p>
                      <strong>Operating District / State:</strong>{" "}
                      {acceptedBusModal.intraDistrictDetails?.operatingDistrict},{" "}
                      {acceptedBusModal.intraDistrictDetails?.operatingState} (
                      {acceptedBusModal.intraDistrictDetails?.serviceType})
                    </p>
                    {acceptedBusModal.intraDistrictDetails?.viaRoute && (
                      <p>
                        <strong>Via:</strong> {acceptedBusModal.intraDistrictDetails.viaRoute}
                      </p>
                    )}
                    {acceptedBusModal.intraDistrictDetails?.localStops?.length > 0 && (
                      <p>
                        <strong>Local Boarding Stops:</strong>{" "}
                        {acceptedBusModal.intraDistrictDetails.localStops.join(" • ")}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-1 text-slate-700">
                    <p>
                      <strong>Route:</strong>{" "}
                      {acceptedBusModal.interDistrictDetails?.origin?.city} (
                      {acceptedBusModal.interDistrictDetails?.origin?.state}) →{" "}
                      {acceptedBusModal.interDistrictDetails?.destination?.city} (
                      {acceptedBusModal.interDistrictDetails?.destination?.state})
                    </p>
                    <p>
                      <strong>Seating:</strong>{" "}
                      {acceptedBusModal.interDistrictDetails?.seatingType} (
                      {acceptedBusModal.interDistrictDetails?.seatingLayout})
                      {acceptedBusModal.interDistrictDetails?.estimatedDuration &&
                        ` • Est. ${acceptedBusModal.interDistrictDetails.estimatedDuration}`}
                    </p>
                    {acceptedBusModal.interDistrictDetails?.majorStops?.length > 0 && (
                      <p>
                        <strong>Major Boarding Points / Stops:</strong>{" "}
                        {acceptedBusModal.interDistrictDetails.majorStops.join(" → ")}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Tracked Compliance Documents */}
              <div className="space-y-2.5">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  Tracked Compliance Documents & Expiry Dates (
                  {acceptedBusModal.documents?.length || 0})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {(acceptedBusModal.documents || []).map((doc, idx) => {
                    const days = getDaysUntilExpiry(doc.expiryDate);
                    const isExpiringOrExpired = days !== null && days <= 30;
                    const emailKey = `${acceptedBusModal._id}_${doc.documentType}`;
                    const isSending = sendingEmailKey === emailKey;

                    return (
                      <div
                        key={idx}
                        className={`p-4 rounded-xl border bg-white space-y-2 ${
                          days !== null && days < 0
                            ? "border-rose-300 bg-rose-50/30"
                            : isExpiringOrExpired
                            ? "border-amber-300 bg-amber-50/30"
                            : "border-slate-200"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h5 className="font-bold text-slate-900 truncate">
                              {doc.documentLabel}
                            </h5>
                            <span className="text-[10px] text-slate-400 truncate block">
                              {doc.fileName} • {doc.fileSize}
                            </span>
                          </div>
                          {getDocExpiryBadge(doc.expiryDate)}
                        </div>

                        <div className="text-[11px] text-slate-600 flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          <span>
                            Expiry Date:{" "}
                            <strong>{new Date(doc.expiryDate).toLocaleDateString()}</strong>
                          </span>
                        </div>

                        {doc.lastExpiryReminderSentAt && (
                          <p className="text-[10px] text-indigo-600 font-medium">
                            Reminder sent: {new Date(doc.lastExpiryReminderSentAt).toLocaleString()}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="inline-flex items-center gap-1 text-orange-600 hover:text-orange-700 font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Preview</span>
                            </button>
                            <a
                              href={getUploadedFileUrl(doc.fileUrl)}
                              target="_blank"
                              rel="noreferrer"
                              className="text-slate-500 hover:text-slate-700"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>

                          {isExpiringOrExpired && (
                            <button
                              type="button"
                              disabled={isSending}
                              onClick={() =>
                                handleSendExpiryEmail(
                                  acceptedBusModal._id,
                                  doc.documentType,
                                  acceptedBusModal.busNumber,
                                  doc.documentLabel
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            >
                              {isSending ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Send className="w-3 h-3" />
                              )}
                              <span>{isSending ? "Sending..." : "Send Expiry Email"}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── INLINE DOCUMENT PREVIEW MODAL (IMAGE / PDF) ────────────────────── */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="relative w-full max-w-4xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-900">{previewDoc.documentLabel}</h4>
                <p className="text-xs text-slate-500">{previewDoc.fileName}</p>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={getUploadedFileUrl(previewDoc.fileUrl)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Open Original
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 p-4 overflow-auto flex items-center justify-center min-h-[60vh]">
              {previewDoc.mimeType === "application/pdf" ||
              previewDoc.fileUrl?.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  src={getUploadedFileUrl(previewDoc.fileUrl)}
                  title={previewDoc.fileName}
                  className="w-full h-[70vh] rounded-lg border border-slate-300 bg-white"
                />
              ) : (
                <img
                  src={getUploadedFileUrl(previewDoc.fileUrl)}
                  alt={previewDoc.fileName}
                  className="max-w-full max-h-[70vh] object-contain rounded-lg shadow"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── REVIEW CONFIRMATION MODAL (SINGLE OR MULTI-SELECT) ─────────────── */}
      {isActionModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setIsActionModalOpen(false)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${
                  actionType === "approved" ? "bg-emerald-600" : "bg-rose-600"
                }`}
              >
                {actionType === "approved" ? (
                  <Check className="w-5 h-5" />
                ) : (
                  <X className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {actionType === "approved"
                    ? `Accept ${actionTargetIds.length} Bus Registration Request(s)`
                    : `Reject ${actionTargetIds.length} Bus Registration Request(s)`}
                </h3>
                <p className="text-xs text-slate-500">
                  Company: <strong className="text-slate-900">{activeCompanyGroup?.companyName}</strong>
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {actionType === "approved"
                ? "Accepting officially registers the selected bus(es), moves them to the Accepted Buses List, and locks their compliance documents for 1-month expiry tracking."
                : "Please provide a clear rejection reason. This will be shown to the Service Provider."}
            </p>

            {actionType === "rejected" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Rejection Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Fitness certificate is expired or RC image is unreadable."
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500 resize-none"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Manual Email Message to Service Provider (Optional)
              </label>
              <textarea
                rows={3}
                placeholder="Write a personal note or instructions to include in the email sent to the Service Provider..."
                value={customEmailMessage}
                onChange={(e) => setCustomEmailMessage(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsActionModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSubmittingReview}
                onClick={handleSubmitReview}
                className={`px-5 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center gap-2 ${
                  actionType === "approved"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : "bg-rose-600 hover:bg-rose-700"
                } disabled:opacity-60`}
              >
                {isSubmittingReview && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isSubmittingReview ? "Processing..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MANUAL SEND EMAIL MESSAGE MODAL ───────────────────────────────── */}
      {emailTargetBus && (
        <div
          className="fixed inset-0 z-[65] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setEmailTargetBus(null)}
        >
          <div
            className="relative w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Send Email to Service Provider
                </h3>
                <p className="text-xs text-slate-500">
                  To:{" "}
                  <strong className="text-indigo-600">
                    {emailTargetBus.serviceProviderId?.email || "No email"}
                  </strong>{" "}
                  ({emailTargetBus.serviceProviderId?.name || "Service Provider"}) • Bus{" "}
                  <span className="font-mono font-bold">{emailTargetBus.busNumber}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailTargetBus(null)}
                className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={messageSubject}
                onChange={(e) => setMessageSubject(e.target.value)}
                placeholder="Subject regarding bus registration..."
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Message <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={5}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                placeholder="Write your manual message to the Service Provider..."
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEmailTargetBus(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSendingMessage}
                onClick={handleSendManualMessage}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer flex items-center gap-2 disabled:opacity-60"
              >
                {isSendingMessage ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Sending...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Email</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
