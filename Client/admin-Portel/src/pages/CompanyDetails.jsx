import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  Building2,
  Bus,
  ArrowLeft,
  CheckCircle2,
  Mail,
  Phone,
  MapPin,
  UserCheck,
  FileText,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Calendar,
} from "lucide-react";
import toast from "react-hot-toast";
import { getCompanyRequestByIdApi, getUploadedFileUrl } from "../services/api";

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString();
};

const busRouteLabel = (bus) => {
  if (bus.serviceCategory === "intra_district") {
    const d = bus.intraDistrictDetails || {};
    const from = d.originTown || d.operatingDistrict || "Origin";
    const to = d.destinationTown || "Destination";
    return `${from} → ${to}`;
  }
  const d = bus.interDistrictDetails || {};
  const from = d.origin?.city || d.origin?.district || "Origin";
  const to = d.destination?.city || d.destination?.district || "Destination";
  return `${from} → ${to}`;
};

export default function CompanyDetails() {
  const { companyId } = useParams();
  const navigate = useNavigate();
  const [company, setCompany] = useState(null);
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);

  const goBack = () => {
    navigate("/dashboard", { state: { activeNav: "approved-companies" } });
  };

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        setLoading(true);
        const data = await getCompanyRequestByIdApi(companyId);
        if (cancelled) return;
        if (data?.success && data.company) {
          setCompany(data.company);
          setBuses(data.registeredBuses || []);
        } else {
          toast.error("Company not found.");
          setCompany(null);
        }
      } catch {
        if (!cancelled) {
          toast.error("Failed to load company details.");
          setCompany(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [companyId]);

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans antialiased">
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200/90">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={goBack}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-orange-700 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Approved Companies
          </button>
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Bus className="w-4 h-4 text-orange-600" />
            <span className="font-bold text-slate-900">TrackMyBus</span>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-16 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-orange-600" />
            <p className="text-xs">Loading company details...</p>
          </div>
        ) : !company ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <h2 className="text-sm font-bold text-slate-800">Company unavailable</h2>
            <button
              type="button"
              onClick={goBack}
              className="text-xs font-bold text-orange-700 cursor-pointer"
            >
              Return to approved companies
            </button>
          </div>
        ) : (
          <>
            <section className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
                    <Building2 className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-xl font-bold text-slate-900">{company.companyName}</h1>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approved Partner
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {company.businessType} • PAN {company.panNumber} • Est. {company.yearOfEstablishment}
                    </p>
                  </div>
                </div>
                <div className="text-xs text-slate-500 sm:text-right">
                  <p>
                    Approved{" "}
                    <span className="font-semibold text-slate-800">{formatDate(company.reviewedAt)}</span>
                  </p>
                  <p className="mt-0.5">
                    by {company.reviewerName || "Staff"}
                    {company.reviewerRole
                      ? ` (${company.reviewerRole === "admin" ? "Admin" : "Platform HR"})`
                      : ""}
                  </p>
                </div>
              </div>
            </section>

            {company.ownerId && (
              <section className="space-y-2">
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                  Account owner
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { label: "Full name", value: company.ownerId.name },
                    { label: "Email", value: company.ownerId.email },
                    { label: "Phone", value: company.ownerId.phone || "—" },
                  ].map((field) => (
                    <div key={field.label} className="p-4 rounded-xl bg-white border border-slate-200">
                      <span className="text-[11px] text-slate-400 block mb-0.5">{field.label}</span>
                      <span className="text-sm font-semibold text-slate-900">{field.value}</span>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-2">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-orange-500" />
                Company details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {[
                  { label: "Registration number", value: company.registrationNumber || "N/A" },
                  { label: "GSTIN", value: company.gstin || "Not registered" },
                  { label: "Company email", value: company.companyEmail },
                  { label: "Company phone", value: company.companyPhone },
                  { label: "District", value: company.district },
                  { label: "State / PIN", value: `${company.state} - ${company.pinCode}` },
                  { label: "Submitted", value: formatDate(company.submissionDate) },
                  { label: "Last updated", value: formatDate(company.lastUpdatedDate) },
                  { label: "Status", value: company.registrationStatus?.replace(/_/g, " ") },
                ].map((field) => (
                  <div key={field.label} className="p-4 rounded-xl bg-white border border-slate-200">
                    <span className="text-[11px] text-slate-400 block mb-0.5">{field.label}</span>
                    <span className="text-sm font-semibold text-slate-900 capitalize">{field.value}</span>
                  </div>
                ))}
                <div className="sm:col-span-2 lg:col-span-3 p-4 rounded-xl bg-white border border-slate-200">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1 mb-0.5">
                    <MapPin className="w-3 h-3" /> Registered address
                  </span>
                  <span className="text-sm font-semibold text-slate-900">{company.businessAddress}</span>
                </div>
              </div>
            </section>

            <section className="space-y-2">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Authorised representative
              </h2>
              <div className="p-4 rounded-xl bg-white border border-slate-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-sm">
                <div>
                  <span className="text-[11px] text-slate-400 block">Name</span>
                  <span className="font-semibold">{company.ownerInfo?.fullName || "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Designation</span>
                  <span className="font-semibold text-orange-700">{company.ownerInfo?.designation || "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Phone className="w-3 h-3" /> Contact
                  </span>
                  <span className="font-semibold">{company.ownerInfo?.contactNumber || "—"}</span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    <Mail className="w-3 h-3" /> Email
                  </span>
                  <span className="font-semibold break-all">{company.ownerInfo?.email || "—"}</span>
                </div>
              </div>
            </section>

            <section className="space-y-2">
              <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                Verification documents ({company.documents?.length || 0})
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {(company.documents || []).map((doc) => (
                  <div
                    key={doc._id || doc.fileUrl}
                    className="p-4 rounded-xl bg-white border border-slate-200 flex flex-col gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className="w-5 h-5 text-orange-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{doc.fileName}</p>
                        <p className="text-[11px] text-slate-400 capitalize">
                          {doc.documentType?.replace(/_/g, " ")}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px] pt-2 border-t border-slate-100">
                      <span className="text-slate-400">{doc.fileSize || doc.verificationStatus}</span>
                      <a
                        href={getUploadedFileUrl(doc.fileUrl)}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-orange-600 font-bold"
                      >
                        Open <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {company.reviewHistory?.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Review history
                </h2>
                <div className="space-y-2">
                  {company.reviewHistory.map((entry) => (
                    <div
                      key={entry._id || `${entry.reviewedAt}-${entry.decision}`}
                      className="p-4 rounded-xl bg-white border border-slate-200 text-sm"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-semibold text-slate-900">
                          {entry.reviewerName || "Reviewer"} •{" "}
                          {entry.reviewerRole === "admin" ? "Admin" : "Platform staff"}
                        </span>
                        <span className="text-[11px] text-slate-400">{formatDate(entry.reviewedAt)}</span>
                      </div>
                      <p className="text-xs text-emerald-700 font-semibold mt-1 capitalize">
                        {entry.decision?.replace(/_/g, " ")}
                      </p>
                      {entry.remarks && <p className="text-xs text-slate-600 mt-1">{entry.remarks}</p>}
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                  <Bus className="w-3.5 h-3.5 text-orange-600" />
                  Registered buses ({buses.length})
                </h2>
              </div>

              {buses.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
                  <Bus className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-800">No registered buses yet</p>
                  <p className="text-xs text-slate-500 mt-1">
                    Approved fleet vehicles for this company will appear here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {buses.map((bus) => (
                    <article
                      key={bus._id}
                      className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {bus.busNumber}
                            {bus.busName ? ` • ${bus.busName}` : ""}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">{busRouteLabel(bus)}</p>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 capitalize">
                          {bus.approvalStatus}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                          <span className="text-slate-400 block">Make / model</span>
                          <span className="font-semibold text-slate-800">
                            {bus.busMake}
                            {bus.busModel ? ` ${bus.busModel}` : ""}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                          <span className="text-slate-400 block">Capacity</span>
                          <span className="font-semibold text-slate-800">
                            {bus.totalCapacity} seats • {bus.airConditioning === "AC" ? "AC" : "Non-AC"}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                          <span className="text-slate-400 block">Service</span>
                          <span className="font-semibold text-slate-800 capitalize">
                            {bus.serviceCategory?.replace(/_/g, " ")}
                          </span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                          <span className="text-slate-400 block">Fleet status</span>
                          <span className="font-semibold text-slate-800 capitalize">{bus.status || "active"}</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                        {bus.fleetCode && <span>Code {bus.fleetCode}</span>}
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          Registered {formatDate(bus.reviewedAt || bus.submittedAt)}
                        </span>
                        <span>{bus.documents?.length || 0} documents</span>
                      </div>

                      {bus.serviceCategory === "intra_district" && bus.intraDistrictDetails?.viaRoute && (
                        <p className="text-[11px] text-slate-500">
                          Via {bus.intraDistrictDetails.viaRoute.replace(/^via\s+/i, "")}
                          {bus.intraDistrictDetails.operatingDistrict
                            ? ` • ${bus.intraDistrictDetails.operatingDistrict}`
                            : ""}
                        </p>
                      )}
                      {bus.serviceCategory === "inter_district" && bus.interDistrictDetails?.estimatedDuration && (
                        <p className="text-[11px] text-slate-500">
                          Duration {bus.interDistrictDetails.estimatedDuration}
                          {bus.interDistrictDetails.seatingType
                            ? ` • ${bus.interDistrictDetails.seatingType.replace(/_/g, " ")}`
                            : ""}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
