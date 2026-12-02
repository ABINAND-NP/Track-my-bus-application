import { useState, useEffect } from "react";
import {
  Building2,
  ShieldCheck,
  Search,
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
  X,
  Check,
  RefreshCw,
  Eye,
  Sparkles,
  Send,
  Loader2,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  getCompanyRequestsApi,
  getCompanyRequestByIdApi,
  reviewCompanyRequestApi,
  sendEmailToApplicantApi,
  getUploadedFileUrl,
} from "../services/api";

export default function CompanyRequestsVerification({ isAdmin, isHR, user, onQueueUpdated }) {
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
  const [searchQuery, setSearchQuery] = useState("");

  // Detail modal
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Review action modal
  const [isActionModalOpen, setIsActionModalOpen] = useState(false);
  const [actionType, setActionType] = useState(null); // 'approved' | 'rejected' | 'resubmission_required'
  const [remarksInput, setRemarksInput] = useState("");
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Send email modal
  const [isSendEmailModalOpen, setIsSendEmailModalOpen] = useState(false);
  const [emailSubject, setEmailSubject] = useState("");
  const [emailMessage, setEmailMessage] = useState("");
  const [isSendingEmail, setIsSendingEmail] = useState(false);

  // ── Fetch requests (Only companies waiting for approval) ───────────────────
  const fetchRequests = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true);
      const params = { status: "waiting" };
      if (searchQuery.trim()) params.search = searchQuery.trim();

      const data = await getCompanyRequestsApi(params);
      if (data?.success) {
        const waitingOnly = (data.companies || []).filter((c) =>
          ["pending", "under_review"].includes(c.registrationStatus)
        );
        setRequests(waitingOnly);
        if (data.stats) setStats(data.stats);
        if (showToast) toast.success("Pending company applications refreshed!");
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
  }, [searchQuery]);

  // ── Open detail ───────────────────────────────────────────────────────────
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

  // ── Review action ─────────────────────────────────────────────────────────
  const handleOpenActionModal = (type) => {
    setActionType(type);
    setRemarksInput("");
    setIsActionModalOpen(true);
  };

  const handleSubmitReview = async () => {
    if (!selectedRequest || !actionType) return;

    if (["rejected", "resubmission_required"].includes(actionType) && !remarksInput.trim()) {
      toast.error("Please provide a reason / remarks for this decision.");
      return;
    }

    try {
      setIsSubmittingReview(true);
      const res = await reviewCompanyRequestApi(selectedRequest._id, {
        decision: actionType,
        remarks: remarksInput.trim(),
      });

      if (res?.success) {
        const icon = actionType === "approved" ? "✅" : actionType === "rejected" ? "❌" : "📝";
        toast.success(
          actionType === "approved"
            ? `Company '${selectedRequest.companyName}' approved! Approval email sent to applicant.`
            : actionType === "rejected"
            ? `Company '${selectedRequest.companyName}' rejected. Rejection email sent.`
            : `Corrections requested for '${selectedRequest.companyName}'.`,
          { icon }
        );
        setIsActionModalOpen(false);
        setSelectedRequest(null);
        await fetchRequests();
        if (typeof onQueueUpdated === "function") {
          onQueueUpdated();
        }
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to submit review decision.");
    } finally {
      setIsSubmittingReview(false);
    }
  };

  // ── Send direct email ─────────────────────────────────────────────────────
  const handleOpenSendEmail = () => {
    setEmailSubject("");
    setEmailMessage("");
    setIsSendEmailModalOpen(true);
  };

  const handleSendEmail = async () => {
    if (!emailSubject.trim()) {
      toast.error("Please enter an email subject.");
      return;
    }
    if (!emailMessage.trim()) {
      toast.error("Please enter the message body.");
      return;
    }

    try {
      setIsSendingEmail(true);
      const res = await sendEmailToApplicantApi(selectedRequest._id, {
        subject: emailSubject.trim(),
        message: emailMessage.trim(),
      });

      if (res?.success) {
        toast.success(`Email sent successfully to ${selectedRequest.ownerId?.email || "applicant"}! 📧`);
        setIsSendEmailModalOpen(false);
        setEmailSubject("");
        setEmailMessage("");
      } else {
        toast.error(res?.message || "Failed to send email.");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send email. Check SMTP configuration.");
    } finally {
      setIsSendingEmail(false);
    }
  };

  // ── Status badge ──────────────────────────────────────────────────────────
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
        return <span className="px-2 py-0.5 rounded text-xs bg-slate-100 text-slate-600">{status}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
            <Building2 className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Company Registration Requests
            </h2>
            <p className="text-xs text-slate-500">
              Review, approve, reject, or message Service Provider applications. Approving activates their account and sends an email.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fetchRequests(true)}
          disabled={refreshing}
          className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-orange-600" : ""}`} />
        </button>
      </div>

      {/* ── Metric Cards (Informational — Queue shows Waiting for Approval only) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl border bg-amber-50/70 border-amber-300 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
            <span>Waiting for Approval</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-700">
              {(stats.pending || 0) + (stats.under_review || 0)}
            </span>
            {(stats.pending || 0) + (stats.under_review || 0) > 0 && (
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 animate-pulse">
                Action Needed
              </span>
            )}
          </div>
        </div>

        <div className="p-4 rounded-xl border bg-white border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Approved Companies</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-emerald-700">{stats.approved || 0}</div>
        </div>

        <div className="p-4 rounded-xl border bg-white border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Corrections Requested</span>
            <AlertCircle className="w-4 h-4 text-orange-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-orange-700">
            {stats.resubmission_required || 0}
          </div>
        </div>

        <div className="p-4 rounded-xl border bg-white border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
            <span>Rejected</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 text-2xl font-black text-rose-700">{stats.rejected || 0}</div>
        </div>
      </div>

      {/* ── Search + Role Bar ────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search company name, PAN, owner, email, district..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-orange-500"
          />
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>
            Logged in as: <strong>{isAdmin ? "Super Admin" : "Platform Staff (HR)"}</strong>
          </span>
        </div>
      </div>

      {/* ── Requests Table ───────────────────────────────────────────────────── */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Applications Waiting for Approval ({requests.length})
          </span>
          <span className="text-xs text-slate-400">
            Approved companies move to the Approved Companies directory
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-orange-600" />
            <p className="text-xs">Loading pending company applications...</p>
          </div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No Pending Applications</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              All company applications have been reviewed. View verified partners under Approved Companies in the sidebar.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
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
                    <span className="font-mono text-[10px] font-semibold text-slate-500">PAN: {item.panNumber}</span>
                    {getStatusBadge(item.registrationStatus)}
                  </div>

                  {/* Personal details (Step 1) */}
                  {item.ownerId && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <UserCheck className="w-3.5 h-3.5 text-blue-400" />
                        <strong className="text-slate-700">{item.ownerId.name}</strong>
                      </span>
                      <span className="flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-slate-400" />
                        {item.ownerId.email}
                      </span>
                      {item.ownerId.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-slate-400" />
                          {item.ownerId.phone}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Company contact details */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {item.district}, {item.state}
                    </span>
                    <span>Submitted: {new Date(item.submissionDate).toLocaleDateString()}</span>
                    <span>Docs: {item.documents?.length || 0}</span>
                    {item.reviewedBy && (
                      <span className="text-emerald-700 font-semibold">
                        Reviewed by: {item.reviewerName || "Staff"}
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
                    <span>Review</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── DETAIL MODAL ──────────────────────────────────────────────────────── */}
      {selectedRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto"
          onClick={() => setSelectedRequest(null)}
        >
          <div
            className="relative w-full max-w-4xl my-8 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden"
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
                    {selectedRequest.businessType} • PAN: {selectedRequest.panNumber} • Est.{" "}
                    {selectedRequest.yearOfEstablishment}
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
            <div className="p-6 space-y-6 max-h-[70vh] overflow-y-auto text-xs">
              {/* Approved lock notice */}
              {selectedRequest.registrationStatus === "approved" && (
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">Approved Business Partner</h4>
                    <p className="mt-0.5 text-xs text-emerald-700">
                      Verified by{" "}
                      <strong>
                        {selectedRequest.reviewerRole === "admin" ? "Platform Administrator" : "Platform Staff"}
                      </strong>{" "}
                      ({selectedRequest.reviewerName || "Staff"}) on{" "}
                      {new Date(selectedRequest.reviewedAt || selectedRequest.lastUpdatedDate).toLocaleString()}.
                      An approval email was sent to the applicant.
                    </p>
                  </div>
                </div>
              )}

              {/* Rejection notice */}
              {selectedRequest.registrationStatus === "rejected" && selectedRequest.rejectionReason && (
                <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-3">
                  <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-sm">Rejected — Reason</h4>
                    <p className="mt-0.5 text-xs text-rose-700">{selectedRequest.rejectionReason}</p>
                  </div>
                </div>
              )}

              {/* ── Step 1: Account Owner Details ─────────────────────────── */}
              {selectedRequest.ownerId && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-2">
                    <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                    Applicant Account Details (Step 1)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                      <span className="text-blue-500 block mb-0.5 text-[11px]">Full Name</span>
                      <span className="font-bold text-slate-900">{selectedRequest.ownerId.name}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                      <span className="text-blue-500 block mb-0.5 text-[11px]">Email Address</span>
                      <span className="text-slate-900">{selectedRequest.ownerId.email}</span>
                    </div>
                    <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                      <span className="text-blue-500 block mb-0.5 text-[11px]">Phone</span>
                      <span className="text-slate-900">{selectedRequest.ownerId.phone || "—"}</span>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Step 2: Company Details ───────────────────────────────── */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 text-orange-500" />
                  Company Details (Step 2)
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    { label: "PAN Number", value: selectedRequest.panNumber, mono: true },
                    { label: "GSTIN", value: selectedRequest.gstin || "Not Registered", mono: true },
                    { label: "Registration No.", value: selectedRequest.registrationNumber || "N/A" },
                    { label: "Company Email", value: selectedRequest.companyEmail },
                    { label: "Company Phone", value: selectedRequest.companyPhone },
                    { label: "Location", value: `${selectedRequest.district}, ${selectedRequest.state} - ${selectedRequest.pinCode}` },
                  ].map(({ label, value, mono }) => (
                    <div key={label} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="text-slate-400 block mb-0.5 text-[11px]">{label}</span>
                      <span className={`text-slate-900 ${mono ? "font-mono font-bold" : ""}`}>{value}</span>
                    </div>
                  ))}
                  <div className="sm:col-span-2 lg:col-span-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-slate-400 block mb-0.5 text-[11px]">Registered Address</span>
                    <span className="text-slate-900">{selectedRequest.businessAddress}</span>
                  </div>
                </div>
              </div>

              {/* Authorised Representative */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  Authorised Representative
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
                    <span className="text-slate-400 block text-[11px]">Contact</span>
                    <span className="text-slate-800">{selectedRequest.ownerInfo?.contactNumber}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[11px]">Email</span>
                    <span className="text-slate-800">{selectedRequest.ownerInfo?.email}</span>
                  </div>
                </div>
              </div>

              {/* Documents */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                  Verification Documents ({selectedRequest.documents?.length || 0})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {selectedRequest.documents?.map((doc, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl border border-slate-200 bg-white shadow-2xs flex flex-col justify-between space-y-2">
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
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-[11px]">
                        <span className="text-slate-400">{doc.fileSize}</span>
                        <a
                          href={getUploadedFileUrl(doc.fileUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-orange-600 hover:text-orange-700 font-bold"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Review history */}
              {selectedRequest.reviewHistory?.length > 0 && (
                <div className="space-y-2">
                  <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                    Review History ({selectedRequest.reviewHistory.length})
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {selectedRequest.reviewHistory.map((h, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800">
                            {h.reviewerRole === "admin" ? "Admin" : "Platform Staff"} • {h.reviewerName || "Reviewer"}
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
                          {h.remarks && <p className="text-slate-600 text-[11px]">"{h.remarks}"</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer — Actions */}
            <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs text-slate-500">
                One approval permanently verifies the company and activates the account.
              </span>

              <div className="flex flex-wrap items-center gap-2">
                {/* Send Message button — always visible */}
                <button
                  type="button"
                  onClick={handleOpenSendEmail}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-all cursor-pointer"
                >
                  <Mail className="w-4 h-4" />
                  <span>Send Message</span>
                </button>

                {selectedRequest.registrationStatus === "approved" ? (
                  <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1.5 rounded-xl border border-emerald-300">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Approved & Locked</span>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleOpenActionModal("approved")}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      Accept Request
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenActionModal("resubmission_required")}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-orange-100 hover:bg-orange-200 text-orange-800 border border-orange-300 text-xs font-bold transition-all cursor-pointer"
                    >
                      <AlertCircle className="w-4 h-4" />
                      Request Correction
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenActionModal("rejected")}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-all cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                      Reject
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── REVIEW ACTION MODAL ─────────────────────────────────────────────── */}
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
                  actionType === "approved" ? "bg-emerald-600" : actionType === "rejected" ? "bg-rose-600" : "bg-orange-600"
                }`}
              >
                {actionType === "approved" ? <Check className="w-5 h-5" /> : actionType === "rejected" ? <X className="w-5 h-5" /> : <AlertCircle className="w-5 h-5" />}
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {actionType === "approved"
                    ? "Accept Request"
                    : actionType === "rejected"
                    ? "Reject Application"
                    : "Request Correction"}
                </h3>
                <p className="text-xs text-slate-500">
                  Company: <strong className="text-slate-900">{selectedRequest?.companyName}</strong>
                </p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {actionType === "approved"
                ? "Accepting will activate the Service Provider's account and send them an Approval Email. This action is permanent."
                : actionType === "rejected"
                ? "Please explain the reason. A Rejection Email with this reason will be sent to the applicant."
                : "Describe what needs correction. The applicant will be notified and can resubmit."}
            </p>

            {actionType !== "approved" && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                  Reason / Remarks <span className="text-red-500">*</span>
                </label>
                <textarea
                  rows={3}
                  placeholder={
                    actionType === "rejected"
                      ? "e.g. Document quality unclear, PAN mismatch with registration certificate."
                      : "e.g. Please upload a clear, recent utility bill for address proof."
                  }
                  value={remarksInput}
                  onChange={(e) => setRemarksInput(e.target.value)}
                  className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 focus:outline-none focus:border-orange-500 resize-none"
                />
              </div>
            )}

            {actionType === "approved" && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs flex items-start gap-2">
                <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
                <span>An <strong>Approval Email</strong> will be automatically sent to the applicant's registered email address via Nodemailer.</span>
              </div>
            )}

            {actionType === "rejected" && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
                <Mail className="w-4 h-4 shrink-0 mt-0.5" />
                <span>A <strong>Rejection Email</strong> containing your reason will be sent to the applicant automatically.</span>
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
                className={`px-5 py-2 rounded-xl text-white text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center gap-2 ${
                  actionType === "approved"
                    ? "bg-emerald-600 hover:bg-emerald-700"
                    : actionType === "rejected"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-orange-600 hover:bg-orange-700"
                } disabled:opacity-60`}
              >
                {isSubmittingReview && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isSubmittingReview ? "Processing..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── SEND EMAIL MODAL ───────────────────────────────────────────────────── */}
      {isSendEmailModalOpen && selectedRequest && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
          onClick={() => setIsSendEmailModalOpen(false)}
        >
          <div
            className="relative w-full max-w-lg bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center text-indigo-600">
                <Mail className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Send Direct Message</h3>
                <p className="text-xs text-slate-500">
                  To: <strong className="text-indigo-600">{selectedRequest.ownerId?.email || selectedRequest.companyEmail}</strong>
                  {" "}<span className="text-slate-400">({selectedRequest.ownerId?.name || selectedRequest.companyName})</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSendEmailModalOpen(false)}
                className="ml-auto p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs flex items-start gap-2">
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                Use this to ask questions, request missing info, or give guidance before making a decision.
                The email will appear from the TrackMyBus Platform.
              </span>
            </div>

            {/* Subject */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                placeholder="e.g. Additional Information Required for Your Application"
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {/* Message */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">
                Message <span className="text-red-500">*</span>
              </label>
              <textarea
                rows={5}
                placeholder="Write your message here. Be clear and professional."
                value={emailMessage}
                onChange={(e) => setEmailMessage(e.target.value)}
                className="w-full p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900 focus:outline-none focus:border-indigo-500 resize-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsSendEmailModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSendingEmail}
                onClick={handleSendEmail}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all cursor-pointer shadow-sm flex items-center gap-2 disabled:opacity-60"
              >
                {isSendingEmail ? (
                  <><Loader2 className="w-3.5 h-3.5 animate-spin" />Sending…</>
                ) : (
                  <><Send className="w-3.5 h-3.5" />Send Email</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
