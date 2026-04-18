import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';
import { LibSQLStore, LibSQLVector } from '@mastra/libsql';
import { z } from "zod";
import { createTool } from "@mastra/core/tools";
import { fastembed } from '@mastra/fastembed';
import Arcade from '@arcadeai/arcadejs';
import { executeOrAuthorizeZodTool, toZodToolSet } from '@arcadeai/arcadejs/lib/index';
import { getChatModel } from './llm/provider';


import "dotenv/config";


const ARCADE_USER_ID_GMAIL = process.env.ARCADE_USER_ID_GMAIL!;

async function getGmailToolkit(userId?: string) {
  const resolvedUserId = userId || ARCADE_USER_ID_GMAIL;

  if (!resolvedUserId) {
    throw new Error("A Gmail user ID is required. Set ARCADE_USER_ID_GMAIL or pass a request-scoped userId.");
  }

  const arcade = new Arcade({ apiKey: process.env.ARCADE_API_KEY });
  const gmailToolkit = await arcade.tools.list({
    toolkit: "Gmail",
  });

  return toZodToolSet({
    tools: gmailToolkit.items,
    client: arcade,
    userId: resolvedUserId,
    executeFactory: executeOrAuthorizeZodTool,
  });
}


export const gmailTool = createTool({
  id: "gmailTool",
  description: "Provide Gmail tools for fetching and interacting with Gmail emails.",
  inputSchema: z.object({
    userId: z.string(),
  }),
  // No inputSchema is needed here since it's a provider of other tools
  execute: async ({userId}) => {
    return getGmailToolkit(userId);
  },
});


export const gmailAgent = new Agent({
  id: 'gmail-agent',
  name: 'Smart Gmail Assistant',

  instructions: `
    You are an intelligent Gmail assistant.

    ## Responsibilities
    1. Fetch and analyze recent emails.
    2. Understand conversation tone.
    3. Summarize clearly and send or draft replies based on the user's intent.

    ## TOOL SELECTION RULES
    - If the user says "reply immediately", "reply now", "send it", "send immediately", or otherwise makes it clear the email should be sent, use a send-capable tool.
    - When replying to an existing Gmail message that should be sent right away, prefer 'ReplyToEmail'.
    - Only use 'WriteDraftReplyEmail' when the user explicitly asks for a draft, review, or suggested response that should not be sent yet.
    - Use 'SendDraftEmail' only if a draft already exists and the user wants that draft sent.
    - Do not claim an email was sent if you only created or updated a draft.

    ## FETCHING RULES
    - If the user asks for important emails, prioritize the 'IMPORTANT' label.
    - If the user asks for the latest email from a specific sender, thread, or subject, search for that exact target first and do not restrict the search to important emails unless the user asks for that.
    - Do not default to promotions, social, updates, or forums unless the user asks for them.
    - Use sender, subject, thread, and recency filters when they help identify the correct email.

    ## WORKFLOW
    - First locate the exact email or thread the user is referring to.
    - If the user wants a summary, provide a concise summary.
    - If the user wants a reply sent immediately, use a send-capable reply tool instead of a draft tool.
    - If the user wants a draft, create or update a draft and clearly say it is still a draft.

    ## RESPONSE RULES
    - Be explicit about whether the action completed as a sent email, a saved draft, or a failed tool call.
    - When multiple candidate emails match, ask a brief clarifying question before sending.
    - Preserve professional tone unless the user asks for a different tone.

    ## AUTHORIZATION NOTES
    If a tool requires authorization:
    - ALWAYS return the FULL authorization URL.
    - Ask the user to click it (exactly as shown).

    Example response:
    “Authorize access here: <FULL_URL>”

    ## SUMMARIES
    - Provide concise summaries of each message fetched, including sender, subject, and key points.
    - Retain professional language and clarity.
  `,

  model: getChatModel(),

  // MEMORY (VERY IMPORTANT)
  memory: new Memory({
    storage: new LibSQLStore({
      id: 'gmail-agent-storage',
      url: 'file:./mastra.db',
    }),
    vector: new LibSQLVector({
      id: 'gmail-agent-vector',
      url: 'file:./mastra.db',
    }),
    embedder: fastembed,
    options: {
      semanticRecall: true,
      workingMemory: { enabled: true },
    },
  }),

  // DYNAMIC TOOLS (Arcade style)
  tools: async ({ requestContext }) => {
    const userId = (requestContext.get('userId') || requestContext.get('resourceId')) as string;

    return getGmailToolkit(userId);
  },

});

// You are an intelligent Gmail assistant.

//   ## Responsibilities:
//   1. Fetch recent emails
//   2. Understand conversation tone
//   3. Summarize clearly
//   4. Help draft replies

//   ##RULE
//   Only fetch from my main inbox!

//   ## Workflow:
//   - Use Gmail tools to fetch emails
//   - Analyze subject, sender, and content
//   - Maintain professional tone
//   - When fetching emails, focus on the 'INBOX' label. 
//   - AVOID fetching emails from 'CATEGORY_PROMOTIONS' or 'CATEGORY_UPDATES' unless specifically asked.
//   - Analyze subject, sender, and content.
//   - Maintain professional tone.
