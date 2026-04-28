import express from "express";
import { knowledgeBaseCheckerAgent } from "../../../agents/knowledge-base-checker";

const router = express.Router();


/**
 * @swagger
 * /api/knowledge-base/check-knowledge-base-agent:
 *   post:
 *     summary: email the Knowledge Base Agent with context
 *     description: Send a email along with a thread ID and optional category/type to get a context-aware response from the banking knowledge base.
 *     tags: [KnowledgeBase]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - threadId
 *             properties:
 *               subject:
 *                 type: string
 *                 description: The subject of the email.
 *                 example: "Account Reactivation Inquiry"
 *               email:
 *                 type: string
 *                 description: The user's question or prompt.
 *                 example: "How do I reactivate a dormant account?"
 *               threadId:
 *                 type: string
 *                 description: Unique identifier for the conversation thread.
 *                 example: "thread_998877"
 *               category:
 *                 type: string
 *                 description: Predefined category (Enquiry, Complaint, or Request).
 *                 example: "Enquiry"
 *               type:                 
 *                 type: string
 *                 description: Specific sub-type under the category.
 *                 example: "Account Reactivation / Update"
 *     responses:
 *       200:
 *         description: Agent response retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                 result:
 *                   type: string
 *                 threadId:
 *                   type: string
 *                 category:
 *                   type: string
 *       400:
 *         description: Missing required fields (email or threadId)
 *       500:
 *         description: Internal server error
 */
router.post("/check-knowledge-base-agent", async (req, res) => {
  try {
    const { subject, email, threadId, category, type } = req.body;

    // 1. Validation
    if (!email) return res.status(400).json({ success: false, error: "email required" });
    if (!threadId) return res.status(400).json({ success: false, error: "threadId required for context tracking" });

    // 2. Build context-aware prompt
    const prompt = `
      email subject: ${subject || 'No subject provided'}
      email body: ${email}
      email category: ${category}
      email type: ${type || 'Not specified'} 
      
      Please search the knowledge base for information specifically related to this ${category} context.
    `;

    // 3. Generate response with thread and metadata scoping
    const result = await knowledgeBaseCheckerAgent.generate(
      [
        { role: 'user', content: prompt },
      ],
      {
        memory: {
          thread: {
            id: threadId,
            // Store the category and type in the thread metadata for future recall
            metadata: { 
                category: category,
                type: type || null 
            },
          },
          // Resource usually maps to the unique user or conversation ID
          resource: threadId, 
        }
      }
    );

    res.json({ 
        success: true, 
        result: result.text, // Extracting text from result
        threadId,
        category 
    });

  } catch (err: any) {
    console.error("Knowledge Check Error:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});

export default router;
