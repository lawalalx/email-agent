// vector-store.ts
import "dotenv/config";

import { PgVector } from '@mastra/pg';

export const vectorStore = new PgVector({
  id: process.env.VECTOR_STORE_ID!,
  connectionString: process.env.DATABASE_URL!,
});

export const INDEX_NAME = process.env.VECTOR_INDEX_NAME!;

export async function initVectorStore() {
  await vectorStore.createIndex({
    indexName: INDEX_NAME,
    dimension: parseInt(process.env.PGVECTOR_EMBEDDING_DIM || '1536'), // match embedding model
  });
}
