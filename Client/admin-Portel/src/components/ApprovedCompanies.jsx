import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Building2,
  Search,
  CheckCircle2,
  MapPin,
  Mail,
  Phone,
  UserCheck,
  Bus,
  RefreshCw,
  ChevronRight,
  BadgeCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import { getCompanyRequestsApi } from "../services/api";

export default function ApprovedCompanies({ searchQuery = "" }) {
  const navigate = useNavigate();
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [localSearch, setLocalSearch] = useState("");

  const fetchApproved = async (showToast = false) => {
    try {
      if (showToast) setRefreshing(true);
      const data = await getCompanyRequestsApi({ status: "approved" });
      if (data?.success) {
        const approvedOnly = (data.companies || []).filter(
          (c) => c.registrationStatus === "approved"
        );
        setCompanies(approvedOnly);
        if (showToast) toast.success("Approved companies refreshed");
      }
    } catch (err) {
      console.error("Failed to fetch approved companies:", err);
      setCompanies([]);
      toast.error("Could not load approved companies.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchApproved();
  }, []);

  const query = (searchQuery || localSearch).trim().toLowerCase();
  const filtered = companies.filter((c) => {
    if (!query) return true;
    const haystack = [
      c.companyName,
      c.panNumber,
      c.gstin,
      c.companyEmail,
      c.district,
      c.state,
      c.ownerId?.name,
      c.ownerId?.email,
      c.ownerInfo?.fullName,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <BadgeCheck className="w-5 h-5 stroke-[2]" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Approved Companies</h2>
            <p className="text-xs text-slate-500">
              Verified business partners. Open a company to see its full profile and registered buses.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => fetchApproved(true)}
          disabled={refreshing}
          className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors cursor-pointer"
          title="Refresh"
        >
          <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin text-orange-600" : ""}`} />
        </button>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search approved companies..."
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            className="w-full pl-9 pr-3.5 py-2 text-xs rounded-xl bg-slate-50 border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:border-orange-500"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Verified Partners ({filtered.length})
          </span>
          <span className="text-xs text-slate-400">Click a company for full details</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-slate-400">
            <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-orange-600" />
            <p className="text-xs">Loading approved companies...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-50 border border-slate-200 text-slate-400 mx-auto flex items-center justify-center">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">No Approved Companies</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Companies appear here after an application is accepted from Company Requests.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((item) => (
              <button
                key={item._id}
                type="button"
                onClick={() => navigate(`/dashboard/companies/${item._id}`)}
                className="w-full text-left p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-orange-50/40 transition-colors cursor-pointer group"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-bold text-slate-900 truncate group-hover:text-orange-700">
                      {item.companyName}
                    </h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                      {item.businessType}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      Approved
                    </span>
                  </div>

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

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {item.district}, {item.state}
                    </span>
                    <span className="flex items-center gap-1">
                      <Bus className="w-3.5 h-3.5 text-slate-400" />
                      {`${item.registeredBusCount || 0} registered ${(item.registeredBusCount || 0) === 1 ? "bus" : "buses"}`}
                    </span>
                    <span className="font-mono text-[11px]">PAN: {item.panNumber}</span>
                  </div>
                </div>

                <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-700 shrink-0">
                  View details
                  <ChevronRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
