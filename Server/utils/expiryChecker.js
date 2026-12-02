import Bus from "../models/Bus.js";
import ExpiryNotification from "../models/ExpiryNotification.js";

export const EXPIRY_WINDOW_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Compute whole days remaining until expiryDate relative to today's start of day.
 * Negative values indicate the document has already expired.
 */
export const computeDaysRemaining = (expiryDate) => {
  const now = new Date();
  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const exp = new Date(expiryDate);
  const expStart = Date.UTC(exp.getUTCFullYear(), exp.getUTCMonth(), exp.getUTCDate());
  return Math.round((expStart - todayStart) / DAY_MS);
};

/**
 * Evaluate all approved buses and sync ExpiryNotification records
 * for any document expiring within 30 days or already expired.
 */
export const runBusDocumentExpiryCheck = async () => {
  try {
    const approvedBuses = await Bus.find({ approvalStatus: "approved" }).select(
      "_id busNumber busName serviceProviderId documents"
    );

    const activeKeys = [];
    const now = new Date();

    for (const bus of approvedBuses) {
      if (!Array.isArray(bus.documents)) continue;

      for (const doc of bus.documents) {
        if (!doc.expiryDate) continue;
        const daysRemaining = computeDaysRemaining(doc.expiryDate);

        if (daysRemaining <= EXPIRY_WINDOW_DAYS) {
          const severity = daysRemaining < 0 ? "expired" : "expiring_soon";
          activeKeys.push({ busId: bus._id, documentType: doc.documentType });

          await ExpiryNotification.findOneAndUpdate(
            { busId: bus._id, documentType: doc.documentType },
            {
              $set: {
                busNumber: bus.busNumber,
                busName: bus.busName || null,
                serviceProviderId: bus.serviceProviderId,
                documentLabel: doc.documentLabel,
                expiryDate: doc.expiryDate,
                daysRemaining,
                severity,
                lastCheckedAt: now,
              },
            },
            { upsert: true, new: true }
          );
        }
      }
    }

    // Remove stale notifications whose documents were renewed or buses removed
    if (activeKeys.length === 0) {
      await ExpiryNotification.deleteMany({});
    } else {
      await ExpiryNotification.deleteMany({
        $nor: activeKeys.map((k) => ({
          busId: k.busId,
          documentType: k.documentType,
        })),
      });
    }

    console.log(
      `[ExpiryChecker] Daily document check completed: ${activeKeys.length} expiring/expired document alert(s) active.`
    );
    return { checkedAt: now, activeAlerts: activeKeys.length };
  } catch (err) {
    console.error("[ExpiryChecker] Error running daily document check:", err.message);
    return { checkedAt: new Date(), error: err.message };
  }
};

let schedulerHandle = null;

/**
 * Start the automated daily document expiry check (runs immediately + every 24h).
 */
export const startExpiryScheduler = () => {
  runBusDocumentExpiryCheck();
  if (!schedulerHandle) {
    schedulerHandle = setInterval(runBusDocumentExpiryCheck, DAY_MS);
  }
};
