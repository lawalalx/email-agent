// vector-store.ts
import { MongoDBVector } from "@mastra/mongodb";

import "dotenv/config";

export const vectorStore = new MongoDBVector({
  id: "mongodb-vector",
  uri: process.env.MONGO_URI!,
  dbName: process.env.MONGO_DB_NAME!,
});

export const INDEX_NAME = "rag_documents";

export async function initVectorStore() {
  await vectorStore.createIndex({
    indexName: INDEX_NAME,
    dimension: 1536, // match embedding model
  });
}
