import { createStep, createWorkflow } from '@mastra/core/workflows';
import { email, z } from 'zod';
import { emailTypeCheckerTool } from '../tools';
import { emailResponderAgent, knowledgeBaseCheckerAgent } from '../agents';
import { loadSkillContext } from '../utils/skill_loader';






// Step 1: Classify email type
const classifyEmailStep = createStep({
  id: 'classify-email',
  description: 'Classifies the email type using the emailTypeChecker tool',
  inputSchema: z.object({
    subject: z.string(),
    body: z.string(),
    threadId: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
  }),
  outputSchema: z.object({
    category: z.string(),
    type: z.string(),
    subject: z.string(),
    body: z.string(),
    threadId: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
  }),
  execute: async ({ inputData }) => {
    const { subject, body, sender, recipient, threadId } = inputData;

    // Ensure you are calling the TOOL, not the AGENT
    if (!emailTypeCheckerTool.execute) {
      throw new Error("emailTypeChecker tool missing execute method");
    }

    const result = (await emailTypeCheckerTool.execute(
      { subject, body, sender, recipient, threadId },
      {} as any
    )) as { 
      category: string;
      type: string;
    };

    return { 
      ...inputData, 
      category: result.category,
      type: result.type
    };
  },
});


// Step 2: Retrieve relevant knowledge (RAG)
const retrieveKnowledgeStep = createStep({
  id: 'retrieve-knowledge',
  description: 'Retrieves relevant knowledge or template for the email type',
  inputSchema: z.object({
    type: z.string(),
    category: z.string(),
    subject: z.string(),
    body: z.string(),
    threadId: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
  }),
  outputSchema: z.object({
    knowledgeBase: z.string(), // Changed from knowledgeFormat to knowledge
    type: z.string(),
    category: z.string(),
    subject: z.string(),
    body: z.string(),
    threadId: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional()
  }),
  execute: async ({ inputData }) => {
    const { type, category, subject, body, sender, recipient, threadId } = inputData;


    console.log("\n\nInput to retrieveKnowledgeStep:", inputData);

    const prompt = `
      email subject: ${subject || 'No subject provided'}
      email body: ${body}
      email category: ${category}
      email type: ${type || 'Not specified'} 

      threadId: ${threadId}
      sender: ${sender}
      
      Please search the knowledge base for information specifically related to this ${category} context.
    `;

    
    const response = await knowledgeBaseCheckerAgent.generate([
        { role: 'user', content: prompt },
      ],
      {
        memory: {
          thread: {
            id: threadId!,
            title: sender!,
            metadata: { 
              category: category,
              type: type,
            },
          },
          resource: sender!,
        }
      }
    );


    // Match the outputSchema key exactly
    return { 
        ...inputData, 
        knowledgeBase: response.text || "No relevant knowledge found." // Mapping 'knowledgeBase' to 'knowledgeBase'
    };
  },
});
  

// Step 3: Load SKILL.md and generate reply
const generateReplyStep = createStep({
  id: 'generate-reply',
  description: 'Generates a reply using the email responder agent with SKILL.md context',
  inputSchema: z.object({
    category: z.string(),
    type: z.string(),
    subject: z.string(),
    body: z.string(),
    threadId: z.string(),
    knowledgeBase: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
  }),
  outputSchema: z.object({
    reply: z.string(),
    category: z.string(),
    type: z.string(),
    subject: z.string(),
    body: z.string(),
    threadId: z.string(),
    knowledgeBase: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
  }),
  execute: async ({ inputData }) => {

    if (!emailResponderAgent) {
      throw new Error('Email Responder agent not found')
    }
    const { subject, body, sender, recipient, threadId, category, type, knowledgeBase } = inputData;

    console.log("\n\nInput to generateReplyStep:", inputData);

    // Gets both Global + Category in one string
    const combinedSkills = loadSkillContext(category.toLowerCase());

    const prompt = `
      ### YOUR SKILLS AND WORKFLOW:
      ${combinedSkills}

      ### CUSTOMER EMAIL:
      ${body}

      ### EMAIL SUBJECT 
      ${subject}

      threadId: ${threadId}
      sender: ${sender}

      ## EMAIL CATEGORY: ${category}
      ## EMAIL TYPE: ${type}
      ## RELEVANT KNOWLEDGE (KNOWLEDGEBASE) TO USE:
      ${knowledgeBase}
    `;


    const response = await emailResponderAgent.generate([
        { role: 'user', content: prompt },
      ],
      {
        memory: {
          thread: {
            id: threadId!,
            title: sender!,
            metadata: { 
              category: category,
              type: type,
            },
          },
          resource: sender!,
        }
      }
    );

    return {
      ...inputData, 
      reply: response.text,
    };
  },
});



export const emailWorkflow = createWorkflow({
  id: 'email-workflow',
  inputSchema: z.object({
    subject: z.string(),
    body: z.string(),
    threadId: z.string(),
    sender: z.string(),
    recipient: z.string().optional(),
  }),
  outputSchema: z.object({
    reply: z.string(),
  }),
})
  .then(classifyEmailStep)
  .then(retrieveKnowledgeStep)
  .then(generateReplyStep)
  .commit();
