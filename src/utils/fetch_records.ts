const formatThreadHistory = (messages: any[], threadId: string) => {
  const msgs = messages || [];

  // Helper: get plain text from message
  const getMessageText = (msg: any) => {
    if (!msg) return '';
    if (typeof msg.content === 'string') return msg.content;
    if (msg.content?.content) return msg.content.content;
    if (Array.isArray(msg.content?.parts)) {
      return msg.content.parts
        .filter((p: any) => p.type === 'text')
        .map((p: any) => p.text)
        .join('\n');
    }
    return '';
  };

  // Meaningful messages: user + assistant
  const meaningful = msgs.filter((m: any) => m.role === 'user' || m.role === 'assistant');

  // Message counts and last updated
  const messageCount = meaningful.length;
  const lastUpdated = (msgs
    .map((m: any) => m.createdAt)
    .filter(Boolean)
    .sort()
    .reverse())[0] || new Date().toISOString();

  // Prefer the most recent user message and assistant reply
  const userMsgs = msgs.filter((m) => m.role === 'user');
  const userMsg = userMsgs.length ? userMsgs[userMsgs.length - 1] : undefined;
  const assistantMsgs = msgs.filter((m) => m.role === 'assistant');
  const latestAssistantMsg = assistantMsgs.length ? assistantMsgs[assistantMsgs.length - 1] : undefined;

  const userText = getMessageText(userMsg);

  // Basic field extraction with robust fallbacks
  const extractLineField = (text: string, keys: string[]) => {
    if (!text) return undefined;
    const lines = text.split(/\r?\n/).map(l => l.trim());
    for (const line of lines) {
      for (const key of keys) {
        const re = new RegExp(`^${key}[:\-]?\s*(.+)$`, 'i');
        const m = line.match(re);
        if (m && m[1]) return m[1].trim();
      }
    }
    return undefined;
  };

  const subject = extractLineField(userText, ['email subject', 'subject']) || '';

  // Try to find emails by pattern if explicit labels missing
  const emailPattern = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
  let senderEmail = extractLineField(userText, ['sender', 'from', 'email from']) || '';
  if (!senderEmail) {
    const m = userText.match(emailPattern);
    if (m) senderEmail = m[0];
  }

  let recipientEmail = extractLineField(userText, ['recipient', 'to', 'email to']) || '';
  if (!recipientEmail) {
    // fallback: look for patterns like 'Recipient: name <email@host>' or 'Recipient: support@...'
    const m = userText.match(emailPattern);
    if (m) recipientEmail = m[0];
  }

  // Build senderEmailBody: remove known labeled lines and keep the rest
  const lines = (userText || '').split(/\r?\n/).map((l: string) => l.trim());
  const filtered = lines.filter((ln: string) => !/^(subject|email subject|sender|from|recipient|to|thread id|threadId|email category|email type)[:\-]/i.test(ln));
  const senderEmailBody = filtered.join('\n').trim();

  // Parse AI reply from structured output if available, otherwise parse JSON text, otherwise use last assistant text
  let aiReply: any = { emailResponse: '', category: '', type: '' };
  if (latestAssistantMsg?.content?.metadata?.structuredOutput) {
    const s = latestAssistantMsg.content.metadata.structuredOutput;
    aiReply.emailResponse = s.emailResponse || s.response || getMessageText(latestAssistantMsg);
    aiReply.category = s.category || '';
    aiReply.type = s.type || '';
  } else if (latestAssistantMsg && latestAssistantMsg.assistantStructured) {
    const s = latestAssistantMsg.assistantStructured;
    aiReply.emailResponse = s.emailResponse || s.response || getMessageText(latestAssistantMsg);
    aiReply.category = s.category || '';
    aiReply.type = s.type || '';
  } else {
    const assistantText = getMessageText(latestAssistantMsg).trim();
    if (assistantText.startsWith('{')) {
      try {
        const parsed = JSON.parse(assistantText);
        aiReply.emailResponse = parsed.emailResponse || parsed.response || assistantText;
        aiReply.category = parsed.category || '';
        aiReply.type = parsed.type || '';
      } catch (e) {
        aiReply.emailResponse = assistantText;
      }
    } else {
      aiReply.emailResponse = assistantText;
    }
  }

  // Tools executed: scan all assistant messages parts and collect distinct tool names
  const allAssistantParts = assistantMsgs.flatMap((a: any) => a.content?.parts || []);
  const toolsExecuted = Array.from(new Set(
    (allAssistantParts || [])
      .filter((p: any) => p.type === 'tool-invocation' || p.toolInvocation)
      .map((p: any) => {
        const t = p.toolInvocation?.toolName || p.toolInvocation?.toolId || p.toolName || p.toolId || '';
        return (t || '').toString();
      })
      .filter(Boolean)
  ));

  return {
    emailThreadId: threadId || '',
    senderEmail: senderEmail || 'Unknown',
    recipientEmail: recipientEmail || 'support@firstbank.com',
    subject: subject || 'No Subject',
    emailCategory: aiReply.category || '',
    emailType: aiReply.type || '',
    senderEmailBody: senderEmailBody || '',
    aiReply: aiReply,
    dateReceived: userMsg?.createdAt || lastUpdated,
    toolsExecuted: toolsExecuted,
    agentCalled: 'email-responder-agent',
    messageCount,
    lastUpdated,
  };
};

// const formatThreadHistory = (messages: any[], threadId: string) => {
//   // We identify the 'user' message for the original body and the 'assistant' for the reply
  
  
//   const userMsg = messages.find(m => m.role === 'user');
//   const rawBody = userMsg?.content?.content || "";

//   const assistantMsg = messages.find(m => m.role === 'assistant');


//   const messageRegex = /Message:\s*([\s\S]*?)(?=\s*Thread ID:|$)/i;
//   const match = rawBody.match(messageRegex);
//   // If match found, trim it; otherwise, fallback to the full rawBody
//   const cleanedBody = match && match[1] ? match[1].trim() : rawBody;



//   // Extract tool info from assistant parts
//   const assistantParts = assistantMsg?.content?.parts || [];
//   const typeCheckerResult = assistantParts.find((p: any) => p.toolInvocation?.toolName === 'emailTypeChecker');
//   const toolsUsed = assistantParts
//     .filter((p: any) => p.type === 'tool-invocation')
//     .map((p: any) => p.toolInvocation?.toolName);

//   return {
//     emailThreadId: threadId,
//     senderEmail: typeCheckerResult?.toolInvocation?.args?.sender || "Unknown",
//     recipientEmail: typeCheckerResult?.toolInvocation?.args?.recipient || "support@firstbank.com",
//     subject: typeCheckerResult?.toolInvocation?.args?.subject || "No Subject",
//     emailCategory: typeCheckerResult?.toolInvocation?.result?.emailType || "general",
//     senderEmailBody: cleanedBody,
//     aiReply: assistantMsg?.content?.content || "",
//     dateReceived: userMsg?.createdAt || new Date(),
//     toolsExecuted: toolsUsed,
//     agentCalled: "email-responder-agent"
//   };
// };

export { formatThreadHistory };
