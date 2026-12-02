import { useState, useEffect, useRef } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import {
  Menu,
  Bell,
  AlertTriangle,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import DashboardSidebar from "../components/DashboardSidebar";
import {
  getBusExpiryAlertsApi,
  getNotificationsApi,
  markNotificationReadApi,
  markAllNotificationsReadApi,
} from "../services/api";
import toast from "react-hot-toast";

export default function Dashboard() {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [expiryAlerts, setExpiryAlerts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const knownNotifIdsRef = useRef(new Set());
  const isInitialLoadRef = useRef(true);
  const navigate = useNavigate();

  const fetchAlertsAndNotifications = async () => {
    try {
      const [alertsRes, notifRes] = await Promise.allSettled([
        getBusExpiryAlertsApi(),
        getNotificationsApi(),
      ]);

      if (alertsRes.status === "fulfilled" && alertsRes.value.data?.success) {
        setExpiryAlerts(alertsRes.value.data.alerts || []);
      }

      if (notifRes.status === "fulfilled" && notifRes.value.data?.success) {
        const list = notifRes.value.data.notifications || [];

        if (!isInitialLoadRef.current) {
          const newlyArrived = list.filter(
            (n) => !n.isRead && !knownNotifIdsRef.current.has(n._id)
          );
          newlyArrived.forEach((n) => {
            toast(n.title, {
              icon: n.type === "bus_approved" ? "✅" : n.type === "bus_rejected" ? "❌" : "🔔",
              duration: 5000,
            });
          });
        }
        list.forEach((n) => knownNotifIdsRef.current.add(n._id));
        isInitialLoadRef.current = false;

        setNotifications(list);
        setUnreadCount(notifRes.value.data.unreadCount || 0);
      }
    } catch {
      // Ignore background poll failures
    }
  };

  useEffect(() => {
    fetchAlertsAndNotifications();
    const interval = setInterval(fetchAlertsAndNotifications, 20000);
    return () => clearInterval(interval);
  }, []);

  const handleClickNotification = async (notif) => {
    try {
      if (!notif.isRead) {
        await markNotificationReadApi(notif._id);
        setNotifications((prev) =>
          prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
      setIsNotifOpen(false);
      navigate("/dashboard/buses");
    } catch {
      setIsNotifOpen(false);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsReadApi();
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success("All notifications marked as read.");
    } catch {
      toast.error("Failed to mark notifications as read.");
    }
  };

  const totalBadgeCount = unreadCount + expiryAlerts.length;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-300">
      {/* Sidebar with Staff (HR), Bus Operator, Live Node: Active, Name & Sign Out at bottom */}
      <DashboardSidebar
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-72">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 h-20 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md px-4 sm:px-8 flex items-center justify-between">
          <div className="flex items-center gap-4">
            {/* Mobile Sidebar Hamburger Toggle */}
            <button
              type="button"
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-850 border border-slate-800 lg:hidden transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-bold text-white tracking-tight">
                  TrackMyBus Edge
                </span>
                <span className="text-xs text-slate-500">•</span>
                <span className="text-xs font-semibold text-emerald-400">
                  Fleet Control Node
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block">
                Enterprise service provider management portal
              </p>
            </div>
          </div>

          {/* Right Header Status Controls */}
          <div className="flex items-center gap-3">
            <div className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-xs font-medium text-emerald-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span>All Systems Operational</span>
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setIsNotifOpen((prev) => !prev)}
                className="relative p-2.5 rounded-xl text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-850 border border-slate-800 transition-colors cursor-pointer"
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {totalBadgeCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {totalBadgeCount}
                  </span>
                )}
              </button>

              {isNotifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl z-50 overflow-hidden">
                  <div className="p-3.5 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
                    <div>
                      <h4 className="text-xs font-bold text-white">
                        Notifications ({unreadCount} Unread)
                      </h4>
                      <p className="text-[11px] text-slate-400">
                        Bus approvals, rejections & document expiry alerts
                      </p>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] font-bold text-emerald-400 hover:text-emerald-300 cursor-pointer"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>

                  {expiryAlerts.length > 0 && (
                    <div
                      onClick={() => {
                        setIsNotifOpen(false);
                        navigate("/dashboard/buses");
                      }}
                      className="p-3 bg-amber-500/10 border-b border-amber-500/20 flex items-center justify-between cursor-pointer hover:bg-amber-500/15 transition-colors"
                    >
                      <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                        <span>
                          {expiryAlerts.length} bus document(s) expiring within 30 days
                        </span>
                      </div>
                      <span className="text-[11px] font-bold text-amber-300">View →</span>
                    </div>
                  )}

                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-800">
                    {notifications.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-500">
                        No review notifications yet.
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => handleClickNotification(n)}
                          className={`p-3.5 cursor-pointer hover:bg-slate-800/60 transition-colors ${
                            !n.isRead ? "bg-emerald-500/5" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2">
                              {n.type === "bus_approved" ? (
                                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              ) : n.type === "bus_rejected" ? (
                                <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                              ) : (
                                <Bell className="w-4 h-4 text-cyan-400 shrink-0" />
                              )}
                              <p className="text-xs font-bold text-white">{n.title}</p>
                            </div>
                            {!n.isRead && (
                              <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0 mt-1" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-300 mt-1 leading-relaxed">
                            {n.message}
                          </p>
                          <span className="text-[10px] text-slate-500 block mt-1">
                            {new Date(n.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Dynamic Outlet for FleetOverview, CreateStaffHR, and CreateBusOperator */}
        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
