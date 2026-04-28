import express from "express";
import { retrieveContext } from "../retrieve";

const router = express.Router();

/**
 * @swagger
 * /api/rag/search:
 *   post:
 *     summary: Query the RAG vector store and rerank results
 *     tags: [RAG]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               query:
 *                 type: string
 *     responses:
 *       200:
 *         description: Reranked relevant chunks and docs
 */
router.post("/search", async (req, res) => {
  try {
    const { query } = req.body;
    if (!query) return res.status(400).json({ success: false, error: "Query required" });
    const results = await retrieveContext(query);
    res.json({ success: true, results });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
