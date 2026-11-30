import mongoose from "mongoose";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import User from "../models/User.js";
import Route from "../models/Route.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.resolve(__dirname, "../.env") });

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/bus_services_db";

export const seedRoutes = async () => {
  try {
    console.log("Connecting to MongoDB at:", MONGO_URI.replace(/:([^@]+)@/, ":****@"));
    await mongoose.connect(MONGO_URI);
    console.log("MongoDB Connected Successfully.");

    // Find admin user or platform employee to associate as creator/approver
    let admin = await User.findOne({ role: "admin" });
    let platformEmp = await User.findOne({ role: "platform_employee" });

    if (!admin) {
      console.log("No admin found. Creating fallback admin reference...");
      admin = await User.findOne();
    }

    const creatorId = platformEmp ? platformEmp._id : admin._id;
    const adminId = admin ? admin._id : creatorId;

    const SAMPLE_ROUTES = [
      {
        routeName: "Kannur - Thalassery Coastal Highway (Ordinary)",
        routeCode: "RTE-KNR-TLS-ORD",
        serviceCategory: "intra_district",
        serviceType: "ordinary",
        operatingState: "Kerala",
        operatingDistrict: "Kannur",
        originStand: {
          name: "Kannur Old Bus Stand",
          cityOrTown: "Kannur",
          district: "Kannur",
          state: "Kerala",
        },
        destinationStand: {
          name: "Thalassery New Bus Stand",
          cityOrTown: "Thalassery",
          district: "Kannur",
          state: "Kerala",
        },
        viaRoute: "Via Thana, Thottada, Edakkad, Dharmadom",
        totalDistanceKm: 22,
        estimatedDuration: "50 mins",
        stops: [
          { stopOrder: 1, stopName: "Kannur Old Bus Stand", isMajorStop: true, fareStage: 1 },
          { stopOrder: 2, stopName: "Thana Junction", isMajorStop: false, fareStage: 2 },
          { stopOrder: 3, stopName: "Thottada", isMajorStop: false, fareStage: 3 },
          { stopOrder: 4, stopName: "Chala", isMajorStop: false, fareStage: 4 },
          { stopOrder: 5, stopName: "Edakkad Town", isMajorStop: true, fareStage: 5 },
          { stopOrder: 6, stopName: "Muzhappilangad Drive-In Beach", isMajorStop: false, fareStage: 6 },
          { stopOrder: 7, stopName: "Dharmadom Bridge", isMajorStop: true, fareStage: 7 },
          { stopOrder: 8, stopName: "Chirakkara", isMajorStop: false, fareStage: 8 },
          { stopOrder: 9, stopName: "Thalassery New Bus Stand", isMajorStop: true, fareStage: 9 },
        ],
        approvalStatus: "approved",
        createdBy: creatorId,
        approvedBy: adminId,
        approvedAt: new Date(),
      },
      {
        routeName: "Kannur - Thalassery Limited Stop Express (LS)",
        routeCode: "RTE-KNR-TLS-LS",
        serviceCategory: "intra_district",
        serviceType: "limited_stop",
        operatingState: "Kerala",
        operatingDistrict: "Kannur",
        originStand: {
          name: "Kannur Old Bus Stand",
          cityOrTown: "Kannur",
          district: "Kannur",
          state: "Kerala",
        },
        destinationStand: {
          name: "Thalassery New Bus Stand",
          cityOrTown: "Thalassery",
          district: "Kannur",
          state: "Kerala",
        },
        viaRoute: "Via NH 66 Coastal Bypass",
        totalDistanceKm: 22,
        estimatedDuration: "35 mins",
        stops: [
          { stopOrder: 1, stopName: "Kannur Old Bus Stand", isMajorStop: true, fareStage: 1 },
          { stopOrder: 2, stopName: "Thana Junction", isMajorStop: true, fareStage: 2 },
          { stopOrder: 3, stopName: "Edakkad Town", isMajorStop: true, fareStage: 3 },
          { stopOrder: 4, stopName: "Dharmadom Bridge", isMajorStop: true, fareStage: 4 },
          { stopOrder: 5, stopName: "Thalassery New Bus Stand", isMajorStop: true, fareStage: 5 },
        ],
        approvalStatus: "approved",
        createdBy: creatorId,
        approvedBy: adminId,
        approvedAt: new Date(),
      },
      {
        routeName: "Kannur - Thalassery Fast Passenger Direct (FP)",
        routeCode: "RTE-KNR-TLS-FP",
        serviceCategory: "intra_district",
        serviceType: "fast_passenger",
        operatingState: "Kerala",
        operatingDistrict: "Kannur",
        originStand: {
          name: "Kannur Old Bus Stand",
          cityOrTown: "Kannur",
          district: "Kannur",
          state: "Kerala",
        },
        destinationStand: {
          name: "Thalassery New Bus Stand",
          cityOrTown: "Thalassery",
          district: "Kannur",
          state: "Kerala",
        },
        viaRoute: "Via NH 66 Direct Highway Corridor",
        totalDistanceKm: 22,
        estimatedDuration: "28 mins",
        stops: [
          { stopOrder: 1, stopName: "Kannur Old Bus Stand", isMajorStop: true, fareStage: 1 },
          { stopOrder: 2, stopName: "Edakkad Town", isMajorStop: true, fareStage: 2 },
          { stopOrder: 3, stopName: "Thalassery New Bus Stand", isMajorStop: true, fareStage: 3 },
        ],
        approvalStatus: "approved",
        createdBy: creatorId,
        approvedBy: adminId,
        approvedAt: new Date(),
      },
      {
        routeName: "Kannur - Iritty Hill Highway Shuttle",
        routeCode: "RTE-KNR-IRTY-REQ",
        serviceCategory: "intra_district",
        serviceType: "limited_stop",
        operatingState: "Kerala",
        operatingDistrict: "Kannur",
        originStand: {
          name: "Kannur Old Bus Stand",
          cityOrTown: "Kannur",
          district: "Kannur",
          state: "Kerala",
        },
        destinationStand: {
          name: "Iritty Bus Stand",
          cityOrTown: "Iritty",
          district: "Kannur",
          state: "Kerala",
        },
        viaRoute: "Via Chalode, Mattannur Airport Junction",
        totalDistanceKm: 42,
        estimatedDuration: "1 hr 10 mins",
        stops: [
          { stopOrder: 1, stopName: "Kannur Old Bus Stand", isMajorStop: true, fareStage: 1 },
          { stopOrder: 2, stopName: "Chalode Town", isMajorStop: true, fareStage: 2 },
          { stopOrder: 3, stopName: "Mattannur Airport Jn", isMajorStop: true, fareStage: 3 },
          { stopOrder: 4, stopName: "Uliyil", isMajorStop: false, fareStage: 4 },
          { stopOrder: 5, stopName: "Iritty Bus Stand", isMajorStop: true, fareStage: 5 },
        ],
        approvalStatus: "pending_approval",
        createdBy: creatorId,
        approvedBy: null,
      },
    ];

    for (const r of SAMPLE_ROUTES) {
      await Route.findOneAndUpdate({ routeCode: r.routeCode }, r, { upsert: true, new: true });
      console.log(`Upserted route: ${r.routeCode} [${r.approvalStatus}]`);
    }

    console.log("Predefined routes seeded successfully!");
    process.exit(0);
  } catch (err) {
    console.error("Route seed error:", err);
    process.exit(1);
  }
};

seedRoutes();

