import { useState, useEffect } from "react";
import {
  Building2,
  ShieldCheck,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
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
  Lock,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  getCompanyRequestsApi,
  getCompanyRequestByIdApi,
  reviewCompanyRequestApi,
} from "../services/api";

export default function CompanyRequestsVerification({ isAdmin, isHR, user }) {
  const [requests, setRequests] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    pending: 0,
    under_review: 0,
    approved: 0,
    rejected: 0,
    resubmission_required: 0,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeStatusFilter, setActiveStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Modal / Detail Drawer State
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [actionType, setActionType] = useState(null); // 'approved' | 'rejected' | 'resubmission_required'
  const [remarksInput, setRemarksInput] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  const fetchRequests = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true);
      const params = {};
      if (activeStatusFilter !== "all") params.status = activeStatusFilter;
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const data = await getCompanyRequestsApi(params);
      if (data?.success) {
        setRequests(data.companies || []);
        if (data.stats) setStats(data.stats);
        if (showToast) toast.success("Company registration requests refreshed!");
      }
    } catch (err) {
      console.error("Failed to fetch company requests:", err);
      setRequests([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, [activeStatusFilter, searchQuery]);

  const handleOpenDetail = async (requestId) => {
    try {
      setLoadingDetail(true);
      const data = await getCompanyRequestByIdApi(requestId);
      if (data?.success && data.company) {
        setSelectedRequest(data.company);
      }
    } catch (err) {
      toast.error("Failed to load request details.");
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleOpenActionModal = (type) => {
    setActionType(type);
    setRemarksInput("");
    setIsActionModalOpen(true);
  };

  const handleSubmitReview = async () => {
    if (!selectedRequest || !actionType) return;

    if (["rejected", "resubmission_required"].includes(actionType) && !remarksInput.trim()) {
      toast.error("Please provide remarks / reason for this decision.");
      return;
    }

    try {
      setIsSubmittingReview(true);
      const payload = {
        decision: actionType,
        remarks: remarksInput.trim(),
      };

      const res = await reviewCompanyRequestApi(selectedRequest._id, payload);
      if (res?.success) {
        toast.success(
          actionType === "approved"
            ? `Company '${selectedRequest.companyName}' has been officially approved! Bus registration is now unlocked.`
            : actionType === "rejected"
            ? `Company '${selectedRequest.companyName}' registration rejected.`
            : `Corrections requested for '${selectedRequest.companyName}'. Returned to Service Provider.`,
          { icon: actionType === "approved" ? "🎉" : "📝" }
        );

        setIsActionModalOpen(false);
        setSelectedRequest(res.company);
        fetchRequests();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit review decision.");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Approved Partner
          </span>
        );
      case "pending":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 animate-pulse">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            Pending Verification
          </span>
        );
      case "under_review":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <RefreshCw className="w-3.5 h-3.5 text-blue-600 animate-spin" />
            Under Review
          </span>
        );
      case "resubmission_required":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200">
            <AlertCircle className="w-3.5 h-3.5 text-orange-600" />
            Corrections Requested
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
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
              <Building2 className="w-5 h-5 stroke-[2]" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Company Registration Requests & Partner Verification
              </h2>
              <p className="text-xs text-slate-500">
                Review submitted business partner onboarding applications. Approving a company grants the Service Provider permission to register fleet buses.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fetchRequests(true)}
            disabled={refreshing}
            className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
            title="Refresh Requests"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-orange-600" : ""}`} />
          </button>
        </div>
      </div>

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
        <div
          onClick={() => setActiveStatusFilter("all")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeStatusFilter === "all"
              ? "bg-orange-50/70 border-orange-200 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Total Requests</span>
            <Building2 className="w-4 h-4 text-orange-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-slate-900">{stats.total || requests.length}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">All applications</p>
        </div>

        <div
          onClick={() => setActiveStatusFilter("pending")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeStatusFilter === "pending"
              ? "bg-amber-50/70 border-amber-300 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-amber-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Pending</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-700">{stats.pending || 0}</span>
            {stats.pending > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 animate-pulse">
                Action Needed
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-400 mt-0.5">Awaiting review</p>
        </div>

        <div
          onClick={() => setActiveStatusFilter("approved")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeStatusFilter === "approved"
              ? "bg-emerald-50/70 border-emerald-300 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-emerald-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Approved Partners</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-700">{stats.approved || 0}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">Can register buses</p>
        </div>

        <div
          onClick={() => setActiveStatusFilter("resubmission_required")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeStatusFilter === "resubmission_required"
              ? "bg-orange-50/70 border-orange-300 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-orange-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Corrections</span>
            <AlertCircle className="w-4 h-4 text-orange-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-orange-700">{stats.resubmission_required || 0}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">With remarks</p>
        </div>

        <div
          onClick={() => setActiveStatusFilter("rejected")}
          className={`p-4 rounded-xl border cursor-pointer transition-all ${
            activeStatusFilter === "rejected"
              ? "bg-rose-50/70 border-rose-300 shadow-2xs"
              : "bg-white border-slate-200/80 hover:border-rose-200"
          }`}
        >
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Rejected</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-rose-700">{stats.rejected || 0}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">Not approved</p>
        </div>
      </div>

      {/* Search and Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search company name, PAN, owner, email, or district..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-orange-500"
          />
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>
            Logged in as: <strong>{isAdmin ? "Super Admin" : "Platform Staff (HR)"}</strong> (Authorized Reviewer)
          </span>
        </div>
      </div>

      {/* Requests Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Company Applications ({requests.length})
          </span>
          <span className="text-xs text-slate-400">
            Only ONE approval from Admin OR Platform Employee is required to approve
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-orange-600" />
            <p className="text-xs">Loading company registration requests...</p>
          </div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 border border-orange-100 text-orange-600 mx-auto flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No Company Requests Found</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              There are no company registration requests matching the selected filter.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 overflow-x-auto">
            {requests.map((item) => (
              <div
                key={item._id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 truncate">{item.companyName}</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {item.businessType}
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-slate-500">
                      PAN: {item.panNumber}
                    </span>
                    {getStatusBadge(item.registrationStatus)}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                      Owner: <strong className="text-slate-700">{item.ownerInfo?.fullName}</strong> ({item.ownerInfo?.designation})
                    </span>
                    <span className="flex items-center gap-1">
                      <Mail className="w-3.5 h-3.5 text-slate-400" />
                      {item.companyEmail}
                    </span>
                    <span className="flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {item.companyPhone}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {item.district}, {item.state}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 text-[11px] text-slate-400">
                    <span>Submitted: {new Date(item.submissionDate).toLocaleDateString()}</span>
                    <span>Documents: {item.documents?.length || 0} attached</span>
                    {item.reviewedBy && (
                      <span className="text-emerald-700 font-semibold">
                        Reviewed by: {item.reviewerRole === "admin" ? "Platform Admin" : "Platform Staff"} ({item.reviewerName || "Staff"})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(item._id)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-xs font-bold transition-all cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Review Application</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── DETAIL DRAWER / MODAL ────────────────────────────────────────── */}
      {selectedRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150 overflow-y-auto"
          onClick={() => setSelectedRequest(null)}
        >
          <div
            className="relative w-full max-w-4xl my-8 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden transform animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between p-6 pb-4 border-b border-slate-100">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                  <Building2 className="w-6 h-6 stroke-[1.8]" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg font-bold text-slate-900">{selectedRequest.companyName}</h3>
                    {getStatusBadge(selectedRequest.registrationStatus)}
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedRequest.businessType} • PAN: {selectedRequest.panNumber} • Established {selectedRequest.yearOfEstablishment}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedRequest(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto text-xs">
              {/* Approval Lock Notice (if already approved) */}
              {selectedRequest.registrationStatus === "approved" && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">Approved Business Partner</h4>
                    <p className="mt-0.5 text-xs text-emerald-700">
                      This company was verified and approved by{" "}
                      <strong>{selectedRequest.reviewerRole === "admin" ? "Platform Administrator" : "Platform Staff"}</strong> (
                      {selectedRequest.reviewerName || "Staff"}) on{" "}
                      {new Date(selectedRequest.reviewedAt || selectedRequest.lastUpdatedDate).toLocaleString()}. As per system rules, approved partnerships are locked from conflicting or duplicate reviews.
                    </p>
                  </div>
                </div>
              )}

              {/* Company Information Grid */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  Company Legal & Contact Profile
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block mb-0.5 text-[11px]">PAN Number</span>
                    <span className="font-mono font-bold text-slate-900">{selectedRequest.panNumber}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block mb-0.5 text-[11px]">Registration No.</span>
                    <span className="font-mono text-slate-900">
                      {selectedRequest.registrationNumber || "Not Applicable / Sole Proprietorship"}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block mb-0.5 text-[11px]">GSTIN</span>
                    <span className="font-mono text-slate-900">{selectedRequest.gstin || "Not Registered"}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block mb-0.5 text-[11px]">Official Email</span>
                    <span className="text-slate-900">{selectedRequest.companyEmail}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block mb-0.5 text-[11px]">Official Phone</span>
                    <span className="text-slate-900">{selectedRequest.companyPhone}</span>
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block mb-0.5 text-[11px]">Operating Location</span>
                    <span className="text-slate-900">
                      {selectedRequest.district}, {selectedRequest.state} - {selectedRequest.pinCode}
                    </span>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block mb-0.5 text-[11px]">Registered Address</span>
                    <span className="text-slate-900">{selectedRequest.businessAddress}</span>
                  </div>
                </div>
              </div>

              {/* Authorised Representative Information */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  Authorised Owner / Representative
                </h4>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <span className="text-slate-400 block text-[11px]">Full Name</span>
                    <span className="font-bold text-slate-900">{selectedRequest.ownerInfo?.fullName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Designation</span>
                    <span className="font-semibold text-orange-600">{selectedRequest.ownerInfo?.designation}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Contact Phone</span>
                    <span className="text-slate-800">{selectedRequest.ownerInfo?.contactNumber}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Email Address</span>
                    <span className="text-slate-800">{selectedRequest.ownerInfo?.email}</span>
                  </div>
                </div>
              </div>

              {/* Uploaded Documents Gallery */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Attached Verification Documents ({selectedRequest.documents?.length || 0})
                  </h4>
                  <span className="text-[11px] text-slate-400">Click to preview document in browser</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {selectedRequest.documents?.map((doc, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-2xs flex flex-col justify-between space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <FileText className="w-5 h-5 text-orange-600 shrink-0" />
                          <div className="min-w-0">
                            <h5 className="font-bold text-slate-900 truncate" title={doc.fileName}>
                              {doc.fileName}
                            </h5>
                            <span className="text-[10px] text-slate-400 capitalize block">
                              {doc.documentType.replace(/_/g, " ")}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                        <span className="text-slate-400">{doc.fileSize}</span>
                        <a
                          href={doc.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-orange-600 hover:text-orange-700 font-bold"
                        >
                          <span>Open File</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Previous Review History (if any) */}
              {selectedRequest.reviewHistory?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Review Decision History ({selectedRequest.reviewHistory.length})
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedRequest.reviewHistory.map((h, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 capitalize">
                            {h.reviewerRole === "admin" ? "Platform Administrator" : "Platform Staff (HR)"} • {h.reviewerName || "Reviewer"}
                          </span>
                          <span className="text-[10px] text-slate-400">{new Date(h.reviewedAt).toLocaleString()}</span>
                        </div>
                        <div className="mt-1 flex items-center gap-2">
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              h.decision === "approved"
                                ? "bg-emerald-100 text-emerald-800"
                                : h.decision === "rejected"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-orange-100 text-orange-800"
                            }`}
                          >
                            {h.decision.replace("_", " ")}
                          </span>
                          {h.remarks && <p className="text-slate-600 text-[11px]">Remarks: "{h.remarks}"</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer / Review Actions */}
            <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                Rule: A single approval by Admin OR Platform Employee permanently verifies the company.
              </span>

              {selectedRequest.registrationStatus === "approved" ? (
                <div className="flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  <span>Approved & Locked from Further Decision</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenActionModal("approved")}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve Company</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenActionModal("resubmission_required")}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-800 border border-orange-300 text-xs font-bold transition-all cursor-pointer"
                  >
                    <AlertCircle className="w-4 h-4" />
                    <span>Request Correction</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenActionModal("rejected")}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-all cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                    <span>Reject</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── ACTION CONFIRMATION / REMARKS MODAL ──────────────────────────── */}
      {isActionModalOpen && (
        <div
          className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setIsActionModalOpen(false)}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center text-white ${
                  actionType === "approved"
                    ? "bg-emerald-600"
                    : actionType === "rejected"
                    ? "bg-rose-600"
                    : "bg-orange-600"
                }`}
              >
                {actionType === "approved" ? (
                  <Check className="w-5 h-5" />
                ) : actionType === "rejected" ? (
                  <X className="w-5 h-5" />
                ) : (
                  <AlertCircle className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 capitalize">
                  {actionType === "approved"
                    ? "Approve Business Partner"
                    : actionType === "rejected"
                    ? "Reject Company Registration"
                    : "Request Registration Correction"}
                </h3>
                <p className="text-xs text-slate-500">
                  Target Company: <strong className="text-slate-900">{selectedRequest?.companyName}</strong>
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {actionType === "approved"
                ? "Approving this company will permanently unlock Bus Registration for the Service Provider. Only ONE approval is necessary."
                : actionType === "rejected"
                ? "Please explain the reason for rejection. This feedback will be presented to the Service Provider."
                : "Please describe what details or documents need correction. The Service Provider will be able to update and resubmit."}
            </p>

            {actionType !== "approved" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Reason / Remarks <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder={
                    actionType === "rejected"
                      ? "e.g. Invalid PAN card document or company name mismatch with certificate."
                      : "e.g. Please upload clear copy of address proof with current utility bill."
                  }
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500"
                />
              </div>
            )}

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
                className={`px-5 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer shadow-sm ${
                  actionType === "approved"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : actionType === "rejected"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-orange-600 hover:bg-orange-700"
                }`}
              >
                {isSubmittingReview ? "Processing..." : "Confirm Decision"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

