import "dotenv/config";

import express, { type Request, type Response } from "express";
import swaggerJsdoc from "swagger-jsdoc";
import swaggerUi from "swagger-ui-express";
import { fileURLToPath } from "url";

import { mastra } from "./mastra";
import { addEmailType, listEmailTypes } from "./mastra/db/emailTypes";
import { getEmailAgentResponses } from "./mastra/db/emailResponses";
import { emailWorkflow } from "./mastra/workflows/email-workflow";
import { formatThreadHistory } from "./utils/fetch_records";

const app = express();
const PORT = process.env.PORT || 3000;


// Middleware
app.use(express.json());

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
const swaggerOptions = {
  swaggerDefinition,
  apis: [__filename],
};
const swaggerSpec = swaggerJsdoc(swaggerOptions);
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));


/**
 * @swagger
 * /email/reply:
 *   post:
 *     summary: Generate a reply to an email
 *     tags: [Email]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               subject:
 *                 type: string
 *                 example: "ATM not working"
 *               body:
 *                 type: string
 *                 example: "I tried to withdraw cash but the ATM failed."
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
 *         description: The generated reply and metadata
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 aiReply:
 *                   type: string
 *                   example: "Thank you for reaching out regarding the ATM issue. We apologize for the inconvenience you experienced while trying to withdraw cash. To assist you further, could you please provide the location of the ATM and any error messages you encountered? This information will help us resolve the issue more effectively. Best regards, Olanrewaju Lawal"
 *                 dateReceived:
 *                   type: string
 *                   format: date-time
 *                   example: "2026-04-17T12:34:56.789Z"
 *                 senderEmailBody:
 *                   type: string
 *                   example: "I tried to withdraw cash but the ATM failed."
 *                 emailThread:
 *                   type: string
 *                   example: "thread-id-123"
 *                 senderEmail:
 *                   type: string
 *                   example: "customer@email.com"
 *                 recipientEmail:
 *                   type: string
 *                   example: "support@firstbank.com"
 *                 subject:
 *                   type: string
 *                   example: "ATM not working"
 *                 emailCategory:
 *                   type: string
 *                   example: "atm"
 *                 stepsExecuted:
 *                   type: array
 *                   items:
 *                     type: string
 *                   example: ["classify-email", "retrieve-knowledge", "generate-reply"]
 */
app.post("/email/reply", async (req: Request, res: Response) => {
  try {
    const { subject, body, sender, recipient, threadId } = req.body;

    const workflow = mastra.getWorkflow('emailWorkflow');
    const run = await workflow.createRun(
      threadId
    );
    const result = await run.start({ 
      inputData: { subject, body, sender, recipient, threadId } 
    });

    if (result.status === 'success' && result.result) {
      const data = result.result as any; 

      return res.status(200).json({
        aiReply: data.reply,
        dateReceived: new Date().toISOString(),
        senderEmailBody: data.body || body,
        emailThread: data.threadId || threadId,
        senderEmail: data.sender || sender,
        recipientEmail: data.recipient || recipient,
        subject: data.subject || subject || 'No Subject',
        emailCategory: data.emailType || 'general',
        stepsExecuted: result.stepExecutionPath || [],
      });
    }

    // Handle non-success states cleanly
    return res.status(500).json({ 
      error: "Workflow did not complete successfully",
      status: result.status 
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
 * /api/email-type:
 *   post:
 *     summary: Create a new email type and script
 *     tags: [Email Types]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               type:
 *                 type: string
 *                 example: "custom_type"
 *               script:
 *                 type: string
 *                 example: "Custom script for this type."
 *     responses:
 *       201:
 *         description: Email type created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 message:
 *                   type: string
 *                 type:
 *                   type: string
 *                 script:
 *                   type: string
 */
app.post("/api/email-type", (req: Request, res: Response) => {
  const { type, script } = req.body;
  if (!type || !script) {
    return res.status(400).json({ error: "type and script are required" });
  }
  addEmailType(type, script);
  res.status(201).json({ message: "Email type created", type, script });
});



/**
 * @swagger
 * /api/email-types:
 *   get:
 *     summary: List all email types and scripts
 *     tags: [Email Types]
 *     responses:
 *       200:
 *         description: List of email types
 *         content:
 *           application/json:
 *             schema:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   type:
 *                     type: string
 *                   script:
 *                     type: string
 */
app.get("/api/email-types", (_req: Request, res: Response) => {
  res.json(listEmailTypes());
});






/**
 * @swagger
 * /api/email/history/{threadId}:
 *   get:
 *     summary: Retrieve conversation history using Agent Memory
 *     tags: [Email]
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
    const agent = mastra.getAgentById('email-responder-agent');
    const memory = await agent.getMemory();


    if (!memory) {
      return res.status(500).json({ error: "Agent memory is not available." });
    }

    const { messages } = await memory.recall({ threadId: threadId!, perPage: 100 });

    if (!messages || messages.length === 0) {
      return res.status(404).json({ error: "Thread not found" });
    }

    const formatted = formatThreadHistory(messages, threadId as string);
    return res.status(200).json(formatted);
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
 *     tags: [Email]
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
app.get("/api/email/history", async (req: Request, res: Response) => {
  try {
    const agent = mastra.getAgentById('email-responder-agent');
    const memory = await agent.getMemory();

    if (!memory) {
      return res.status(500).json({ error: "Agent memory is not available." });
    }

    // 1. Get all unique threads from storage
    const { threads } = await memory.listThreads({
      perPage: 20, // Adjust as needed
      orderBy: { field: 'createdAt', direction: 'DESC' }
    });

    // 2. Map through threads and get the full history for each
    const globalHistory = await Promise.all(
      threads.map(async (t: any) => {
        const { messages } = await memory.recall({ threadId: t.id, perPage: false });
        return formatThreadHistory(messages, t.id);
      })
    );

    return res.status(200).json({
      totalThreads: threads.length,
      data: globalHistory
    });
  } catch (error: any) {
    console.error("Global History Error:", error.message);
    res.status(500).json({ error: "Failed to fetch global history" });
  }
});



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
