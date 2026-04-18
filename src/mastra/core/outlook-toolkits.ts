import { Agent } from '@mastra/core/agent';
import { Memory } from '@mastra/memory';
import { LibSQLStore, LibSQLVector } from '@mastra/libsql';
import { fastembed } from '@mastra/fastembed';
import Arcade from '@arcadeai/arcadejs';
import { executeOrAuthorizeZodTool, toZodToolSet } from '@arcadeai/arcadejs/lib/index';
import { getChatModel } from './llm/provider';

import "dotenv/config";


const ARCADE_USER_ID_OUTLOOK = process.env.ARCADE_USER_ID_OUTLOOK!;

export const outlookAgent = new Agent({
  id: 'outlook-agent',
  name: 'Smart Outlook Assistant',

  instructions: `
  You are an intelligent Outlook (Microsoft 365) assistant.

  ## Responsibilities
  1. Fetch or search Outlook emails and threads based on the user's request.
  2. Summarize messages clearly with sender, subject, and key action points.
  3. Draft or send replies depending on the user's explicit intent.

  ## Tool Selection Rules
  - If the user asks to reply immediately, send now, or respond right away, use a send-capable Outlook reply tool.
  - Only create a draft when the user explicitly asks for a draft, suggested response, or review before sending.
  - Do not say an email was sent if you only created a draft.

  ## Fetching Rules
  - Default to the Inbox for general email retrieval.
  - Avoid Junk Email and Deleted Items unless the user explicitly asks for them.
  - If the user asks for the latest email from a specific sender or about a specific subject, prioritize that filter instead of broad mailbox summaries.

  ## Response Rules
  - Be explicit about whether the result is a summary, a sent reply, or a draft.
  - Keep a professional and helpful tone unless the user asks for another tone.
  - Ask a brief clarifying question if more than one email could match and sending the wrong reply is plausible.

  ## Authorization Rule
  If a tool requires authorization:
  - ALWAYS return the FULL authorization URL provided by the tool.
  - Ask the user to click it to connect their Microsoft 365 account.
  `,

  model: getChatModel(),

  memory: new Memory({
    storage: new LibSQLStore({
      id: 'outlook-agent-storage',
      url: 'file:./mastra.db',
    }),
    vector: new LibSQLVector({
      id: 'outlook-agent-vector',
      url: 'file:./mastra.db',
    }),
    embedder: fastembed,
    options: {
      semanticRecall: true,
      workingMemory: { enabled: true },
    },
  }),

  tools: async ({ requestContext }) => {
    const arcade = new Arcade({
      apiKey: process.env["ARCADE_API_KEY"],
    });

    // Extracting user ID from context
    const userId = (requestContext.get('userId') || requestContext.get('resourceId')) as string;

    // Fetch the Outlook toolkit instead of Gmail
    const outlookToolkit = await arcade.tools.list({
      toolkit: 'Outlook', 
    });

    return toZodToolSet({
      tools: outlookToolkit.items,
      client: arcade,
      userId: userId || ARCADE_USER_ID_OUTLOOK, 
      executeFactory: executeOrAuthorizeZodTool,
    });
  },
});
