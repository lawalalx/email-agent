
import "dotenv/config";

import express, { type Request, type Response } from "express";
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import { fileURLToPath } from "url";
import path from "path";
import { z } from 'zod'

import { mastra } from "./mastra";
import uploadRoute from "../src/mastra/core/rag/routes/upload.route"
import docsRoute from "../src/mastra/core/rag/routes/docs.route";
import categoriesRoute from "../src/mastra/core/rag/routes/categories.route";
import ragSearchRoute from "../src/mastra/core/rag/routes/rag-search.route";
import knowledgeBaseCheckerRoute from "../src/mastra/core/rag/routes/knowledge-base-checker.route";
import { createDocsTable } from "../src/mastra/core/rag/db";
import { formatThreadHistory } from "./utils/fetch_records";
import { getResponsesGroupedByThread } from "./mastra/db/emailResponses";
import type { MastraDBMessage } from "@mastra/core/memory";
import type { MastraMessagePart } from "@mastra/core/agent";
import { emailResponderAgent } from "./mastra/agents";
import { v4 as uuidv4 } from 'uuid';
import { saveEmailAgentResponse } from "./mastra/db/emailResponses";
import { StructuredOutputProcessor } from "@mastra/core/processors";

const app = express();

// Ensure docs table exists
createDocsTable().catch(console.error);
const PORT = process.env.PORT || 3000;



// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// RAG API routes
app.use("/api/upload", uploadRoute);
app.use("/api/docs", docsRoute);
app.use("/api/categories", categoriesRoute);
app.use("/api/rag", ragSearchRoute);
app.use("/api/knowledge-base", knowledgeBaseCheckerRoute);

// Swagger setup
const swaggerDefinition = {
  openapi: "3.0.0",
  info: {
    title: "FirstBank Email Agent API",
    version: "1.0.0",
    description: "API for advanced Outlook email response agent.",
  },
  servers: [
    {
      url: "http://localhost:" + PORT,
    },
  ],
};


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const swaggerOptions = {
  swaggerDefinition,
  apis: [
    __filename,
    path.join(__dirname, 'mastra/core/rag/routes/upload.route.ts'),
    path.join(__dirname, 'mastra/core/rag/routes/docs.route.ts'),
    path.join(__dirname, 'mastra/core/rag/routes/categories.route.ts'),
    path.join(__dirname, 'mastra/core/rag/routes/rag.route.ts'),
    path.join(__dirname, 'mastra/core/rag/routes/knowledge-base-checker.route.ts'),
    path.join(__dirname, 'mastra/core/rag/routes/rag-search.route.ts'),
  ],
};
const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));


/**
 * @swagger
 * /email/reply:
 *   post:
 *     summary: Generate a reply to an email
 *     tags: [Email Agent]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               subject:
 *                 type: string
 *                 example: "Account Enquiry"
 *               body:
 *                 type: string
 *                 example: "I want to make enquiry about my account"
 *               sender:
 *                 type: string
 *                 example: "customer@email.com"
 *               recipient:
 *                 type: string
 *                 example: "support@firstbank.com"
 *               threadId:
 *                 type: string
 *                 example: "thread-id-123"
 *     responses:
 *       200:
 *         description: Successfully generated the empathetic email response
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success:
 *                   type: boolean
 *                   example: true
 *                 emailResponse:
 *                   type: string
 *                   example: "Dear Customer, Thank you for reaching out to FirstBank. We understand you'd like more information regarding your account. Based on our current policies..."
 *                 category:
 *                   type: string
 *                   example: "enquiry"
 *                 type:
 *                   type: string
 *                   example: "account information"
 *                 threadId:
 *                   type: string
 *                   example: "thread-id-123"
 *       500:
 *         description: Internal Server Error or Structured Output failure
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Invalid response format from agent"
 *                 details:
 *                   type: string
 *                   example: "Structured output validation failed: expected object, received undefined"
 */
app.post("/email/reply", async (req: Request, res: Response) => {
  try {
    const { subject, body, sender, recipient, threadId } = req.body;
    console.log('[POST /email/reply] incoming', { subject, sender, recipient, threadId });

    // Determine effective threadId: if client requests a new thread or doesn't provide one, generate it
    const effectiveThreadId = (!threadId) ? `thread-${uuidv4()}` : threadId;

    const agent = mastra.getAgentById('email-responder-agent');

    // 2. Build context-aware prompt
      const prompt = `
        A customer sent the following email:
        Subject: ${subject || 'No subject provided'}
        Message: ${body || 'No body provided'}
        Sender: ${sender}
        Recipient: ${recipient}
        threadId: ${effectiveThreadId}

        Please classify the email and generate a response following your system instructions.
      `;
  
      // 3. Generate response with thread and metadata scoping
      const result = await agent.generate(
        [
          { role: 'user', content: prompt },
        ],
        {
          memory: {
            thread: {
                    id: effectiveThreadId
                  },
            // Resource usually maps to the unique user or conversation ID
                  resource: effectiveThreadId, 
          },
          structuredOutput: {
            schema: z.object({
              emailResponse: z.string(),
              category: z.string(), // Change from z.array to z.string
              type: z.string(),     // Change from z.array to z.string
            }),
          },
          
        },
      );
    
    const passedData = result.object as any;

    if (!passedData || !passedData.emailResponse) {
      return res.status(500).json({ error: "Invalid response format" });
    }

    // Persist lightweight record for quick history/inspection
    try {
      await saveEmailAgentResponse({
        messageId: `msg-${uuidv4()}`,
        threadId: effectiveThreadId,
        emailType: passedData.category || 'general',
        sender: sender || 'unknown',
        timeReceived: new Date().toISOString(),
        emailBody: body || '',
      });
      console.log(`[POST /email/reply] saved response for thread=${effectiveThreadId}`);
    } catch (e) {
      console.warn('Failed to save email response to store', e);
    }

    return res.status(200).json({
      success: true,
      emailResponse: passedData.emailResponse,
      category: passedData.category,
      type: passedData.type,
      threadId: effectiveThreadId,
    });
      
  } catch (error: any) {
    console.error("Email Reply Error:", error.message);
    return res.status(500).json({
      error: "Failed to process email response",
      details: error.message
    });
  }
});





