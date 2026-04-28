import { createVectorQueryTool } from '@mastra/rag'
import { ModelRouterEmbeddingModel } from '@mastra/core/llm'

export { emailTypeCheckerTool } from './email-type-checker';
export { knowledgeBaseCheckerTool } from './knowledge-base-checker';
export { retrieveContextTool } from './retrieve-context-tool';




// Create a tool for semantic search over the paper embeddings
const vectorQueryTool = createVectorQueryTool({
  vectorStoreName: process.env.VECTOR_STORE_ID!,
  indexName: process.env.VECTOR_INDEX_NAME!,
  model: new ModelRouterEmbeddingModel(`openai/${process.env.OPENAI_EMBEDDING_MODEL}`),
})

export { vectorQueryTool };
