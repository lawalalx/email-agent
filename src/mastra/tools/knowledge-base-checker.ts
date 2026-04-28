// Agentic knowledge base stub for mastra
// Replace with a real retrieval-augmented generation or knowledge agent
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'
import { mastra } from '../index';

export const knowledgeBaseCheckerTool = createTool({
  id: 'KnowledgeBaseChecker-tool',
  description: 'Retrieve relevant information, policies, or templates based on the classified email type and context',
  inputSchema: z.object({
    category: z.string(),
    type: z.string(),
    subject: z.string(),
    body: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
    threadId: z.string().optional(),
  }),
  outputSchema: z.object({
    knowledgeBase: z.string(),
  }),
  execute: async (
    inputData: {
    category: string;
    type: string;
    subject: string;
    body: string;
    sender?: string;
    recipient?: string;
    threadId?: string;
  }): Promise<{ knowledgeBase: string }> => {
    const { category, type, subject, body, sender, recipient, threadId } = inputData;

    const prompt = `
      email subject: ${subject || 'No subject provided'}
      email body: ${body}
      email category: ${category}
      email type: ${type || 'Not specified'} 
      
      Please search the knowledge base for information specifically related to this ${category} context.
    `;


    const agent = mastra.getAgent('knowledgeBaseCheckerAgent');
    if (!agent) {
      throw new Error('Knowledge Base Checker Agent not found');
    }

    const response = await agent.generate([
      { role: 'user', content: prompt },
      ],
      {
        memory: {
          thread: {
            id: threadId!,
            title: sender!,
            metadata: { 
              category: category,
              type: type
            },
          },
          resource: sender!,
        }
      }
    );
    
    console.log("\n\nKnowledge base response for email type:", type, "\n", response.text);
    return {
      knowledgeBase: response.text || 'No relevant knowledge found',
    }
  },
})