/**
 * @swagger
 * /api/email/history/{threadId}:
 *   get:
 *     summary: Retrieve conversation history using Agent Memory
 *     tags: [Email Agent]
 *     parameters:
 *       - in: path
 *         name: threadId
 *         required: true
 *         schema:
 *           type: string
 *         description: Unique thread ID for the conversation
 *       - in: query
 *         name: limit
 *         required: false
 *         schema:
 *           type: integer
 *           example: 50
 *         description: Number of messages to return (max 200)
 *       - in: query
 *         name: includeSystem
 *         required: false
 *         schema:
 *           type: boolean
 *           example: false
 *         description: Include system/tool messages
 *     responses:
 *       200:
 *         description: Conversation history retrieved successfully
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 threadId:
 *                   type: string
 *                 count:
 *                   type: integer
 *                 hasMore:
 *                   type: boolean
 *                 history:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       id:
 *                         type: string
 *                       role:
 *                         type: string
 *                         example: user
 *                       content:
 *                         type: string
 *                       createdAt:
 *                         type: string
 *                         format: date-time
 *       400:
 *         description: Invalid threadId
 *       404:
 *         description: No history found
 *       500:
 *         description: Server error
 */
app.get("/api/email/history/:threadId", async (req: Request, res: Response) => {
  try {
    const { threadId } = req.params;
    const limit = Number(req.query.limit || 100);
    const includeSystem = req.query.includeSystem === 'true' || req.query.includeSystem === true;
    console.log('[GET /api/email/history/:threadId] incoming', { threadId, limit, includeSystem });
    const agent = mastra.getAgentById('email-responder-agent');
    const memory = await agent.getMemory();


    if (!memory) {
      return res.status(500).json({ error: "Agent memory is not available." });
    }

    const { messages } = await memory.recall({ threadId: threadId!, perPage: false });

    if (!messages || messages.length === 0) {
      return res.status(404).json({ error: "Thread not found" });
    }

    // Filter messages according to includeSystem flag
    const meaningful = (messages || []).filter((m: any) => {
      if (includeSystem) return true;
      // keep only user and assistant messages when includeSystem=false
      if (m.role === 'user' || m.role === 'assistant') return true;
      return false;
    });

    // Build a cleaned history list (most recent first)
    const cleaned = meaningful
      .slice(-limit)
      .map((m: any) => {
        // extract readable text
        const getText = (msg: any) => {
          if (!msg) return '';
          if (typeof msg.content === 'string') return msg.content;
          if (msg.content?.content) return msg.content.content;
          if (Array.isArray(msg.content?.parts)) {
            return msg.content.parts
              .filter((p: any) => p.type === 'text')
              .map((p: any) => p.text)
              .join('\n');
          }
          return '';
        };

        let text = getText(m);

        // if assistant message and structured output exists, prefer that human text
        const assistantStructuredFromMeta = m.content?.metadata?.structuredOutput || undefined;
        if (m.role === 'assistant' && assistantStructuredFromMeta && assistantStructuredFromMeta.emailResponse) {
          text = assistantStructuredFromMeta.emailResponse;
        }

        // also prefer parsed structured output that we attached earlier
        if (m.role === 'assistant' && m.assistantStructured && m.assistantStructured.emailResponse) {
          text = m.assistantStructured.emailResponse;
        }

        // For assistant messages, try to pull structured output
        let assistantStructured: any = undefined;
        if (m.role === 'assistant') {
          assistantStructured = m.content?.metadata?.structuredOutput || undefined;
        }

        return {
          id: m.id,
          role: m.role,
          text: text,
          createdAt: m.createdAt,
          assistantStructured: assistantStructured,
        };
      })
      .reverse();

    console.log(`[GET /api/email/history/:threadId] returning ${cleaned.length} messages for thread=${threadId}`);

    return res.status(200).json({
      threadId,
      count: cleaned.length,
      hasMore: false,
      history: cleaned,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});



/**
 * @swagger
 * /api/email/history:
 *   get:
 *     summary: Get global email history grouped by threads
 *     description: Retrieves the most recent email threads, parses the agent's tool executions and reasoning, and returns a structured history.
 *     tags: [Email Agent]
 *     responses:
 *       200:
 *         description: A list of formatted thread histories
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 totalThreads:
 *                   type: integer
 *                   example: 5
 *                 data:
 *                   type: array
 *                   items:
 *                     type: object
 *                     properties:
 *                       emailThreadId:
 *                         type: string
 *                         example: "thread-id-123"
 *                       senderEmail:
 *                         type: string
 *                         example: "customer@email.com"
 *                       recipientEmail:
 *                         type: string
 *                         example: "support@firstbank.com"
 *                       subject:
 *                         type: string
 *                         example: "ATM not working"
 *                       emailCategory:
 *                         type: string
 *                         example: "atm"
 *                       senderEmailBody:
 *                         type: string
 *                         example: "I tried to withdraw cash but the ATM failed."
 *                       aiReply:
 *                         type: string
 *                         example: "We apologize for the inconvenience. Please provide the ATM location..."
 *                       dateReceived:
 *                         type: string
 *                         format: date-time
 *                         example: "2026-04-18T05:49:24.696Z"
 *                       toolsExecuted:
 *                         type: array
 *                         items:
 *                           type: string
 *                         example: ["emailTypeChecker", "knowledgeBase"]
 *                       agentCalled:
 *                         type: string
 *                         example: "email-responder-agent"
 *       500:
 *         description: Internal server error
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 error:
 *                   type: string
 *                   example: "Failed to fetch global history"
 */
app.get("/api/email/history", async (_req: Request, res: Response) => {
  try {
    const agent = mastra.getAgentById("email-responder-agent");
    const memory = await agent.getMemory();

    if (!memory) {
      return res.status(500).json({ error: "Agent memory is not available." });
    }

    // Fetch all threads globally
    const { threads } = await memory.listThreads({
      perPage: false,
      orderBy: { field: "createdAt", direction: "DESC" },
    });

    console.log(`Found ${threads.length} threads in memory.`);

    if (!threads || threads.length === 0) {
      return res.status(200).json({ totalThreads: 0, data: [] });
    }

    // Filter out any threads that don't have a valid id
    const validThreads = threads.filter((t: any) => t && t.id);
    console.log(`Using ${validThreads.length} valid threads (filtered).`);

    // Process threads and retrieve message histories for each thread
    const globalHistory = await Promise.all(
      validThreads.map(async (thread: any) => {
        const { messages } = await memory.recall({
          threadId: thread.id,
          perPage: false,
        });

        // Log messages for debugging
        console.log(`Thread ${thread.id} has messages:`, JSON.stringify(messages, null, 2));

        // Build cleaned messages array (user + assistant only)
        const meaningful = (messages || []).filter((m: any) => m.role === 'user' || m.role === 'assistant');
        const cleanedMessages = meaningful.map((m: any) => {
          const getText = (msg: any) => {
            if (!msg) return '';
            if (typeof msg.content === 'string') return msg.content;
            if (msg.content?.content) return msg.content.content;
            if (Array.isArray(msg.content?.parts)) {
              return msg.content.parts
                .filter((p: any) => p.type === 'text')
                .map((p: any) => p.text)
                .join('\n');
            }
            return '';
          };

          let txt = getText(m);
          const assistantStructured = m.content?.metadata?.structuredOutput || m.assistantStructured || undefined;
          if (m.role === 'assistant' && assistantStructured && assistantStructured.emailResponse) txt = assistantStructured.emailResponse;

          return {
            id: m.id,
            role: m.role,
            text: txt,
            createdAt: m.createdAt,
            assistantStructured: assistantStructured,
          };
        });

        const summary = formatThreadHistory(messages, thread.id);

        return {
          ...summary,
          messages: cleanedMessages.reverse(),
        };
      })
    );

    return res.status(200).json({
      totalThreads: globalHistory.length,
      data: globalHistory,
    });
  } catch (error: any) {
    console.error("Global History Error:", error.message);
    return res.status(500).json({ error: "Failed to fetch global history" });
  }
});


/**
 * DB-backed global history grouped by threadId (canonical counts/messages)
 */
app.get('/api/email/history/db', async (_req: Request, res: Response) => {
  try {
    const grouped = await getResponsesGroupedByThread();
    return res.status(200).json({ totalThreads: grouped.length, data: grouped });
  } catch (err: any) {
    console.error('DB-backed history error:', err?.message || err);
    return res.status(500).json({ error: 'Failed to fetch DB-backed history' });
  }
});



app.use("/api/upload", uploadRoute);

/**
 * @swagger
 * /:
 *   get:
 *     summary: Health check endpoint
 *     tags: [Health]
 *     responses:
 *       200:
 *         description: Server is running
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 */
app.get("/", (_req: Request, res: Response) => {
  res.json({ message: "I am alive!" });
});



// Start server
app.listen(PORT, () => {
  console.log(`Server is running on http://localhost:${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});
