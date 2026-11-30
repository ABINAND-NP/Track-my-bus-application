import { useState } from "react";
import {
  X,
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Phone,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Bus,
  Sparkles,
  Building2,
  FileText,
  MapPin,
  CheckCircle2,
  Loader2,
  Clock,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import api from "../services/api";

// ── Helper to convert file to base64 ───────────────────────────────────────
const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result);
    reader.onerror = (err) => reject(err);
  });

// ── Step Indicator ────────────────────────────────────────────────────────────
function StepIndicator({ currentStep }) {
  const steps = [
    { label: "Account Details", icon: User },
    { label: "Company Registration", icon: Building2 },
  ];
  return (
    <div className="flex items-center justify-center gap-0 mb-6">
      {steps.map((step, idx) => {
        const StepIcon = step.icon;
        const stepNum = idx + 1;
        const isActive = currentStep === stepNum;
        const isDone = currentStep > stepNum;
        return (
          <div key={stepNum} className="flex items-center">
            <div className="flex flex-col items-center">
              <div
                className={`w-9 h-9 rounded-full flex items-center justify-center transition-all duration-300 ${
                  isDone
                    ? "bg-emerald-500 text-white"
                    : isActive
                    ? "bg-gradient-to-tr from-emerald-500 to-teal-400 text-white shadow-lg shadow-emerald-500/30"
                    : "bg-slate-800 text-slate-500 border border-slate-700"
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <StepIcon className="w-4 h-4" />
                )}
              </div>
              <span
                className={`text-[10px] mt-1 font-semibold tracking-wide ${
                  isActive ? "text-emerald-400" : isDone ? "text-emerald-500" : "text-slate-500"
                }`}
              >
                {step.label}
              </span>
            </div>
            {idx < steps.length - 1 && (
              <div
                className={`w-16 h-0.5 mx-2 mb-4 transition-all duration-300 ${
                  currentStep > stepNum ? "bg-emerald-500" : "bg-slate-700"
                }`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Input Field component ─────────────────────────────────────────────────────
function Field({ label, required, children }) {
  return (
    <div>
      <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
        {label} {required && <span className="text-emerald-400">*</span>}
      </label>
      {children}
    </div>
  );
}

const inputClass =
  "w-full bg-slate-800/80 border border-slate-700 text-slate-100 rounded-xl px-4 py-2.5 text-sm placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/60 transition-all";

// ── BUSINESS TYPES ────────────────────────────────────────────────────────────
const BUSINESS_TYPES = [
  "Sole Proprietorship",
  "Partnership",
  "Private Limited",
  "Public Limited",
  "LLP",
  "Other",
];

const DOCUMENT_TYPES = [
  { value: "incorporation_certificate", label: "Incorporation / Registration Certificate" },
  { value: "pan_card", label: "PAN Card" },
  { value: "gst_certificate", label: "GST Certificate" },
  { value: "address_proof", label: "Address Proof" },
  { value: "authorisation_letter", label: "Authorisation Letter" },
  { value: "other", label: "Other" },
];

// ─────────────────────────────────────────────────────────────────────────────
export default function RegisterModal({ isOpen, onClose, onSwitchToLogin }) {
  const [step, setStep] = useState(1);
  const [errorMsg, setErrorMsg] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  // Step 1 — Account Details
  const [account, setAccount] = useState({ name: "", email: "", password: "", phone: "" });

  // Step 2 — Company Details
  const [company, setCompany] = useState({
    companyName: "",
    businessType: "",
    registrationNumber: "",
    panNumber: "",
    gstin: "",
    yearOfEstablishment: "",
    companyEmail: "",
    companyPhone: "",
    businessAddress: "",
    state: "",
    district: "",
    pinCode: "",
    ownerFullName: "",
    ownerDesignation: "",
    ownerContact: "",
    ownerEmail: "",
  });
  const [documents, setDocuments] = useState([
    { docType: "incorporation_certificate", file: null },
    { docType: "pan_card", file: null },
  ]);
  const [uploadingDocs, setUploadingDocs] = useState(false);

  // Temp token from step 1 registration (to authenticate step 2 call)
  const [tempToken, setTempToken] = useState(null);

  if (!isOpen) return null;

  const clearError = () => setErrorMsg("");

  // ── STEP 1: validate & register account ────────────────────────────────────
  const handleStep1Next = async (e) => {
    e.preventDefault();
    clearError();

    const { name, email, password, phone } = account;
    if (!name.trim() || !email.trim() || !password.trim()) {
      setErrorMsg("Please fill in your name, email, and password.");
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setErrorMsg("Please enter a valid email address.");
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (phone && !/^[6-9]\d{9}$/.test(phone.trim())) {
      setErrorMsg("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await api.post("/auth/provider/register", {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim(),
      });

      if (res.data?.success) {
        if (res.data.token) setTempToken(res.data.token);
        
        // Auto-fill Step 2 owner & contact details if not filled yet
        setCompany((prev) => ({
          ...prev,
          ownerFullName: prev.ownerFullName || name.trim(),
          ownerEmail: prev.ownerEmail || email.trim().toLowerCase(),
          ownerContact: prev.ownerContact || phone.trim(),
          companyEmail: prev.companyEmail || email.trim().toLowerCase(),
          companyPhone: prev.companyPhone || phone.trim(),
        }));

        setStep(2);
        toast.success("Account details saved! Now complete company registration.");
      } else {
        setErrorMsg(res.data?.message || "Registration failed. Please try again.");
      }
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Failed to save account details. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  // ── STEP 2: validate, upload docs, submit company ──────────────────────────
  const handleStep2Submit = async (e) => {
    e.preventDefault();
    clearError();

    const {
      companyName,
      businessType,
      panNumber,
      yearOfEstablishment,
      companyEmail,
      companyPhone,
      businessAddress,
      state,
      district,
      pinCode,
      ownerFullName,
      ownerDesignation,
      ownerContact,
      ownerEmail,
    } = company;

    // Validation
    if (!companyName.trim()) return setErrorMsg("Company name is required.");
    if (!businessType) return setErrorMsg("Please select a business type.");
    if (!panNumber.trim()) return setErrorMsg("PAN number is required.");
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNumber.trim().toUpperCase())) {
      return setErrorMsg("Invalid PAN format. Must be 10 characters e.g. ABCDE1234F.");
    }
    if (!yearOfEstablishment) return setErrorMsg("Year of establishment is required.");
    if (!companyEmail.trim() || !companyPhone.trim() || !businessAddress.trim()) {
      return setErrorMsg("Company email, phone, and address are required.");
    }
    if (!state.trim() || !district.trim() || !pinCode.trim()) {
      return setErrorMsg("State, district, and PIN code are required.");
    }
    if (!/^[0-9]{6}$/.test(pinCode.trim())) return setErrorMsg("PIN code must be exactly 6 digits.");
    if (!ownerFullName.trim() || !ownerDesignation.trim() || !ownerContact.trim() || !ownerEmail.trim()) {
      return setErrorMsg("All authorised representative fields are required.");
    }

    const validDocs = documents.filter((d) => d.file);
    if (validDocs.length < 2) {
      return setErrorMsg("Please upload at least 2 documents (Registration Certificate & PAN Card).");
    }

    setUploadingDocs(true);
    setIsLoading(true);
    try {
      // Upload documents first
      const uploadedDocs = [];
      for (const docEntry of validDocs) {
        const base64 = await toBase64(docEntry.file);
        const uploadRes = await api.post(
          "/company/upload-document",
          {
            documentType: docEntry.docType,
            fileName: docEntry.file.name,
            fileData: base64,
            fileSize: `${(docEntry.file.size / 1024 / 1024).toFixed(2)} MB`,
            mimeType: docEntry.file.type,
          },
          tempToken ? { headers: { Authorization: `Bearer ${tempToken}` } } : {}
        );
        if (uploadRes.data?.success && uploadRes.data?.document) {
          uploadedDocs.push(uploadRes.data.document);
        }
      }

      setUploadingDocs(false);

      // Submit company registration
      const companyPayload = {
        companyName: companyName.trim(),
        businessType,
        registrationNumber: company.registrationNumber.trim() || null,
        panNumber: panNumber.trim().toUpperCase(),
        gstin: company.gstin.trim().toUpperCase() || null,
        yearOfEstablishment: Number(yearOfEstablishment),
        companyEmail: companyEmail.trim().toLowerCase(),
        companyPhone: companyPhone.trim(),
        businessAddress: businessAddress.trim(),
        state: state.trim(),
        district: district.trim(),
        pinCode: pinCode.trim(),
        ownerInfo: {
          fullName: ownerFullName.trim(),
          designation: ownerDesignation.trim(),
          contactNumber: ownerContact.trim(),
          email: ownerEmail.trim().toLowerCase(),
        },
        documents: uploadedDocs,
      };

      const compRes = await api.post(
        "/company/register",
        companyPayload,
        tempToken ? { headers: { Authorization: `Bearer ${tempToken}` } } : {}
      );

      if (compRes.data?.success) {
        toast.success("Application submitted successfully!");
        setIsSubmitted(true);
      } else {
        setErrorMsg(compRes.data?.message || "Failed to submit company registration.");
      }
    } catch (err) {
      setUploadingDocs(false);
      setErrorMsg(err.response?.data?.message || "Failed to submit application. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const addDocumentSlot = () => {
    if (documents.length < 5) {
      setDocuments((prev) => [...prev, { docType: "other", file: null }]);
    }
  };

  const removeDocumentSlot = (idx) => {
    setDocuments((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateDoc = (idx, key, value) => {
    setDocuments((prev) => prev.map((d, i) => (i === idx ? { ...d, [key]: value } : d)));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={onClose} />

      {/* Modal */}
      <div className="relative w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 sm:p-8 z-10 my-6">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* ── SUCCESS / PENDING CONFIRMATION VIEW ── */}
        {isSubmitted ? (
          <div className="text-center py-6 px-2 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center shadow-lg shadow-emerald-500/10">
              <Clock className="w-8 h-8 text-emerald-400 animate-pulse" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-xs font-semibold text-amber-400">
                <ShieldCheck className="w-3.5 h-3.5" />
                Application Pending Verification
              </div>
              <h3 className="text-2xl font-bold text-white tracking-tight">
                Application Successfully Submitted!
              </h3>
              <p className="text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                Thank you, <strong className="text-white">{account.name}</strong>! Your Service Provider account and company registration for{" "}
                <strong className="text-emerald-400">{company.companyName}</strong> are now awaiting review by our administration team.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 text-left space-y-2 max-w-md mx-auto text-xs text-slate-400">
              <div className="flex items-center gap-2 text-slate-300 font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>What happens next:</span>
              </div>
              <ul className="list-disc list-inside space-y-1 text-slate-400 pl-2">
                <li>Platform admin or employee reviews your business documents.</li>
                <li>You will receive an official approval email upon acceptance.</li>
                <li>Once approved, you can log in to TrackMyBus Edge and register buses.</li>
              </ul>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center max-w-sm mx-auto">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToLogin();
                }}
                className="w-full py-3 px-5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-white font-semibold text-sm shadow-lg shadow-emerald-500/20 hover:opacity-90 transition"
              >
                Go to Sign In
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center gap-3 mb-5">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-md shadow-emerald-500/20">
                <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center">
                  <Bus className="w-6 h-6 text-emerald-400" />
                </div>
              </div>
              <div>
                <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-semibold text-emerald-400 uppercase tracking-wider mb-1">
                  <Sparkles className="w-3 h-3" />
                  Service Provider Portal
                </div>
                <h3 className="text-xl font-bold text-white tracking-tight">
                  {step === 1 ? "Create Provider Account" : "Company Registration"}
                </h3>
                <p className="text-xs text-slate-400">
                  {step === 1
                    ? "Step 1 of 2 — Account Details"
                    : "Step 2 of 2 — Company & Business Info"}
                </p>
              </div>
            </div>

            {/* Step Indicator */}
            <StepIndicator currentStep={step} />

            {/* Error Message */}
            {errorMsg && (
              <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* ── STEP 1 ── */}
            {step === 1 && (
              <form onSubmit={handleStep1Next} className="space-y-4">
                <Field label="Full Name / Operator Name" required>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      placeholder="e.g. Rajan Enterprises"
                      value={account.name}
                      onChange={(e) => {
                        setAccount((p) => ({ ...p, name: e.target.value }));
                        clearError();
                      }}
                      className={`${inputClass} pl-10`}
                      autoFocus
                    />
                  </div>
                </Field>

                <Field label="Email Address" required>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="email"
                      placeholder="you@example.com"
                      value={account.email}
                      onChange={(e) => {
                        setAccount((p) => ({ ...p, email: e.target.value }));
                        clearError();
                      }}
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </Field>

                <Field label="Password" required>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Min. 8 characters"
                      value={account.password}
                      onChange={(e) => {
                        setAccount((p) => ({ ...p, password: e.target.value }));
                        clearError();
                      }}
                      className={`${inputClass} pl-10 pr-10`}
                    />
                    <button
                      type="button"
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                      onClick={() => setShowPassword((v) => !v)}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">Must be at least 8 characters</p>
                </Field>

                <Field label="Phone Number">
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="tel"
                      placeholder="10-digit mobile number"
                      value={account.phone}
                      onChange={(e) => {
                        setAccount((p) => ({ ...p, phone: e.target.value }));
                        clearError();
                      }}
                      className={`${inputClass} pl-10`}
                    />
                  </div>
                </Field>

                <div className="pt-2 flex flex-col gap-3">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-white font-semibold text-sm shadow-lg shadow-emerald-500/20 hover:opacity-90 transition disabled:opacity-60 cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Saving…
                      </>
                    ) : (
                      <>
                        Next: Company Registration <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  <p className="text-center text-xs text-slate-400">
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={onSwitchToLogin}
                      className="text-emerald-400 hover:text-emerald-300 font-semibold transition-colors cursor-pointer"
                    >
                      Log in
                    </button>
                  </p>
                </div>
              </form>
            )}

            {/* ── STEP 2 ── */}
            {step === 2 && (
              <form onSubmit={handleStep2Submit} className="space-y-5 max-h-[65vh] overflow-y-auto pr-1 custom-scroll">
                {/* Company Info */}
                <div className="bg-slate-800/50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-emerald-400" />
                    Company Information
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2">
                      <Field label="Company Name" required>
                        <input
                          type="text"
                          placeholder="e.g. Rajan Transport Co."
                          value={company.companyName}
                          onChange={(e) => {
                            setCompany((p) => ({ ...p, companyName: e.target.value }));
                            clearError();
                          }}
                          className={inputClass}
                        />
                      </Field>
                    </div>
                    <Field label="Business Type" required>
                      <select
                        value={company.businessType}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, businessType: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      >
                        <option value="">Select…</option>
                        {BUSINESS_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </Field>
                    <Field label="Year of Establishment" required>
                      <input
                        type="number"
                        placeholder="e.g. 2010"
                        min="1900"
                        max={new Date().getFullYear()}
                        value={company.yearOfEstablishment}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, yearOfEstablishment: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="PAN Number" required>
                      <input
                        type="text"
                        placeholder="ABCDE1234F"
                        maxLength={10}
                        value={company.panNumber}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, panNumber: e.target.value.toUpperCase() }));
                          clearError();
                        }}
                        className={`${inputClass} uppercase`}
                      />
                    </Field>
                    <Field label="GSTIN">
                      <input
                        type="text"
                        placeholder="22AAAAA0000A1Z5"
                        value={company.gstin}
                        onChange={(e) => setCompany((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
                        className={`${inputClass} uppercase`}
                      />
                    </Field>
                    <div className="col-span-2">
                      <Field label="Registration / CIN Number">
                        <input
                          type="text"
                          placeholder="Optional for Sole Proprietorship"
                          value={company.registrationNumber}
                          onChange={(e) => setCompany((p) => ({ ...p, registrationNumber: e.target.value }))}
                          className={inputClass}
                        />
                      </Field>
                    </div>
                  </div>
                </div>

                {/* Contact & Address */}
                <div className="bg-slate-800/50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-emerald-400" />
                    Contact & Office Address
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Company Email" required>
                      <input
                        type="email"
                        placeholder="office@company.com"
                        value={company.companyEmail}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, companyEmail: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Company Phone" required>
                      <input
                        type="tel"
                        placeholder="Office phone number"
                        value={company.companyPhone}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, companyPhone: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <div className="col-span-2">
                      <Field label="Registered Business Address" required>
                        <textarea
                          placeholder="Full office address"
                          rows={2}
                          value={company.businessAddress}
                          onChange={(e) => {
                            setCompany((p) => ({ ...p, businessAddress: e.target.value }));
                            clearError();
                          }}
                          className={`${inputClass} resize-none`}
                        />
                      </Field>
                    </div>
                    <Field label="State" required>
                      <input
                        type="text"
                        placeholder="e.g. Tamil Nadu"
                        value={company.state}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, state: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="District" required>
                      <input
                        type="text"
                        placeholder="e.g. Coimbatore"
                        value={company.district}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, district: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="PIN Code" required>
                      <input
                        type="text"
                        placeholder="6-digit PIN"
                        maxLength={6}
                        value={company.pinCode}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, pinCode: e.target.value.replace(/\D/g, "") }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </div>

                {/* Authorised Representative */}
                <div className="bg-slate-800/50 rounded-xl p-4 space-y-4">
                  <h4 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <User className="w-4 h-4 text-emerald-400" />
                    Authorised Representative
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Full Name" required>
                      <input
                        type="text"
                        placeholder="Representative name"
                        value={company.ownerFullName}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, ownerFullName: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Designation" required>
                      <input
                        type="text"
                        placeholder="e.g. Director, Proprietor"
                        value={company.ownerDesignation}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, ownerDesignation: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Contact Number" required>
                      <input
                        type="tel"
                        placeholder="Mobile / Office"
                        value={company.ownerContact}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, ownerContact: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Email" required>
                      <input
                        type="email"
                        placeholder="rep@company.com"
                        value={company.ownerEmail}
                        onChange={(e) => {
                          setCompany((p) => ({ ...p, ownerEmail: e.target.value }));
                          clearError();
                        }}
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </div>

                {/* Documents */}
                <div className="bg-slate-800/50 rounded-xl p-4 space-y-3">
                  <h4 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-emerald-400" />
                    Verification Documents
                    <span className="text-xs font-normal text-slate-400">(min. 2 required: Registration Certificate & PAN Card)</span>
                  </h4>
                  {documents.map((doc, idx) => (
                    <div key={idx} className="flex items-start gap-2">
                      <div className="flex-1 space-y-2">
                        <select
                          value={doc.docType}
                          onChange={(e) => updateDoc(idx, "docType", e.target.value)}
                          className={`${inputClass} text-xs`}
                        >
                          {DOCUMENT_TYPES.map((dt) => (
                            <option key={dt.value} value={dt.value}>
                              {dt.label}
                            </option>
                          ))}
                        </select>
                        <input
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png"
                          onChange={(e) => updateDoc(idx, "file", e.target.files[0] || null)}
                          className="w-full text-xs text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-500/20 file:text-emerald-400 hover:file:bg-emerald-500/30 cursor-pointer"
                        />
                      </div>
                      {idx >= 2 && (
                        <button
                          type="button"
                          onClick={() => removeDocumentSlot(idx)}
                          className="p-2 text-slate-500 hover:text-rose-400 transition-colors mt-1 cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                  {documents.length < 5 && (
                    <button
                      type="button"
                      onClick={addDocumentSlot}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold transition-colors cursor-pointer"
                    >
                      + Add another document
                    </button>
                  )}
                </div>

                {/* Actions */}
                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      clearError();
                    }}
                    disabled={isLoading}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 text-slate-300 hover:bg-slate-700 font-semibold text-sm transition disabled:opacity-60 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Back
                  </button>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 text-white font-semibold text-sm shadow-lg shadow-emerald-500/20 hover:opacity-90 transition disabled:opacity-60 cursor-pointer"
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />{" "}
                        {uploadingDocs ? "Uploading documents…" : "Submitting application…"}
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Submit Application
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  );
}
