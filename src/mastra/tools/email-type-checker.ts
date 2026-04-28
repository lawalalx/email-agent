import "dotenv/config";
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { emailTypeCheckerAgent } from '../agents/email-type-checker';
import { mastra } from '../index';



export const emailTypeCheckerTool = createTool({
  id: 'EmailTypeChecker-tool',
  description: 'Classify the type of an email based on its content',
  inputSchema: z.object({
    subject: z.string(),
    body: z.string(),
    threadId: z.string(), // REQUIRED
    sender: z.string().optional(),
    recipient: z.string().optional(),
  }),
  outputSchema: z.object({
    category: z.string(),
    type: z.string(),
  }),
  execute: async (inputData) => {
    const { subject, body, sender, recipient, threadId } = inputData;
    
    const prompt = `
      Subject: ${subject}
      From: ${sender}
      Message: ${body}
      Thread ID: ${threadId}
      Recipient: ${recipient}
    `;

    const response = await emailTypeCheckerAgent.generate(
      [{ role: 'user', content: prompt }],
      {
        memory: {
          thread: {
            id: threadId,
            title: sender || 'Unknown Sender',
            metadata: { 
              category: 'email' 
            },
          },
          resource: sender!,
        },
        structuredOutput: {
          schema: z.object({
            category: z.string(),
            type: z.string(),
          }),
        },
      }
    );

    let parsed = response.object;

    return {
      category: parsed.category,
      type: parsed.type
    };
  },
});
