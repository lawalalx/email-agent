const formatThreadHistory = (messages: any[], threadId: string) => {
  // We identify the 'user' message for the original body and the 'assistant' for the reply
  
  
  const userMsg = messages.find(m => m.role === 'user');
  const rawBody = userMsg?.content?.content || "";

  const assistantMsg = messages.find(m => m.role === 'assistant');


  const messageRegex = /Message:\s*([\s\S]*?)(?=\s*Thread ID:|$)/i;
  const match = rawBody.match(messageRegex);
  // If match found, trim it; otherwise, fallback to the full rawBody
  const cleanedBody = match && match[1] ? match[1].trim() : rawBody;



  // Extract tool info from assistant parts
  const assistantParts = assistantMsg?.content?.parts || [];
  const typeCheckerResult = assistantParts.find((p: any) => p.toolInvocation?.toolName === 'emailTypeChecker');
  const toolsUsed = assistantParts
    .filter((p: any) => p.type === 'tool-invocation')
    .map((p: any) => p.toolInvocation?.toolName);

  return {
    emailThreadId: threadId,
    senderEmail: typeCheckerResult?.toolInvocation?.args?.sender || "Unknown",
    recipientEmail: typeCheckerResult?.toolInvocation?.args?.recipient || "support@firstbank.com",
    subject: typeCheckerResult?.toolInvocation?.args?.subject || "No Subject",
    emailCategory: typeCheckerResult?.toolInvocation?.result?.emailType || "general",
    senderEmailBody: cleanedBody,
    aiReply: assistantMsg?.content?.content || "",
    dateReceived: userMsg?.createdAt || new Date(),
    toolsExecuted: toolsUsed,
    agentCalled: "email-responder-agent"
  };
};

export { formatThreadHistory };
