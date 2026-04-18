import { createStep, createWorkflow } from '@mastra/core/workflows';
import { z } from 'zod';
import { emailTypeChecker } from '../tools/email-type-checker';
import { knowledgeBase, type EmailType } from '../tools/knowledge-base';
import { emailResponderAgent } from '../agents/email-agent';
import { memoryDefaultOptions } from '@mastra/core/memory';





// Step: Generate reply using the agent directly
const generateReplyStep = createStep({
  id: 'generate-reply',
  description: 'Generates a reply using the email responder agent',
  inputSchema: z.object({
    subject: z.string(),
    body: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
    threadId: z.string().optional(),
  }),
  outputSchema: z.object({
    reply: z.string(),
    subject: z.string(),
    body: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
    threadId: z.string().optional(),
    emailType: z.string().optional(),
  }),
  execute: async ({ inputData }) => {
    const { subject, body, sender, recipient, threadId } = inputData;
    
    const prompt = `
      Subject: ${subject}
      From: ${sender || 'Unknown'}
      Message: ${body}
      Thread ID: ${threadId || 'N/A'}
      
      Please process this email using your tools and compose the final response.
    `;

    // Calling the agent
    const response = await emailResponderAgent.generate([
      { role: 'user', content: prompt },
    ],
    {
      memory: {
        thread: {
          id: threadId || `thread-${Date.now()}`,
          title: sender || 'Unknown Sender',
          metadata: { category: 'email' },
        },
        resource: threadId || `resource-${Date.now()}`,
      }
    }
    );

    // console.log("\n\nAgent response:", response);

    return {
      reply: response.text,
      subject,
      body,
      sender,
      recipient,
      threadId,
      emailType: 'general', // Defaulted since classification is skipped
    };
  },
});



export const emailWorkflow = createWorkflow({
  id: 'email-workflow',
  inputSchema: z.object({
    subject: z.string(),
    body: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
    threadId: z.string().optional(),
  }),
  outputSchema: z.object({
    reply: z.string(),
  }),
})
  .then(generateReplyStep)
  .commit();







// // Step 1: Classify email type
// const classifyEmailStep = createStep({
//   id: 'classify-email',
//   description: 'Classifies the email type using the emailTypeChecker tool',
//   inputSchema: z.object({
//     subject: z.string(),
//     body: z.string(),
//     sender: z.string().optional(),
//     recipient: z.string().optional(),
//     threadId: z.string().optional(),
//   }),
//   outputSchema: z.object({
//     emailType: z.string(),
//     subject: z.string(),
//     body: z.string(),
//     sender: z.string().optional(),
//     recipient: z.string().optional(),
//     threadId: z.string().optional(),
//   }),
//   execute: async ({ inputData }) => {
//     const emailType = await emailTypeChecker.classify(inputData);
//     return { ...inputData, emailType };
//   },
// });

// // Step 2: Retrieve relevant knowledge
// const retrieveKnowledgeStep = createStep({
//   id: 'retrieve-knowledge',
//   description: 'Retrieves relevant knowledge or template for the email type',
//   inputSchema: z.object({
//     emailType: z.string(),
//     subject: z.string(),
//     body: z.string(),
//     sender: z.string().optional(),
//     recipient: z.string().optional(),
//     threadId: z.string().optional(),
//   }),
//   outputSchema: z.object({
//     knowledge: z.string(),
//     emailType: z.string(),
//     subject: z.string(),
//     body: z.string(),
//     sender: z.string().optional(),
//     recipient: z.string().optional(),
//     threadId: z.string().optional(),
//   }),
//   execute: async ({ inputData }) => {
//     const knowledge = await knowledgeBase.getRelevantKnowledge(inputData.emailType as EmailType, inputData);
//     return { ...inputData, knowledge };
//   },
// });


// // Step 3: Generate reply using the agent
// const generateReplyStep = createStep({
//   id: 'generate-reply',
//   description: 'Generates a reply using the email responder agent',
//   inputSchema: z.object({
//     knowledge: z.string(),
//     emailType: z.string(),
//     subject: z.string(),
//     body: z.string(),
//     sender: z.string().optional(),
//     recipient: z.string().optional(),
//     threadId: z.string().optional(),
//   }),
//   outputSchema: z.object({
//     reply: z.string(),
//     knowledge: z.string(),
//     emailType: z.string(),
//     subject: z.string(),
//     body: z.string(),
//     sender: z.string().optional(),
//     recipient: z.string().optional(),
//     threadId: z.string().optional(),
//   }),

//   execute: async ({ inputData }) => {
//     const { subject, body, sender, recipient, threadId, knowledge, emailType } = inputData;
//     const prompt = `Email Type: ${emailType}\nKnowledge: ${knowledge}\nSubject: ${subject}\nBody: ${body}\nSender: ${sender || ''}\nRecipient: ${recipient || ''}\nThread: ${threadId || ''}\nCompose a reply as per the agent's instructions.`;
//     const response = await emailResponderAgent.generate([
//       { role: 'user', content: prompt },
//     ]);

//     return {
//       reply: response.text,
//       knowledge,
//       emailType,
//       subject,
//       body,
//       sender,
//       recipient,
//       threadId,
//     };
//   },
// });

// export const emailWorkflow = createWorkflow({
//   id: 'email-workflow',
//   inputSchema: z.object({
//     subject: z.string(),
//     body: z.string(),
//     sender: z.string().optional(),
//     recipient: z.string().optional(),
//     threadId: z.string().optional(),
//   }),
//   outputSchema: z.object({
//     reply: z.string(),
//   }),
// })
//   .then(classifyEmailStep)
//   .then(retrieveKnowledgeStep)
//   .then(generateReplyStep)
//   .commit();
