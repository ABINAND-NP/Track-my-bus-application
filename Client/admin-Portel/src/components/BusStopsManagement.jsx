import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  MapPin,
  Plus,
  RefreshCw,
  CheckCircle2,
  Search,
  Sparkles,
  Pencil,
  Trash2,
  X,
  Save,
  Check,
  Filter,
} from "lucide-react";
import toast from "react-hot-toast";
import {
  getBusStopLocationsApi,
  checkStopCodeApi,
  getBusStopsApi,
  createBusStopApi,
  updateBusStopApi,
  deleteBusStopApi,
  confirmBusStopApi,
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
  const slug =
    (stopName || "STOP").replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase() || "STOP";
  const suffix = Math.floor(100 + Math.random() * 900);
  return `${stateCode || "IN"}-${slug}-${suffix}`;
};

const stopToForm = (stop) => ({
  stopName: stop.stopName || "",
  stopCode: stop.stopCode || "",
  town: stop.town || "",
  landmark: stop.landmark || "",
  category: stop.category || "",
  state: stop.state || "",
  district: stop.district || "",
  latitude: stop.latitude !== undefined && stop.latitude !== null ? String(stop.latitude) : "",
  longitude: stop.longitude !== undefined && stop.longitude !== null ? String(stop.longitude) : "",
});

const validateBusStopForm = (form, codeStatus) => {
  if (!form.stopName.trim() || !form.stopCode.trim() || !form.town.trim() || !form.category) {
    return { error: "Fill in the stop name, code, town, and category." };
  }
  if (!form.state || !form.district) {
    return { error: "Select a state, then a district." };
  }
  if (codeStatus && codeStatus.available === false) {
    return { error: codeStatus.message || "Stop code is already used." };
  }

  const lat = Number(form.latitude);
  const lng = Number(form.longitude);
  if (
    form.latitude === "" ||
    form.longitude === "" ||
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lng) ||
    lng < -180 ||
    lng > 180
  ) {
    return { error: "Enter valid latitude (-90 to 90) and longitude (-180 to 180)." };
  }

  return {
    payload: {
      ...form,
      latitude: lat,
      longitude: lng,
    },
  };
};

