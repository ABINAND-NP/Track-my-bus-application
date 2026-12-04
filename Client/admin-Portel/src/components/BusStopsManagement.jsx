import { useEffect, useMemo, useState } from "react";
import {
  MapPin,
  Plus,
  RefreshCw,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  Sparkles,
} from "lucide-react";
import toast from "react-hot-toast";
import MapPinPicker from "./MapPinPicker";
import {
  getBusStopLocationsApi,
  checkStopCodeApi,
  getBusStopsApi,
  createBusStopApi,
  reviewBusStopApi,
} from "../services/api";

const EMPTY_FORM = {
  stopName: "",
  stopCode: "",
  town: "",
  landmark: "",
  category: "",
  state: "",
  district: "",
  latitude: "",
  longitude: "",
};

const formatCode = (value) =>
  value
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-/, "");

const suggestCode = (stateCode, stopName) => {
  const slug = (stopName || "STOP").replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase() || "STOP";
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${stateCode || "IN"}-${slug}-${suffix}`;
};

export default function BusStopsManagement({ isAdmin }) {
  const [locations, setLocations] = useState({ states: [], categories: [] });
  const [form, setForm] = useState(EMPTY_FORM);
  const [codeStatus, setCodeStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [stops, setStops] = useState([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [mapHint, setMapHint] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [rejectReason, setRejectReason] = useState("");

  const selectedState = useMemo(
    () => locations.states.find((state) => state.name === form.state),
    [locations.states, form.state]
  );

  const loadLocations = async () => {
    const data = await getBusStopLocationsApi();
    if (data?.success) {
      setLocations({ states: data.states || [], categories: data.categories || [] });
    }
  };

  const loadStops = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filter !== "all") params.approvalStatus = filter;
      if (search.trim()) params.search = search.trim();
      const data = await getBusStopsApi(params);
      if (data?.success) {
        setStops(data.busStops || []);
        setStats(data.stats || stats);
      }
    } catch {
      toast.error("Could not load bus stops.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLocations().catch(() => toast.error("Could not load states and districts."));
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadStops, 250);
    return () => clearTimeout(timer);
  }, [filter, search]);

  useEffect(() => {
    const code = form.stopCode.trim();
    if (code.length < 3) {
      setCodeStatus(null);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const data = await checkStopCodeApi(code);
        setCodeStatus(data);
      } catch {
        setCodeStatus(null);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [form.stopCode]);

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }));

  const handleStateChange = (stateName) => {
    const state = locations.states.find((item) => item.name === stateName);
    setForm((current) => ({ ...current, state: stateName, district: "" }));
    if (state) {
      setMapHint({ key: state.code, latitude: state.latitude, longitude: state.longitude });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!form.stopName.trim() || !form.stopCode.trim() || !form.town.trim() || !form.category) {
      toast.error("Fill in the stop name, code, town, and category.");
      return;
    }
    if (!form.state || !form.district) {
      toast.error("Select a state, then a district.");
      return;
    }
    if (codeStatus && codeStatus.available === false) {
      toast.error(codeStatus.message || "Stop code is already used.");
      return;
    }
    if (form.latitude === "" || form.longitude === "") {
      toast.error("Enter coordinates or drop a pin on the map.");
      return;
    }

    try {
      setSubmitting(true);
      const data = await createBusStopApi({
        ...form,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
      });
      if (data?.success) {
        toast.success(data.message);
        setForm(EMPTY_FORM);
        setCodeStatus(null);
        setFilter(isAdmin ? "approved" : "pending");
        await loadStops();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to create bus stop.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReview = async (id, decision, remarks = "") => {
    try {
      const data = await reviewBusStopApi(id, { decision, remarks });
      if (data?.success) {
        toast.success(data.message);
        setRejectingId(null);
        setRejectReason("");
        await loadStops();
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Review failed.");
    }
  };

  const categoryName = (value) =>
    locations.categories.find((item) => item.value === value)?.label || value;

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">Create Bus Stop</h2>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? "Stops you create are approved and active immediately."
                : "Stops you create stay pending until an admin approves them."}
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="block text-xs font-semibold text-slate-700">
            State *
            <select
              required
              value={form.state}
              onChange={(event) => handleStateChange(event.target.value)}
              className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
            >
              <option value="">Select a state</option>
              {locations.states.map((state) => (
                <option key={state.code} value={state.name}>
                  {state.name}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            District *
            <select
              required
              disabled={!form.state}
              value={form.district}
              onChange={(event) => updateField("district", event.target.value)}
              className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">{form.state ? "Select a district" : "Select a state first"}</option>
              {(selectedState?.districts || []).map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="block text-xs font-semibold text-slate-700">
            Bus Stop Name *
            <input
              required
              value={form.stopName}
              onChange={(event) => updateField("stopName", event.target.value)}
              placeholder="Kannur New Bus Stand"
              className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Stop Code *
            <div className="mt-1 flex gap-2">
              <input
                required
                value={form.stopCode}
                onChange={(event) => updateField("stopCode", formatCode(event.target.value))}
                placeholder="KL-KANNUR-101"
                className="flex-1 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm font-mono uppercase"
              />
              <button
                type="button"
                onClick={() => {
                  const code = suggestCode(selectedState?.code, form.stopName);
                  updateField("stopCode", code);
                }}
                className="px-3 rounded-lg border border-orange-200 bg-orange-50 text-orange-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate
              </button>
            </div>
            {codeStatus && (
              <span className={`mt-1 block text-[11px] ${codeStatus.available ? "text-emerald-600" : "text-rose-600"}`}>
                {codeStatus.message}
              </span>
            )}
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="block text-xs font-semibold text-slate-700">
            Town / City / Panchayat *
            <input
              required
              value={form.town}
              onChange={(event) => updateField("town", event.target.value)}
              placeholder="Kannur"
              className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Stop Category *
            <select
              required
              value={form.category}
              onChange={(event) => updateField("category", event.target.value)}
              className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
            >
              <option value="">Select a category</option>
              {locations.categories.map((category) => (
                <option key={category.value} value={category.value}>
                  {category.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="block text-xs font-semibold text-slate-700">
          Landmark / Exact Address
          <input
            value={form.landmark}
            onChange={(event) => updateField("landmark", event.target.value)}
            placeholder="Opposite railway station, NH 66"
            className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
          />
        </label>

        <div className="space-y-2">
          <p className="text-xs font-semibold text-slate-700">Latitude & Longitude</p>
          <div className="grid grid-cols-2 gap-3">
            <input
              type="number"
              step="any"
              value={form.latitude}
              onChange={(event) => updateField("latitude", event.target.value)}
              placeholder="Latitude"
              className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
            />
            <input
              type="number"
              step="any"
              value={form.longitude}
              onChange={(event) => updateField("longitude", event.target.value)}
              placeholder="Longitude"
              className="px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
            />
          </div>
          <MapPinPicker
            latitude={form.latitude}
            longitude={form.longitude}
            centerHint={mapHint}
            onChange={({ latitude, longitude }) =>
              setForm((current) => ({
                ...current,
                latitude: String(latitude),
                longitude: String(longitude),
              }))
            }
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            {isAdmin ? "Create active stop" : "Submit for approval"}
          </button>
        </div>
      </form>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              ["all", `All ${stats.total}`],
              ["pending", `Pending ${stats.pending}`],
              ["approved", `Approved ${stats.approved}`],
              ["rejected", `Rejected ${stats.rejected}`],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                  filter === value ? "bg-orange-600 text-white" : "bg-slate-100 text-slate-600"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search stops"
              className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
            />
          </div>
        </div>

        {loading ? (
          <p className="p-8 text-center text-xs text-slate-400">Loading bus stops...</p>
        ) : stops.length === 0 ? (
          <p className="p-8 text-center text-xs text-slate-500">No bus stops in this view.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {stops.map((stop) => (
              <div key={stop._id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      {stop.stopName}{" "}
                      <span className="font-mono text-[11px] text-slate-500">{stop.stopCode}</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      {stop.town}, {stop.district}, {stop.state}
                      {stop.landmark ? ` • ${stop.landmark}` : ""}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                      stop.approvalStatus === "approved"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : stop.approvalStatus === "rejected"
                        ? "bg-rose-50 text-rose-700 border-rose-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}
                  >
                    {stop.approvalStatus === "approved" ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : stop.approvalStatus === "rejected" ? (
                      <XCircle className="w-3 h-3" />
                    ) : (
                      <Clock className="w-3 h-3" />
                    )}
                    {stop.approvalStatus === "approved" ? "Approved / Active" : stop.approvalStatus}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {categoryName(stop.category)} • {stop.latitude}, {stop.longitude}
                </p>
                {isAdmin && stop.approvalStatus === "pending" && (
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReview(stop._id, "approved")}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Approve
                    </button>
                    {rejectingId === stop._id ? (
                      <>
                        <input
                          value={rejectReason}
                          onChange={(event) => setRejectReason(event.target.value)}
                          placeholder="Reason for rejection"
                          className="px-2 py-1.5 rounded-lg border border-slate-300 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => handleReview(stop._id, "rejected", rejectReason)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Confirm reject
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setRejectingId(stop._id);
                          setRejectReason("");
                        }}
                        className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-700 text-[11px] font-bold cursor-pointer"
                      >
                        Reject
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
