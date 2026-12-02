import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import multer from "multer";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BUS_UPLOADS_DIR = path.resolve(__dirname, "../uploads/bus-documents");

// Ensure upload directory exists
if (!fs.existsSync(BUS_UPLOADS_DIR)) {
  fs.mkdirSync(BUS_UPLOADS_DIR, { recursive: true });
}

export const ALLOWED_DOC_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "application/pdf",
];

export const ALLOWED_DOC_EXTENSIONS = [".jpg", ".jpeg", ".png", ".pdf"];

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(BUS_UPLOADS_DIR)) {
      fs.mkdirSync(BUS_UPLOADS_DIR, { recursive: true });
    }
    cb(null, BUS_UPLOADS_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeField = file.fieldname.replace(/[^a-zA-Z0-9_-]/g, "_");
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
    cb(null, `${safeField}-${uniqueSuffix}${ext}`);
  },
});

const fileFilter = (req, file, cb) => {
  const mime = (file.mimetype || "").toLowerCase();
  const ext = path.extname(file.originalname || "").toLowerCase();

  if (!ALLOWED_DOC_MIME_TYPES.includes(mime) || !ALLOWED_DOC_EXTENSIONS.includes(ext)) {
    const err = new Error(
      `Invalid file type for "${file.originalname}". Only JPG, JPEG, PNG, and PDF files (image/jpeg, image/png, application/pdf) are allowed.`
    );
    err.statusCode = 400;
    return cb(err, false);
  }

  cb(null, true);
};

const busDocumentUploader = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB per document
    files: 6,
  },
}).fields([
  { name: "rc_certificate", maxCount: 1 },
  { name: "insurance_certificate", maxCount: 1 },
  { name: "fitness_certificate", maxCount: 1 },
  { name: "puc_certificate", maxCount: 1 },
  { name: "bus_permit", maxCount: 1 },
  { name: "road_tax_receipt", maxCount: 1 },
]);

/**
 * Express middleware wrapping Multer so file filter & size errors return clean 400 JSON.
 */
export const uploadBusDocumentsMiddleware = (req, res, next) => {
  busDocumentUploader(req, res, (err) => {
    if (!err) return next();

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(400).json({
          success: false,
          message: "One of the uploaded files exceeds the 10 MB size limit.",
        });
      }
      return res.status(400).json({
        success: false,
        message: `File upload error: ${err.message}`,
      });
    }

    return res.status(err.statusCode || 400).json({
      success: false,
      message: err.message || "Invalid file upload.",
    });
  });
};
