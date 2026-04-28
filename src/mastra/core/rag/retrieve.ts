// retrieve.ts
import { embed } from "ai";
import { vectorStore, INDEX_NAME } from "./vector-store";
import { getChatModel, getEmbeddingModel } from "../llm/provider";

import {
  rerankWithScorer,
  MastraAgentRelevanceScorer,
} from "@mastra/rag";

export async function retrieveContext(
  query: string, 
  filters: { category?: string; type?: string } = {}
) {
  const { embedding } = await embed({
    model: getEmbeddingModel(),
    value: query,
  });

  const initialResults = await vectorStore.query({
    indexName: INDEX_NAME,
    queryVector: embedding,
    topK: 10,
    filter: {
      ...(filters.category ? { category: filters.category } : {}),
      ...(filters.type ? { type: filters.type } : {}),
    },
  });

  const relevanceProvider = new MastraAgentRelevanceScorer("relevance-scorer", getChatModel() as any);
  const reranked = await rerankWithScorer({
    results: initialResults,
    query,
    scorer: relevanceProvider,
    options: {
      weights: {
        semantic: 0.5,
        vector: 0.3,
        position: 0.2,
      },
      topK: 5,
    },
  });

  return reranked;
}

