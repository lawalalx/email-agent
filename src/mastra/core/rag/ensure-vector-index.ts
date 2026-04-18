import { vectorStore, INDEX_NAME } from "./vector-store";

export async function ensureVectorIndex() {
  console.log(`📌 Ensuring vector index "${INDEX_NAME}" exists...`);

  await vectorStore.createIndex({
    indexName: INDEX_NAME,
    dimension: 1536,  // must match your embedding model
  });

  console.log(`✅ Vector index "${INDEX_NAME}" is ready`);
}
