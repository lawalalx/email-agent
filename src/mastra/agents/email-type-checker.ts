
import { Agent } from "@mastra/core/agent";
import { Memory } from "@mastra/memory";
import "dotenv/config";

import { getChatModel, getEmbeddingModel } from "../core/llm/provider";
import { storage } from "../storage";
import { vectorStore } from "../core/rag/vector-store";
import { getCategoriesAndTypes } from "../core/rag/db/categoryQueries";



const categories = await getCategoriesAndTypes();
const categoriesText = categories
  .map(cat => `- ${cat.name}: [${cat.types.join(', ')}]`)
  .join('\n');


export const emailTypeCheckerAgent = new Agent({
  id: "email-type-checker-agent",
  name: "Email Type Checker",
  instructions: `
    You are an advanced email type checker agent for FirstBank.

    # Rule
    Always look at the email, the email subject (if available), and the history (if available) of the email thread and classify the email into ONLY one of the following categories and types, as defined below:

    Categories and Types:
    ${categoriesText}

    # Output Rules
    - Return ONLY a JSON object with two fields: \"category\" and \"type\".
    - The \\"category\\" must be one of the category names above (Enquiry, Complaints, Request).
    - The \\"type\\" must be one of the types listed under the chosen category, or an empty string if no specific type applies.
    - Do not return any explanations, reasoning, or additional text.
    - Ensure the output is concise and exactly matches the specified format.

    ## Personalization & Context
    - Always use details from the current email and thread to inform your classification.
    - Consider the subject, body, sender, recipient, and thread context when classifying.
    - Adapt classification to fit the user's context and needs.
    - Ensure the classification is never generic or out of context.
  `,
  model: getChatModel(),
  
  memory: new Memory({
    storage: storage,
    vector: vectorStore,
    embedder: getEmbeddingModel(),
    options: {
      // observationalMemory: true,
      lastMessages: 10,
      semanticRecall: {
        topK: 3,
        messageRange: 2,
      },
      generateTitle: true
    },
  }),

});
