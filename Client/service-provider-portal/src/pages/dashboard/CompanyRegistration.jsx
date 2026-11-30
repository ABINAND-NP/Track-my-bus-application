import { useState, useEffect } from "react";
import {
  Building2,
  ShieldCheck,
  Clock,
  AlertCircle,
  CheckCircle2,
  XCircle,
  UploadCloud,
  FileText,
  FileCheck,
  Trash2,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  ArrowRight,
  UserCheck,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Lock,
  Sparkles,
  Info,
} from "lucide-react";
import {
  registerCompanyApi,
  getMyCompanyApi,
  updateAndResubmitCompanyApi,
  uploadCompanyDocumentApi,
} from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import toast from "react-hot-toast";

const DOCUMENT_CATEGORIES = [
  {
    type: "incorporation_certificate",
    label: "Business Registration / Incorporation Certificate",
    description: "Certificate of Incorporation, RoC, or Shop & Establishment License",
    required: true,
  },
  {
    type: "pan_card",
    label: "Company / Proprietor PAN Document",
    description: "Clear copy of Company PAN card or Proprietor PAN",
    required: true,
  },
  {
    type: "gst_certificate",
    label: "GST Registration Certificate",
    description: "GSTIN Certificate if registered under Goods and Services Tax",
    required: false,
  },
  {
    type: "address_proof",
    label: "Registered Business Address Proof",
    description: "Electricity bill, lease deed, telephone bill, or property tax receipt",
    required: true,
  },
  {
    type: "authorisation_letter",
    label: "Authorisation Letter / Board Resolution",
    description: "Power of Attorney or Board Resolution designating representative",
    required: false,
  },
  {
    type: "other",
    label: "Other Supporting Documents",
    description: "Fleet permits, RTO certifications, or trade endorsements",
    required: false,
  },
];

