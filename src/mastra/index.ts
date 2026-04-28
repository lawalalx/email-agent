import "dotenv/config";

import { Mastra } from '@mastra/core/mastra';
import { PinoLogger } from '@mastra/loggers';
import { LibSQLStore } from '@mastra/libsql';
import { DuckDBStore } from "@mastra/duckdb";
import { MemoryPG, WorkflowsPG, ScoresPG, AgentsPG, SkillsPG } from '@mastra/pg'
import { MastraCompositeStore } from '@mastra/core/storage';
import { Observability, DefaultExporter, CloudExporter, SensitiveDataFilter } from '@mastra/observability';
import { emailWorkflow } from './workflows/email-workflow';
import { storage } from "./storage";
import { emailTypeCheckerTool, knowledgeBaseCheckerTool, retrieveContextTool } from "./tools";
import { emailTypeCheckerAgent, emailResponderAgent, knowledgeBaseCheckerAgent } from "./agents";


export const mastra = new Mastra({
  workflows: { emailWorkflow },
  agents: { emailResponderAgent, knowledgeBaseCheckerAgent, emailTypeCheckerAgent },
  tools: {
    emailTypeCheckerTool,
    knowledgeBaseCheckerTool,
    retrieveContextTool
  },
  storage: storage,
  logger: new PinoLogger({
    name: 'Mastra',
    level: 'info',
  }),
  observability: new Observability({
    configs: {
      default: {
        serviceName: 'mastra',
        exporters: [
          new DefaultExporter(), // Persists traces to storage for Mastra Studio
          new CloudExporter(), // Sends observability data to hosted Mastra Studio (if MASTRA_CLOUD_ACCESS_TOKEN is set)
        ],
        spanOutputProcessors: [
          new SensitiveDataFilter(), // Redacts sensitive data like passwords, tokens, keys
        ],
      },
    },
  }),
});
