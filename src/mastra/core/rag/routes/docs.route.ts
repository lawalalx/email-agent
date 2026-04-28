/**
 * @swagger
 * tags:
 *   - name: Docs
 *     description: Document management endpoints
 * /api/docs:
 *   get:
 *     summary: List all documents
 *     tags: [Docs]
 *     responses:
 *       200:
 *         description: List of documents
 *   delete:
 *     summary: Delete multiple documents
 *     tags: [Docs]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               docIds:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Success
 * /api/docs/{docId}:
 *   get:
 *     summary: Get/download a document by ID
 *     tags: [Docs]
 *     parameters:
 *       - in: path
 *         name: docId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Document metadata or file
 *   delete:
 *     summary: Delete a document by ID
 *     tags: [Docs]
 *     parameters:
 *       - in: path
 *         name: docId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Success
 *   put:
 *     summary: Update/replace a document (file or text)
 *     tags: [Docs]
 *     parameters:
 *       - in: path
 *         name: docId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               text:
 *                 type: string
 *               category:
 *                 type: string
 *               type:
 *                 type: string
 *               title:
 *                 type: string
 *     responses:
 *       200:
 *         description: Success
 */
import express from "express";
import path from "path";
import fs from "fs-extra";
import { getAllDocs, getDocById, deleteDocById, updateDocMetadata } from "../db";
import { processAndStore } from "../process-and-store";

const router = express.Router();

// Get all docs
router.get("/", async (_req, res) => {
  try {
    const docs = await getAllDocs();
    res.json({ success: true, docs });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Get/download a doc by ID
router.get("/:docId", async (req, res) => {
  try {
    const doc = await getDocById(req.params.docId);
    if (!doc) return res.status(404).json({ success: false, error: "Not found" });
    // If file exists, send as download, else send metadata
    if (doc.file_path && await fs.pathExists(doc.file_path)) {
      return res.download(doc.file_path, doc.original_name);
    }
    res.json({ success: true, doc });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete a doc by ID
router.delete("/:docId", async (req, res) => {
  try {
    await deleteDocById(req.params.docId);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Delete multiple docs by IDs
router.delete("/", async (req, res) => {
  try {
    const { docIds } = req.body;
    if (!Array.isArray(docIds)) return res.status(400).json({ success: false, error: "docIds must be array" });
    for (const id of docIds) await deleteDocById(id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Update/replace a doc (file or text)
router.put("/:docId", async (req, res) => {
  try {
    const { category, type, title, text } = req.body;
    // For file update, expect multipart/form-data
    const file = req.file;
    let filePath = file ? file.path : undefined;
    if (text) {
      filePath = path.resolve("uploads", `text_update_${Date.now()}.txt`);
      await fs.outputFile(filePath, text);
    }
    if (!filePath) return res.status(400).json({ success: false, error: "No file or text provided" });
    // Re-index and update metadata
    await processAndStore({ filePath, category, type, docId: req.params.docId, reindex: true });
    await updateDocMetadata(req.params.docId, { category, type, title });
    if (text) await fs.remove(filePath);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
