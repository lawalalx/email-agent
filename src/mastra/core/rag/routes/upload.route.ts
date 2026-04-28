import express from "express";
import multer from "multer";
import path from "path";
import fs from "fs-extra";
import { v4 as uuidv4 } from "uuid";
import { processAndStore } from "../process-and-store";
import { insertDocMetadata } from "../db";
import { getCategoriesAndTypes } from "../db/categoryQueries";

const router = express.Router();


// Helper to build a fast lookup map for categories/types from DB
async function buildCategoryMap() {
  const categories = await getCategoriesAndTypes();
  return new Map(
    categories.map((cat) => [
      cat.name.toLowerCase(),
      {
        ...cat,
        typesSet: new Set((cat.types || []).map((t) => t.toLowerCase())),
      },
    ])
  );
}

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
 * 🔍 Validation Helper (async, DB-driven)
 */
async function validateCategoryAndType(category?: string, type?: string) {
  if (!category) {
    return { error: "Category is required" };
  }
  const CATEGORY_MAP = await buildCategoryMap();
  const cat = CATEGORY_MAP.get(category.toLowerCase());
  if (!cat) {
    return {
      error: "Invalid category",
      validCategories: Array.from(CATEGORY_MAP.keys()),
    };
  }
  if (type) {
    if (!cat.typesSet.has(type.toLowerCase())) {
      return {
        error: "Invalid type for selected category",
        validTypes: Array.from(cat.typesSet),
      };
    }
  }
  return { cat };
}

/**
 * @swagger
 * /api/upload:
 *   post:
 *     summary: Upload documents or text for processing
 *     description: |
 *       Upload one or more files (PDF, TXT, CSV) OR plain text.
 *       Users MUST select a category and optionally a type from predefined values returned by `/api/upload/categories`.
 *       
 *       ⚠️ You cannot send both files and text in the same request.
 *     tags:
 *       - RAG
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - category
 *             properties:
 *               files:
 *                 type: array
 *                 items:
 *                   type: string
 *                   format: binary
 *                 description: Upload one or more files (PDF, TXT, CSV)
 *               text:
 *                 type: string
 *                 description: Plain text input instead of file upload
 *               category:
 *                 type: string
 *                 description: Must be one of the predefined categories from /categories
 *                 example: Enquiry
 *               type:
 *                 type: string
 *                 description: Must be one of the predefined types under the selected category
 *                 example: Account Enquiry
 *     responses:
 *       200:
 *         description: Successfully processed
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               count: 1
 *               results:
 *                 - docId: "123e4567-e89b-12d3-a456-426614174000"
 *                   category: "Enquiry"
 *                   type: "Account Enquiry"
 *       400:
 *         description: Invalid input
 *         content:
 *           application/json:
 *             examples:
 *               invalidCategory:
 *                 summary: Invalid category
 *                 value:
 *                   success: false
 *                   error: "Invalid category"
 *                   validCategories: ["enquiry", "complaints", "request"]
 *               invalidType:
 *                 summary: Invalid type
 *                 value:
 *                   success: false
 *                   error: "Invalid type for selected category"
 *                   validTypes: ["Account Enquiry", "BVN"]
 *               missingInput:
 *                 summary: No input
 *                 value:
 *                   success: false
 *                   error: "Provide either files or text"
 *               bothInputs:
 *                 summary: Both inputs provided
 *                 value:
 *                   success: false
 *                   error: "Provide either files OR text, not both"
 *       500:
 *         description: Server error
 */
router.post("/", upload.array("files"), async (req, res) => {
  try {
    const { category, type, text } = req.body;
    const files = req.files as Express.Multer.File[];

    // ✅ Validate category/type (async)
    const validation = await validateCategoryAndType(category, type);
    if ("error" in validation) {
      return res.status(400).json({ success: false, ...validation });
    }

    // ✅ Validate input mode
    if ((!files || files.length === 0) && !text) {
      return res.status(400).json({
        success: false,
        error: "Provide either files or text",
      });
    }

    if (files?.length && text) {
      return res.status(400).json({
        success: false,
        error: "Provide either files OR text, not both",
      });
    }

    const results = [];

    /**
     * 📂 Handle file uploads
     */
    if (files?.length) {
      for (const file of files) {
        const docId = uuidv4();
        const ext = path.extname(file.originalname);
        const newPath = path.resolve(file.path + ext);

        await fs.move(file.path, newPath, { overwrite: true });

        const result = await processAndStore({
          filePath: newPath,
          category,
          type: type || null,
          docId,
        });

        await insertDocMetadata({
          docId,
          originalName: file.originalname,
          filePath: newPath,
          category,
          type: type || null,
          title: file.originalname,
          size: file.size,
        });

        await fs.remove(newPath);
        results.push({
          ...result,
          category,
          type: type || null,
        });
      }
    }

    /**
     * 📝 Handle text upload
     */
    if (text) {
      const docId = uuidv4();
      const filename = `text_${Date.now()}.txt`;
      const tempPath = path.resolve("uploads", filename);

      await fs.outputFile(tempPath, text);

      const result = await processAndStore({
        filePath: tempPath,
        category,
        type: type || null,
        docId,
      });

      await insertDocMetadata({
        docId,
        originalName: filename,
        filePath: tempPath,
        category,
        type: type || null,
        title: filename,
        size: Buffer.byteLength(text, "utf-8"),
      });

      await fs.remove(tempPath);
      
      results.push({
        ...result,
        category,
        type: type || null,
      });
    }

    return res.json({
      success: true,
      count: results.length,
      results,
    });
  } catch (err: any) {
    console.error(err);
    return res.status(500).json({
      success: false,
      error: err.message || "Upload failed",
    });
  }
});


/**
 * @swagger
 * /api/upload/categories:
 *   get:
 *     summary: Get predefined categories and types
 *     description: Returns all available categories and their corresponding types for UI selection.
 *     tags:
 *       - RAG
 *     responses:
 *       200:
 *         description: List of categories and types
 *         content:
 *           application/json:
 *             example:
 *               success: true
 *               categories:
 *                 - name: "Enquiry"
 *                   types:
 *                     - "Account Enquiry"
 *                     - "BVN"
 *                 - name: "Complaints"
 *                   types:
 *                     - "Unauthorized Withdrawal"
 *                     - "POS Dispense error"
 */
router.get("/categories", async (_req, res) => {
  const categories = await getCategoriesAndTypes();
  res.json({
    success: true,
    categories,
  });
});

export default router;
