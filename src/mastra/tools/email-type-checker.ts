import { openai } from '@ai-sdk/openai';
import { generateText } from 'ai';
import "dotenv/config";
import { createTool } from '@mastra/core/tools'
import { z } from 'zod'

export interface EmailTypeCheckerInput {
  subject: string;
  body: string;
  sender?: string;
  recipient?: string;
  thread?: string;
}

// export const emailTypeChecker = {
//   async classify({ subject, body, sender, recipient, thread }: EmailTypeCheckerInput): Promise<string> {
//     // Few-shot prompt for robust LLM classification
//     const prompt = `You are an expert email classifier for a bank. Classify the email into one of these categories: complaint, atm, account_opening, general.

//     Return ONLY the category label (one of: 
//       complaint, 
//       atm, 
//       account_opening, 
//       general
//     ).

//     Examples:
//     Subject: ATM not working\nBody: I tried to withdraw cash but the ATM failed.\nCategory: atm
//     Subject: My ATM card was swallowed\nBody: The ATM ate my card.\nCategory: atm
//     Subject: Open Account\nBody: I want to open a new account.\nCategory: account_opening
//     Subject: Complaint about ATM\nBody: The ATM ate my card.\nCategory: complaint
//     Subject: Hello\nBody: Just saying hi.\nCategory: general

//     Now classify this email:
//       Subject: ${subject}\n
//       Body: ${body}\n
//       Sender: ${sender || ''}\n
//       Recipient: ${recipient || ''}\n
//       Thread: ${thread || ''}\n
    
//       Category:`;
      
//     // Use ai-sdk generateText with openai
//     const { text } = await generateText({
//       model: openai('gpt-4o-mini'),
//       prompt,
//     });
//     // Debug: log the response structure to inspect what is returned
//     // eslint-disable-next-line no-console
//     console.log("\n\nEmail Type Checker Tool Response:", { text });

//     // Return the classified email type, ensuring it's trimmed and lowercased for consistency
//     return (text || '').trim().toLowerCase();
//   }
// };






export const emailTypeChecker = createTool({
  id: 'EmailTypeChecker-tool',
  description: 'Classify the type of an email based on its content',
  inputSchema: z.object({
    subject: z.string(),
    body: z.string(),
    sender: z.string().optional(),
    recipient: z.string().optional(),
    thread: z.string().optional(),
  }),
  outputSchema: z.object({
    emailType: z.string(),
  }),
  execute: async inputData => {
    const { subject, body, sender, recipient, thread } = inputData;

    async function classify(): Promise<string> {
      // Few-shot prompt for robust LLM classification
      const prompt = `You are an expert email classifier for a bank. Classify the email into one of these categories: complaint, atm, account_opening, general.

      Return ONLY the category label (one of: 
        complaint, 
        atm, 
        account_opening, 
        general
      ).

      Examples:
      Subject: ATM not working\nBody: I tried to withdraw cash but the ATM failed.\nCategory: atm
      Subject: My ATM card was swallowed\nBody: The ATM ate my card.\nCategory: atm
      Subject: Open Account\nBody: I want to open a new account.\nCategory: account_opening
      Subject: Complaint about ATM\nBody: The ATM ate my card.\nCategory: complaint
      Subject: Hello\nBody: Just saying hi.\nCategory: general

      Now classify this email:
        Subject: ${subject}\n
        Body: ${body}\n
        Sender: ${sender || ''}\n
        Recipient: ${recipient || ''}\n
        Thread: ${thread || ''}\n
      
        Category:`;
        
      // Use ai-sdk generateText with openai
      const { text } = await generateText({
        model: openai(process.env.OPENAI_MODEL || 'gpt-4o-mini'),
        prompt,
      });

      console.log("\n\nClassifying email...");
      console.log("Email Type Checker Tool Response:", { text });

      return (text || '').trim().toLowerCase();
    }

    return {
      emailType: await classify(),
    }
  },
})