export default function CompanyRegistration() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadingDocType, setUploadingDocType] = useState(null);
  const [company, setCompany] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    companyName: "",
    businessType: "Private Limited",
    registrationNumber: "",
    panNumber: "",
    gstin: "",
    yearOfEstablishment: 2020,
    companyEmail: user?.email || "",
    companyPhone: user?.phone || "",
    businessAddress: "",
    state: "Kerala",
    district: "Kannur",
    pinCode: "",
    ownerInfo: {
      fullName: user?.name || "",
      designation: "Managing Director",
      contactNumber: user?.phone || "",
      email: user?.email || "",
    },
    documents: [],
  });

  // Fetch company details on mount
  const fetchCompanyDetails = async () => {
    try {
      setLoading(true);
      const res = await getMyCompanyApi();
      if (res.data?.success && res.data.company) {
        setCompany(res.data.company);
        // Pre-fill form in case of edit/resubmission
        setFormData({
          companyName: res.data.company.companyName || "",
          businessType: res.data.company.businessType || "Private Limited",
          registrationNumber: res.data.company.registrationNumber || "",
          panNumber: res.data.company.panNumber || "",
          gstin: res.data.company.gstin || "",
          yearOfEstablishment: res.data.company.yearOfEstablishment || 2020,
          companyEmail: res.data.company.companyEmail || "",
          companyPhone: res.data.company.companyPhone || "",
          businessAddress: res.data.company.businessAddress || "",
          state: res.data.company.state || "Kerala",
          district: res.data.company.district || "Kannur",
          pinCode: res.data.company.pinCode || "",
          ownerInfo: {
            fullName: res.data.company.ownerInfo?.fullName || "",
            designation: res.data.company.ownerInfo?.designation || "",
            contactNumber: res.data.company.ownerInfo?.contactNumber || "",
            email: res.data.company.ownerInfo?.email || "",
          },
          documents: res.data.company.documents || [],
        });
      } else {
        setCompany(null);
      }
    } catch (err) {
      console.error("Failed to load company registration:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCompanyDetails();
  }, []);

  // Handle local file selection and upload
  const handleFileUpload = async (e, docType) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      toast.error("File size exceeds 10MB limit. Please choose a smaller document.");
      return;
    }

    try {
      setUploadingDocType(docType);
      const reader = new FileReader();
      reader.readAsDataURL(file);

      reader.onload = async () => {
        try {
          const payload = {
            documentType: docType,
            fileName: file.name,
            fileData: reader.result,
            fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`,
            mimeType: file.type,
          };

          const uploadRes = await uploadCompanyDocumentApi(payload);
          if (uploadRes.data?.success && uploadRes.data.document) {
            const uploaded = uploadRes.data.document;
            // Update documents list (replace if already exists for this type, or append)
            setFormData((prev) => {
              const filtered = prev.documents.filter((d) => d.documentType !== docType);
              return { ...prev, documents: [...filtered, uploaded] };
            });
            toast.success(`Uploaded ${file.name} successfully!`);
          }
        } catch (err) {
          toast.error(err.response?.data?.message || "Failed to upload document file.");
        } finally {
          setUploadingDocType(null);
        }
      };
    } catch (err) {
      setUploadingDocType(null);
      toast.error("Failed to process file.");
    }
  };

  const handleRemoveDoc = (docType) => {
    setFormData((prev) => ({
      ...prev,
      documents: prev.documents.filter((d) => d.documentType !== docType),
    }));
    toast("Document removed", { icon: "🗑️" });
  };

  // Submit Handler
  const handleSubmit = async (e) => {
    e.preventDefault();

    // Validations
    if (!formData.companyName.trim()) {
      toast.error("Company name is required.");
      return;
    }
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(formData.panNumber.trim().toUpperCase())) {
      toast.error("Please enter a valid 10-character PAN number (e.g. ABCDE1234F).");
      return;
    }
    if (!/^[0-9]{6}$/.test(formData.pinCode.trim())) {
      toast.error("Please enter a valid 6-digit PIN code.");
      return;
    }
    if (formData.documents.length < 2) {
      toast.error("Please upload at least 2 business documents (Registration Certificate and PAN Card).");
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        panNumber: formData.panNumber.trim().toUpperCase(),
        gstin: formData.gstin ? formData.gstin.trim().toUpperCase() : null,
      };

      let res;
      if (isEditMode && company) {
        res = await updateAndResubmitCompanyApi(payload);
      } else {
        res = await registerCompanyApi(payload);
      }

      if (res.data?.success) {
        toast.success(
          isEditMode
            ? "Company registration updated & resubmitted for verification!"
            : "Company registration request submitted for Admin/Platform Employee review!",
          { icon: "🎉" }
        );
        setIsEditMode(false);
        fetchCompanyDetails();
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to submit company registration.";
      toast.error(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status) {
      case "approved":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            Approved Business Partner
          </span>
        );
      case "pending":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 animate-pulse">
            <Clock className="w-4 h-4 text-amber-400" />
            Awaiting Verification
          </span>
        );
      case "under_review":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
            <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin" />
            Under Active Review
          </span>
        );
      case "resubmission_required":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-500/20 text-orange-300 border border-orange-500/40">
            <AlertCircle className="w-4 h-4 text-orange-400" />
            Corrections Required
          </span>
        );
      case "rejected":
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-500/20 text-rose-300 border border-rose-500/40">
            <XCircle className="w-4 h-4 text-rose-400" />
            Registration Rejected
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-slate-800 text-slate-300">
            Not Submitted
          </span>
        );
    }
  };

  if (loading) {
    return (
      <div className="p-16 text-center text-slate-400">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-emerald-400" />
        <p className="text-sm">Loading company registration details...</p>
      </div>
    );
  }

  // ── VIEW 1: Company already registered (Status & Overview) ─────────────────
  if (company && !isEditMode) {
    const isApproved = company.registrationStatus === "approved";
    const canResubmit = ["rejected", "resubmission_required"].includes(company.registrationStatus);

    return (
      <div className="space-y-8">
        {/* Top Header Card */}
        <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 shadow-xl relative overflow-hidden">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
            <div>
              <div className="flex items-center gap-3 mb-3">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Business Partner Identity
                </span>
                {getStatusBadge(company.registrationStatus)}
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                {company.companyName}
              </h2>
              <p className="text-xs text-slate-300 mt-1 max-w-xl">
                {isApproved
                  ? "Your company is officially verified and approved by TrackMyBus. You have full access to register buses and dispatch fleets."
                  : company.registrationStatus === "pending"
                  ? "Your company registration has been submitted and is currently awaiting verification by either Platform Admin or Platform Employee."
                  : company.registrationStatus === "resubmission_required"
                  ? "Reviewers have requested corrections on your registration. Please review remarks and resubmit below."
                  : company.registrationStatus === "rejected"
                  ? "Your company registration was not approved. Please see the rejection feedback and update your documents."
                  : "Company verification is under process."}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {canResubmit && (
                <button
                  type="button"
                  onClick={() => setIsEditMode(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Update Details & Resubmit</span>
                </button>
              )}

              <button
                type="button"
                onClick={fetchCompanyDetails}
                className="p-2.5 rounded-xl border border-slate-800 hover:border-slate-700 bg-slate-950/80 text-slate-400 hover:text-white transition-colors cursor-pointer"
                title="Refresh Status"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Remarks Banner (If Rejected or Correction Requested) */}
        {company.rejectionReason && (
          <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-200 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-rose-400">
              <XCircle className="w-5 h-5 shrink-0" />
              <span>Rejection Reason:</span>
            </div>
            <p className="text-xs text-rose-200 pl-7">{company.rejectionReason}</p>
          </div>
        )}

        {company.correctionRemarks && (
          <div className="p-5 rounded-2xl bg-orange-500/10 border border-orange-500/30 text-orange-200 space-y-2">
            <div className="flex items-center gap-2 text-sm font-bold text-orange-400">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>Correction Remarks from Reviewer:</span>
            </div>
            <p className="text-xs text-orange-200 pl-7">{company.correctionRemarks}</p>
          </div>
        )}

        {/* Main Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Section A: Company Information Summary */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-800">
              <Building2 className="w-5 h-5 text-emerald-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Company Information
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-850">
                <span className="text-slate-400 block mb-1">Company Legal Name</span>
                <span className="font-bold text-white text-sm">{company.companyName}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-855">
                <span className="text-slate-400 block mb-1">Business Structure</span>
                <span className="font-bold text-cyan-400">{company.businessType}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-855">
                <span className="text-slate-400 block mb-1">Company PAN Number</span>
                <span className="font-mono font-bold text-white">{company.panNumber}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-855">
                <span className="text-slate-400 block mb-1">Registration / CIN / LLPIN</span>
                <span className="font-mono text-slate-300">
                  {company.registrationNumber || "Not Applicable / Sole Proprietorship"}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-855">
                <span className="text-slate-400 block mb-1">GSTIN</span>
                <span className="font-mono text-slate-300">{company.gstin || "Not Registered"}</span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-855">
                <span className="text-slate-400 block mb-1">Year of Establishment</span>
                <span className="font-bold text-white">{company.yearOfEstablishment}</span>
              </div>

              <div className="sm:col-span-2 p-3.5 rounded-xl bg-slate-950/70 border border-slate-855">
                <span className="text-slate-400 block mb-1">Registered Address</span>
                <span className="text-slate-200">
                  {company.businessAddress}, {company.district}, {company.state} - {company.pinCode}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-855 flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-400" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Official Email</span>
                  <span className="text-slate-200">{company.companyEmail}</span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-855 flex items-center gap-2">
                <Phone className="w-4 h-4 text-slate-400" />
                <div>
                  <span className="text-slate-400 block text-[11px]">Contact Phone</span>
                  <span className="text-slate-200">{company.companyPhone}</span>
                </div>
              </div>
            </div>

            {/* Authorised Representative */}
            <div className="pt-4 border-t border-slate-800">
              <div className="flex items-center gap-2 mb-3">
                <UserCheck className="w-4 h-4 text-cyan-400" />
                <h4 className="text-xs font-bold text-white uppercase tracking-wider">
                  Authorised Representative
                </h4>
              </div>

              <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div>
                  <h5 className="font-bold text-white">{company.ownerInfo?.fullName}</h5>
                  <p className="text-cyan-400 text-[11px]">{company.ownerInfo?.designation}</p>
                </div>
                <div className="text-slate-300 space-y-0.5 text-left sm:text-right">
                  <p>{company.ownerInfo?.contactNumber}</p>
                  <p className="text-slate-400">{company.ownerInfo?.email}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Section B: Verification Status & Review Log */}
          <div className="space-y-6">
            <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Verification Audit</span>
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-2 border-b border-slate-850">
                  <span className="text-slate-400">Submission Date</span>
                  <span className="text-white font-medium">
                    {new Date(company.submissionDate).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex justify-between py-2 border-b border-slate-850">
                  <span className="text-slate-400">Last Updated</span>
                  <span className="text-white font-medium">
                    {new Date(company.lastUpdatedDate).toLocaleDateString()}
                  </span>
                </div>

                <div className="flex justify-between py-2 border-b border-slate-850">
                  <span className="text-slate-400">Review Status</span>
                  {getStatusBadge(company.registrationStatus)}
                </div>

                {company.reviewedBy && (
                  <div className="py-2 space-y-1">
                    <span className="text-slate-400 block">Verified By</span>
                    <span className="text-emerald-400 font-semibold block">
                      {company.reviewerRole === "admin" ? "Platform Administrator" : "Platform Staff (HR)"}
                      {company.reviewerName ? ` • ${company.reviewerName}` : ""}
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      {company.reviewedAt ? new Date(company.reviewedAt).toLocaleString() : ""}
                    </span>
                  </div>
                )}
              </div>

              {/* Bus Registration unlock notice */}
              <div
                className={`p-3.5 rounded-xl border text-xs ${
                  isApproved
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                <div className="flex items-center gap-2 font-bold mb-1">
                  {isApproved ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  ) : (
                    <Lock className="w-4 h-4 text-slate-500" />
                  )}
                  <span>Bus Registration Gate</span>
                </div>
                <p className="text-[11px]">
                  {isApproved
                    ? "UNLOCKED: You can now register multiple buses under this approved company."
                    : "LOCKED: Bus registration is locked until your company registration is approved by Platform Admin or Platform Employee."}
                </p>
              </div>
            </div>

            {/* Review History Logs (If any) */}
            {company.reviewHistory?.length > 0 && (
              <div className="p-5 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Review History ({company.reviewHistory.length})
                </h4>
                <div className="space-y-2.5 max-h-56 overflow-y-auto">
                  {company.reviewHistory.map((h, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-950 border border-slate-850 text-xs">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-white capitalize">
                          {h.reviewerRole === "admin" ? "Platform Admin" : "Platform Employee"}
                        </span>
                        <span
                          className={`text-[10px] font-bold px-1.5 py-0.2 rounded uppercase ${
                            h.decision === "approved"
                              ? "bg-emerald-500/20 text-emerald-400"
                              : h.decision === "rejected"
                              ? "bg-rose-500/20 text-rose-400"
                              : "bg-orange-500/20 text-orange-400"
                          }`}
                        >
                          {h.decision.replace("_", " ")}
                        </span>
                      </div>
                      {h.remarks && <p className="text-slate-300 text-[11px] mb-1">"{h.remarks}"</p>}
                      <span className="text-[10px] text-slate-500">
                        {new Date(h.reviewedAt).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Uploaded Documents List */}
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
              <FileCheck className="w-5 h-5 text-cyan-400" />
              <span>Submitted Verification Documents ({company.documents?.length || 0})</span>
            </h3>
            <span className="text-xs text-slate-400">Stored on TrackMyBus secure storage</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {company.documents?.map((doc, idx) => (
              <div
                key={idx}
                className="p-4 rounded-xl bg-slate-950 border border-slate-850 flex flex-col justify-between space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-white truncate max-w-[160px]" title={doc.fileName}>
                        {doc.fileName}
                      </h5>
                      <span className="text-[10px] text-slate-400 capitalize block">
                        {doc.documentType.replace(/_/g, " ")}
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-mono text-slate-500">{doc.fileSize}</span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-850 text-xs">
                  <span className="text-[10px] text-slate-500">
                    {new Date(doc.uploadedAt).toLocaleDateString()}
                  </span>
                  <a
                    href={doc.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300"
                  >
                    <span>View File</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ── VIEW 2: Company Registration Form (Initial or Resubmission Mode) ───────
  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-slate-900 via-slate-850 to-slate-900 border border-slate-800 shadow-xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold mb-3 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
              <Building2 className="w-3.5 h-3.5" />
              {isEditMode ? "Update & Resubmit Company" : "Business Partner Onboarding"}
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              {isEditMode ? "Update Company Information & Documents" : "Company & Business Partner Registration"}
            </h2>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              Register your transport agency or bus operating company to become a verified business partner on
              TrackMyBus. Once approved by Platform Admin or Platform Employee, your company can register and operate
              fleets.
            </p>
          </div>

          {isEditMode && (
            <button
              type="button"
              onClick={() => setIsEditMode(false)}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-300 bg-slate-800 hover:bg-slate-750 border border-slate-700 cursor-pointer"
            >
              Cancel Update
            </button>
          )}
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-8">
        {/* SECTION A: Company Information */}
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
                <Building2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  A. Company Information
                </h3>
                <p className="text-xs text-slate-400">Official legal entity details</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-emerald-400 uppercase bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
              Step 1 of 3
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Company Name */}
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Company Legal Name <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Malabar Tourist Bus Services Pvt Ltd"
                value={formData.companyName}
                onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Business Type */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Business Type <span className="text-emerald-400">*</span>
              </label>
              <select
                value={formData.businessType}
                onChange={(e) => setFormData({ ...formData, businessType: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
              >
                <option value="Sole Proprietorship">Sole Proprietorship</option>
                <option value="Partnership">Partnership</option>
                <option value="Private Limited">Private Limited</option>
                <option value="Public Limited">Public Limited</option>
                <option value="LLP">LLP</option>
                <option value="Other">Other</option>
              </select>
            </div>

            {/* Registration Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Company Registration No. (CIN / LLPIN)
              </label>
              <input
                type="text"
                placeholder={
                  formData.businessType === "Sole Proprietorship"
                    ? "Optional for Sole Proprietorship"
                    : "e.g. U60200KL2020PTC061234"
                }
                value={formData.registrationNumber}
                onChange={(e) => setFormData({ ...formData, registrationNumber: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* PAN Number */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Company / Proprietor PAN <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                required
                maxLength={10}
                placeholder="ABCDE1234F"
                value={formData.panNumber}
                onChange={(e) => setFormData({ ...formData, panNumber: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono uppercase text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* GSTIN */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                GSTIN (Where Applicable)
              </label>
              <input
                type="text"
                maxLength={15}
                placeholder="32AAAAA0000A1Z5"
                value={formData.gstin}
                onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono uppercase text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Year of Establishment */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Year of Establishment <span className="text-emerald-400">*</span>
              </label>
              <input
                type="number"
                min={1920}
                max={new Date().getFullYear()}
                required
                value={formData.yearOfEstablishment}
                onChange={(e) => setFormData({ ...formData, yearOfEstablishment: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Company Email */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Company Email <span className="text-emerald-400">*</span>
              </label>
              <input
                type="email"
                required
                value={formData.companyEmail}
                onChange={(e) => setFormData({ ...formData, companyEmail: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Company Phone */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Company Phone <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="+91 9876543210"
                value={formData.companyPhone}
                onChange={(e) => setFormData({ ...formData, companyPhone: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* Business Address */}
            <div className="sm:col-span-2 lg:col-span-3">
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Registered Office Address <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="Door No, Street Name, Commercial Complex, Landmark"
                value={formData.businessAddress}
                onChange={(e) => setFormData({ ...formData, businessAddress: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* State */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                State <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.state}
                onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* District */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                District <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                required
                value={formData.district}
                onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
              />
            </div>

            {/* PIN Code */}
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                PIN Code <span className="text-emerald-400">*</span>
              </label>
              <input
                type="text"
                maxLength={6}
                required
                placeholder="670001"
                value={formData.pinCode}
                onChange={(e) => setFormData({ ...formData, pinCode: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* SECTION B: Owner / Authorised Representative Information */}
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/10 text-cyan-400 flex items-center justify-center">
                <UserCheck className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  B. Owner / Authorised Representative Information
                </h3>
                <p className="text-xs text-slate-400">Individual authorized to manage fleets and staff</p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-cyan-400 uppercase bg-cyan-500/10 px-2 py-0.5 rounded border border-cyan-500/20">
              Step 2 of 3
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Full Name <span className="text-cyan-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Rajesh Kumar"
                value={formData.ownerInfo.fullName}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    ownerInfo: { ...formData.ownerInfo, fullName: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Designation <span className="text-cyan-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Managing Director / Partner"
                value={formData.ownerInfo.designation}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    ownerInfo: { ...formData.ownerInfo, designation: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Contact Number <span className="text-cyan-400">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="+91 9876543210"
                value={formData.ownerInfo.contactNumber}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    ownerInfo: { ...formData.ownerInfo, contactNumber: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                Email Address <span className="text-cyan-400">*</span>
              </label>
              <input
                type="email"
                required
                value={formData.ownerInfo.email}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    ownerInfo: { ...formData.ownerInfo, email: e.target.value },
                  })
                }
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-500"
              />
            </div>
          </div>
        </div>

        {/* SECTION C: Document Upload */}
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center">
                <UploadCloud className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                  C. Document Upload
                </h3>
                <p className="text-xs text-slate-400">
                  Upload PDF, JPEG, or PNG copies (Min 2 documents required: Registration & PAN)
                </p>
              </div>
            </div>
            <span className="text-[10px] font-bold text-amber-400 uppercase bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20">
              Step 3 of 3
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {DOCUMENT_CATEGORIES.map((cat) => {
              const uploadedDoc = formData.documents.find((d) => d.documentType === cat.type);
              const isUploadingThis = uploadingDocType === cat.type;

              return (
                <div
                  key={cat.type}
                  className={`p-4 rounded-xl border transition-all flex flex-col justify-between space-y-3 ${
                    uploadedDoc
                      ? "bg-slate-950 border-emerald-500/40 ring-1 ring-emerald-500/20"
                      : cat.required
                      ? "bg-slate-950/80 border-slate-800 hover:border-slate-700"
                      : "bg-slate-950/40 border-slate-850 hover:border-slate-800"
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                        <span>{cat.label}</span>
                        {cat.required && <span className="text-emerald-400">*</span>}
                      </h4>
                      {uploadedDoc && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{cat.description}</p>
                  </div>

                  {uploadedDoc ? (
                    <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 truncate max-w-[170px]">
                        <FileText className="w-4 h-4 text-emerald-400 shrink-0" />
                        <span className="truncate text-white text-[11px] font-medium" title={uploadedDoc.fileName}>
                          {uploadedDoc.fileName}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDoc(cat.type)}
                        className="p-1 rounded text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                        title="Remove file"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <div>
                      <label className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed border-slate-700 hover:border-emerald-500/50 bg-slate-900/60 hover:bg-slate-900 text-slate-300 hover:text-white text-xs font-semibold cursor-pointer transition-all">
                        {isUploadingThis ? (
                          <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                        ) : (
                          <UploadCloud className="w-4 h-4 text-slate-400" />
                        )}
                        <span>{isUploadingThis ? "Uploading..." : "Choose File (PDF/Image)"}</span>
                        <input
                          type="file"
                          accept=".pdf,.png,.jpg,.jpeg"
                          className="hidden"
                          onChange={(e) => handleFileUpload(e, cat.type)}
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Submit Action Card */}
        <div className="p-6 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Info className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>
              By submitting, you certify that all information and uploaded certificates are legitimate under transit authority regulations.
            </span>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-8 py-3 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 text-xs font-extrabold shadow-lg shadow-emerald-500/20 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
          >
            {isSubmitting ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Submitting for Verification...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>{isEditMode ? "Resubmit Company Application" : "Submit Company for Verification"}</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

