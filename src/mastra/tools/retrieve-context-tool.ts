import { createTool } from '@mastra/core/tools';
import { z } from 'zod';
import { retrieveContext } from '../core/rag/retrieve';



export const retrieveContextTool = createTool({
  id: 'retrieve-context-tool',
  description: 'Retrieve and rerank relevant knowledge chunks for a given query, using category and type filters if provided, using the RAG pipeline.',
  inputSchema: z.object({
    transform_query: z.string().describe("The transformed and expanded search query."),
    original_email: z.string().describe("The original email content that is being analyzed for context retrieval."),
    category: z.string()
    .transform((val) => val.trim().toLowerCase())
    .optional().describe("The category of documents to search under (optional)."),
    type: z.string()
    .transform((val) => val.trim().toLowerCase())
    .optional().describe("The type of documents to search under (optional)."),
  }),
  outputSchema: z.object({
    topChunk: z.string().describe("The most relevant retrieved chunk, or an empty string if none found"),
    allChunks: z.array(z.string()).describe("All retrieved chunks, ordered by relevance"),
  }),
  
    execute: async ({ transform_query, original_email, category, type }: { transform_query: string; original_email: string; category?: string; type?: string }) => {
      console.log("\n\n[retrieveContextTool] Transformed Query received:", transform_query);
      console.log("[retrieveContextTool] Original Email Content:", original_email);
      console.log("[retrieveContextTool] Filters: Category =", category, ", Type =", type, "\n");

      const results = await retrieveContext(transform_query, { category, type });

      const allChunks = Array.isArray(results)
        ? results.map((r: any) => r.result?.metadata?.text || r.metadata?.text || r.text || '')
            .filter(text => text.length > 0) // Remove empty strings
        : [];

      console.log("[retrieveContextTool] Retrieval was called");
      console.log("[retrieveContextTool] Top chunk found:", allChunks[0] ? "Yes" : "No");
      console.log("[retrieveContextTool] Top chunk content:",  allChunks[0] ? allChunks[0] : "No chunk retrieved");
      
      return {
        topChunk: allChunks[0] || 'NOT_FOUND',
        allChunks,
      };
    },
});