function BusStopFormFields({
  form,
  selectedState,
  locations,
  codeStatus,
  onFieldChange,
  onStateChange,
}) {
  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <label className="block text-xs font-semibold text-slate-700">
          State *
          <select
            required
            value={form.state}
            onChange={(event) => onStateChange(event.target.value)}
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
            onChange={(event) => onFieldChange("district", event.target.value)}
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
            onChange={(event) => onFieldChange("stopName", event.target.value)}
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
              onChange={(event) => onFieldChange("stopCode", formatCode(event.target.value))}
              placeholder="KL-KANNUR-101"
              className="flex-1 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm font-mono uppercase"
            />
            <button
              type="button"
              onClick={() => {
                const code = suggestCode(selectedState?.code, form.stopName);
                onFieldChange("stopCode", code);
              }}
              className="px-3 rounded-lg border border-orange-200 bg-orange-50 text-orange-700 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generate
            </button>
          </div>
          {codeStatus && (
            <span
              className={`mt-1 block text-[11px] ${
                codeStatus.available ? "text-emerald-600" : "text-rose-600"
              }`}
            >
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
            onChange={(event) => onFieldChange("town", event.target.value)}
            placeholder="Kannur"
            className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
          />
        </label>
        <label className="block text-xs font-semibold text-slate-700">
          Stop Category *
          <select
            required
            value={form.category}
            onChange={(event) => onFieldChange("category", event.target.value)}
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
          onChange={(event) => onFieldChange("landmark", event.target.value)}
          placeholder="Opposite railway station, NH 66"
          className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
        />
      </label>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-700">
            Latitude & Longitude (Manual Entry) *
          </p>
          <span className="text-[11px] text-slate-400">Lat: -90 to 90 • Lng: -180 to 180</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="block text-xs font-semibold text-slate-700">
            Latitude *
            <input
              required
              type="number"
              step="any"
              min={-90}
              max={90}
              value={form.latitude}
              onChange={(event) => onFieldChange("latitude", event.target.value)}
              placeholder="e.g. 11.8745"
              className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm font-mono"
            />
          </label>
          <label className="block text-xs font-semibold text-slate-700">
            Longitude *
            <input
              required
              type="number"
              step="any"
              min={-180}
              max={180}
              value={form.longitude}
              onChange={(event) => onFieldChange("longitude", event.target.value)}
              placeholder="e.g. 75.3704"
              className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm font-mono"
            />
          </label>
        </div>
      </div>
    </>
  );
}

function BusStopListItem({
  stop,
  categoryLabel,
  deletingId,
  isDeleting,
  confirmingId,
  showConfirm,
  onEdit,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
  onConfirmStop,
}) {
  return (
    <div className="p-4 space-y-2.5 hover:bg-slate-50/60 transition-colors">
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
        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">
          <CheckCircle2 className="w-3 h-3" />
          Active
        </span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500">
          {categoryLabel} • Lat: <span className="font-mono">{stop.latitude}</span>, Lng:{" "}
          <span className="font-mono">{stop.longitude}</span>
          {stop.createdBy?.name && <span> • Created by {stop.createdBy.name}</span>}
        </p>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onEdit(stop)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
          >
            <Pencil className="w-3 h-3" />
            Edit
          </button>

          {deletingId === stop._id ? (
            <>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => onConfirmDelete(stop._id)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
              >
                <Trash2 className="w-3 h-3" />
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </button>
              <button
                type="button"
                onClick={onCancelDelete}
                className="px-2 py-1 rounded-lg border border-slate-200 text-slate-600 text-[11px] font-semibold cursor-pointer hover:bg-slate-50"
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(stop._id)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold cursor-pointer"
            >
              <Trash2 className="w-3 h-3" />
              Delete
            </button>
          )}

          {showConfirm && (
            <button
              type="button"
              disabled={confirmingId === stop._id}
              onClick={() => onConfirmStop(stop._id)}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer disabled:opacity-60"
            >
              <Check className="w-3 h-3" />
              {confirmingId === stop._id ? "Confirming..." : "Confirm"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function BusStopsManagement() {
  const formRef = useRef(null);
  const [activeTab, setActiveTab] = useState("create");
  const [locations, setLocations] = useState({ states: [], categories: [] });

  // Create & temporary list state
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingStopId, setEditingStopId] = useState(null);
  const [codeStatus, setCodeStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [stops, setStops] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmingId, setConfirmingId] = useState(null);

  // Browse by State & District state
  const [browseState, setBrowseState] = useState("");
  const [browseDistrict, setBrowseDistrict] = useState("");
  const [browseSearch, setBrowseSearch] = useState("");
  const [browseStops, setBrowseStops] = useState([]);
  const [browseLoading, setBrowseLoading] = useState(false);

  // Edit modal state (used when editing from the State & District list)
  const [modalEditingId, setModalEditingId] = useState(null);
  const [modalForm, setModalForm] = useState(EMPTY_FORM);
  const [modalCodeStatus, setModalCodeStatus] = useState(null);
  const [modalSubmitting, setModalSubmitting] = useState(false);

  const selectedState = useMemo(
    () => locations.states.find((state) => state.name === form.state),
    [locations.states, form.state]
  );

  const selectedBrowseState = useMemo(
    () => locations.states.find((state) => state.name === browseState),
    [locations.states, browseState]
  );

  const selectedModalState = useMemo(
    () => locations.states.find((state) => state.name === modalForm.state),
    [locations.states, modalForm.state]
  );

  const hasBrowseQuery = Boolean(
    (browseState && browseDistrict) || browseSearch.trim().length > 0
  );

  const loadLocations = async () => {
    const data = await getBusStopLocationsApi();
    if (data?.success) {
      setLocations({ states: data.states || [], categories: data.categories || [] });
    }
  };

  const loadTemporaryStops = useCallback(async () => {
    try {
      setLoading(true);
      const params = { temporary: "true" };
      if (search.trim()) params.search = search.trim();
      const data = await getBusStopsApi(params);
      if (data?.success) {
        setStops(data.busStops || []);
      }
    } catch {
      toast.error("Could not load temporary bus stops.");
    } finally {
      setLoading(false);
    }
  }, [search]);

  const loadBrowseStops = useCallback(async () => {
    if (!hasBrowseQuery) {
      setBrowseStops([]);
      setBrowseLoading(false);
      return;
    }
    try {
      setBrowseLoading(true);
      const params = {};
      if (browseState) params.state = browseState;
      if (browseDistrict) params.district = browseDistrict;
      if (browseSearch.trim()) params.search = browseSearch.trim();
      const data = await getBusStopsApi(params);
      if (data?.success) {
        setBrowseStops(data.busStops || []);
      }
    } catch {
      toast.error("Could not load bus stops for the selected district.");
    } finally {
      setBrowseLoading(false);
    }
  }, [hasBrowseQuery, browseState, browseDistrict, browseSearch]);

  useEffect(() => {
    loadLocations().catch(() => toast.error("Could not load states and districts."));
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadTemporaryStops, 250);
    return () => clearTimeout(timer);
  }, [loadTemporaryStops]);

  useEffect(() => {
    if (activeTab !== "browse") return undefined;
    const timer = setTimeout(loadBrowseStops, 250);
    return () => clearTimeout(timer);
  }, [activeTab, loadBrowseStops]);

  // Code availability check for Create/Edit form
  useEffect(() => {
    const code = form.stopCode.trim();
    if (code.length < 3) {
      setCodeStatus(null);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const data = await checkStopCodeApi(code, editingStopId);
        setCodeStatus(data);
      } catch {
        setCodeStatus(null);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [form.stopCode, editingStopId]);

  // Code availability check for Browse Edit Modal
  useEffect(() => {
    const code = modalForm.stopCode.trim();
    if (!modalEditingId || code.length < 3) {
      setModalCodeStatus(null);
      return undefined;
    }
    const timer = setTimeout(async () => {
      try {
        const data = await checkStopCodeApi(code, modalEditingId);
        setModalCodeStatus(data);
      } catch {
        setModalCodeStatus(null);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [modalForm.stopCode, modalEditingId]);

  const updateField = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const handleStateChange = (stateName) =>
    setForm((current) => ({ ...current, state: stateName, district: "" }));

  const updateModalField = (field, value) =>
    setModalForm((current) => ({ ...current, [field]: value }));
  const handleModalStateChange = (stateName) =>
    setModalForm((current) => ({ ...current, state: stateName, district: "" }));

  const handleStartEdit = (stop) => {
    setEditingStopId(stop._id);
    setForm(stopToForm(stop));
    setCodeStatus(null);
    setDeletingId(null);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleCancelEdit = () => {
    setEditingStopId(null);
    setForm(EMPTY_FORM);
    setCodeStatus(null);
  };

  const handleOpenModalEdit = (stop) => {
    setModalEditingId(stop._id);
    setModalForm(stopToForm(stop));
    setModalCodeStatus(null);
    setDeletingId(null);
  };

  const handleCloseModalEdit = () => {
    setModalEditingId(null);
    setModalForm(EMPTY_FORM);
    setModalCodeStatus(null);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const { payload, error } = validateBusStopForm(form, codeStatus);
    if (error) {
      toast.error(error);
      return;
    }

    try {
      setSubmitting(true);
      if (editingStopId) {
        const data = await updateBusStopApi(editingStopId, payload);
        if (data?.success) {
          toast.success(data.message || "Bus stop updated.");
          setEditingStopId(null);
          setForm(EMPTY_FORM);
          setCodeStatus(null);
          await loadTemporaryStops();
        }
      } else {
        const data = await createBusStopApi(payload);
        if (data?.success) {
          toast.success(data.message || "Bus stop created and active immediately.");
          setForm(EMPTY_FORM);
          setCodeStatus(null);
          await loadTemporaryStops();
        }
      }
    } catch (err) {
      toast.error(
        err.response?.data?.message ||
          (editingStopId ? "Failed to update bus stop." : "Failed to create bus stop.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleModalSubmit = async (event) => {
    event.preventDefault();
    const { payload, error } = validateBusStopForm(modalForm, modalCodeStatus);
    if (error) {
      toast.error(error);
      return;
    }

    try {
      setModalSubmitting(true);
      const data = await updateBusStopApi(modalEditingId, payload);
      if (data?.success) {
        toast.success(data.message || "Bus stop updated.");
        handleCloseModalEdit();
        await Promise.all([loadBrowseStops(), loadTemporaryStops()]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update bus stop.");
    } finally {
      setModalSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      setIsDeleting(true);
      const data = await deleteBusStopApi(id);
      if (data?.success) {
        toast.success(data.message || "Bus stop deleted.");
        setDeletingId(null);
        if (editingStopId === id) {
          handleCancelEdit();
        }
        if (modalEditingId === id) {
          handleCloseModalEdit();
        }
        setStops((prev) => prev.filter((item) => item._id !== id));
        setBrowseStops((prev) => prev.filter((item) => item._id !== id));
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to delete bus stop.");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleConfirm = async (id) => {
    try {
      setConfirmingId(id);
      const data = await confirmBusStopApi(id);
      if (data?.success) {
        toast.success(data.message || "Bus stop confirmed and removed from the temporary list.");
        if (editingStopId === id) {
          handleCancelEdit();
        }
        setStops((prev) => prev.filter((item) => item._id !== id));
      }
    } catch (error) {
      toast.error(error.response?.data?.message || "Failed to confirm bus stop.");
    } finally {
      setConfirmingId(null);
    }
  };

  const categoryName = (value) =>
    locations.categories.find((item) => item.value === value)?.label || value;

  return (
    <div className="space-y-6">
      {/* Header + Mode Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600 shrink-0">
            <MapPin className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {activeTab === "browse"
                ? "View Bus Stops by State & District"
                : editingStopId
                ? "Edit Bus Stop"
                : "Create Bus Stop"}
            </h2>
            <p className="text-xs text-slate-500">
              {activeTab === "browse"
                ? "Select a state and district or search to view, edit, and delete created bus stops."
                : editingStopId
                ? "Update the selected bus stop details and coordinates manually."
                : "Both Admin and Platform Employees can create active bus stops independently without approval."}
            </p>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200/80 shrink-0 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab("create")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "create"
                ? "bg-white text-orange-600 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            Create Bus Stop
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("browse")}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "browse"
                ? "bg-white text-orange-600 shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            View Bus Stops
          </button>
        </div>
      </div>

      {activeTab === "create" ? (
        <>
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4"
          >
            {editingStopId && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between gap-3 text-xs">
                <span className="font-semibold text-amber-900">
                  Editing Bus Stop: <strong>{form.stopName || "Selected Stop"}</strong> (
                  <span className="font-mono">{form.stopCode}</span>)
                </span>
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold cursor-pointer hover:bg-amber-100"
                >
                  <X className="w-3.5 h-3.5" />
                  Cancel Edit
                </button>
              </div>
            )}

            <BusStopFormFields
              form={form}
              selectedState={selectedState}
              locations={locations}
              codeStatus={codeStatus}
              onFieldChange={updateField}
              onStateChange={handleStateChange}
            />

            <div className="flex justify-end gap-2">
              {editingStopId && (
                <button
                  type="button"
                  onClick={handleCancelEdit}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : editingStopId ? (
                  <Save className="w-4 h-4" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                {editingStopId ? "Save Changes" : "Create Bus Stop"}
              </button>
            </div>
          </form>

          {/* Temporary Bus Stops List (From Server — Confirm removes from list) */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Temporary Bus Stops</h3>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                  {stops.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search temporary stops"
                    className="w-full pl-8 pr-3 py-2 rounded-lg border border-slate-200 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={loadTemporaryStops}
                  disabled={loading}
                  className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  title="Refresh list"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${loading ? "animate-spin text-orange-600" : ""}`}
                  />
                </button>
              </div>
            </div>

            {loading ? (
              <p className="p-8 text-center text-xs text-slate-400">Loading bus stops...</p>
            ) : stops.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">
                No temporary bus stops to review. Create a new bus stop above.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {stops.map((stop) => (
                  <BusStopListItem
                    key={stop._id}
                    stop={stop}
                    categoryLabel={categoryName(stop.category)}
                    deletingId={deletingId}
                    isDeleting={isDeleting}
                    confirmingId={confirmingId}
                    showConfirm
                    onEdit={handleStartEdit}
                    onRequestDelete={setDeletingId}
                    onCancelDelete={() => setDeletingId(null)}
                    onConfirmDelete={handleDelete}
                    onConfirmStop={handleConfirm}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <>
          {/* State, District & Search Filter Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                <Filter className="w-4 h-4 text-orange-600" />
                <span>Filter & Search Bus Stops</span>
              </div>
              {(browseState || browseDistrict || browseSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setBrowseState("");
                    setBrowseDistrict(""); 
                    setBrowseSearch("");
                    setBrowseStops([]);
                  }}
                  className="text-xs font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
                >
                  Clear Filters
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
              <label className="block text-xs font-semibold text-slate-700">
                State
                <select
                  value={browseState}
                  onChange={(event) => {
                    setBrowseState(event.target.value); 
                    setBrowseDistrict("");
                  }}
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
                District
                <select
                  disabled={!browseState}
                  value={browseDistrict}
                  onChange={(event) => setBrowseDistrict(event.target.value)}
                  className="mt-1 w-full px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm disabled:bg-slate-100 disabled:text-slate-400"
                >
                  <option value="">
                    {browseState ? "Select a district" : "Select a state first"}
                  </option>
                  {(selectedBrowseState?.districts || []).map((district) => (
                    <option key={district} value={district}>
                      {district}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-semibold text-slate-700">
                Search Bus Stop
                <div className="mt-1 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={browseSearch}
                    onChange={(event) => setBrowseSearch(event.target.value)}
                    placeholder="Name, code, town, or landmark..."
                    className="w-full pl-9 pr-8 py-2.5 rounded-lg bg-slate-50 border border-slate-300 text-sm"
                  />
                  {browseSearch && (
                    <button
                      type="button"
                      onClick={() => setBrowseSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </label>
            </div>
          </div>

          {/* District Bus Stops List Card */}
          <div className="bg-white rounded-2xl border border-slate-200/80 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  {browseDistrict && browseState
                    ? `Bus Stops in ${browseDistrict}, ${browseState}`
                    : browseSearch.trim()
                    ? browseState
                      ? `Search Results in ${browseState}`
                      : "Search Results"
                    : "District Bus Stops"}
                </h3>
                {hasBrowseQuery && (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                    {browseStops.length}
                  </span>
                )}
              </div>

              {hasBrowseQuery && (
                <button
                  type="button"
                  onClick={loadBrowseStops}
                  disabled={browseLoading}
                  className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 cursor-pointer"
                  title="Refresh list"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${browseLoading ? "animate-spin text-orange-600" : ""}`}
                  />
                </button>
              )}
            </div>

            {!hasBrowseQuery ? (
              <div className="p-10 text-center space-y-2">
                <MapPin className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-semibold text-slate-700">
                  {browseState
                    ? `Now select a district in ${browseState}`
                    : "Select a State and District"}
                </p>
                <p className="text-xs text-slate-500">
                  Choose a state and district above to view created bus stops, or search by stop name or code.
                </p>
              </div>
            ) : browseLoading ? (
              <p className="p-8 text-center text-xs text-slate-400">Loading bus stops...</p>
            ) : browseStops.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500">
                No bus stops found
                {browseDistrict ? ` in ${browseDistrict}` : ""}
                {browseSearch.trim() ? ` matching "${browseSearch.trim()}"` : ""}.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {browseStops.map((stop) => (
                  <BusStopListItem
                    key={stop._id}
                    stop={stop}
                    categoryLabel={categoryName(stop.category)}
                    deletingId={deletingId}
                    isDeleting={isDeleting}
                    confirmingId={confirmingId}
                    showConfirm={false}
                    onEdit={handleOpenModalEdit}
                    onRequestDelete={setDeletingId}
                    onCancelDelete={() => setDeletingId(null)}
                    onConfirmDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Edit Modal for District Browser */}
      {modalEditingId && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-orange-50 border border-orange-100 flex items-center justify-center text-orange-600">
                  <Pencil className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Edit Bus Stop</h3>
                  <p className="text-[11px] text-slate-500 font-mono">{modalForm.stopCode}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseModalEdit}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="p-5 space-y-4">
              <BusStopFormFields
                form={modalForm}
                selectedState={selectedModalState}
                locations={locations}
                codeStatus={modalCodeStatus}
                onFieldChange={updateModalField}
                onStateChange={handleModalStateChange}
              />

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleCloseModalEdit}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {modalSubmitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
