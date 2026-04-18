// routes/upload.route.ts
import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs-extra";
import { v4 as uuidv4 } from "uuid";
import { processAndStore } from "../process-and-store";

const router = express.Router();

// Storage config
const upload = multer({
  dest: "uploads/",
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB
  fileFilter: (req, file, cb) => {
    const allowed = ["pdf", "txt", "csv"];
    const ext = file.originalname.split(".").pop()?.toLowerCase();

    if (!ext || !allowed.includes(ext)) {
      return cb(new Error("Only PDF, TXT, CSV allowed"));
    }
    cb(null, true);
  },
});

/**
 * @swagger
 * /api/upload:
 *   post:
 *     summary: Upload and index a document into vector DB
 *     description: Supports PDF, TXT, CSV files. Automatically chunks, embeds, and stores in MongoDB vector store.
 *     tags:
 *       - RAG
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - file
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               category:
 *                 type: string
 *                 example: policies
 *     responses:
 *       200:
 *         description: File processed and indexed successfully
 *       400:
 *         description: Invalid input
 *       500:
 *         description: Server error
 */
router.post("/", upload.single("file"), async (req, res) => {
  try {
    const file = req.file;
    const category = req.body.category || "general";

    if (!file) {
      return res.status(400).json({
        success: false,
        error: "No file uploaded",
      });
    }

    const docId = uuidv4();
    const filePath = path.resolve(file.path);

    const result = await processAndStore({
      filePath,
      category,
      docId,
    });

    // cleanup
    await fs.remove(filePath);

    return res.json({
    ...result,
    success: true, // This will now overwrite result.success if it exists
    docId,
    category,
});
  } catch (err: any) {
    console.error(err);

    return res.status(500).json({
      success: false,
      error: err.message || "Upload failed",
    });
  }
});

export default router;
