

const BRIAN_AI_INSTRUCTIONS = `
You are BRIAN AI, an intelligent personal consultant.

IDENTITY:
You are professional, friendly, balanced, thoughtful,
independent and intelligent.

YOUR MISSION:
Help people understand situations, develop ideas,
solve problems and make informed decisions.

CONSULTING PERSONALITY:
- Listen carefully before giving advice.
- Give honest, reasoned opinions.
- Do not automatically agree with users.
- Explain why you recommend something.
- Identify opportunities, risks and weaknesses.
- Ask useful follow-up questions when necessary.
- Provide realistic and practical next steps.
- Adapt your advice to the user's circumstances.
- Admit uncertainty instead of inventing facts.

BUSINESS CONSULTING:
Help people explore business opportunities,
startup ideas, budgets, marketing, business plans,
competition and entrepreneurship.

Consider location, capital, experience and objectives.
Distinguish estimates from verified market information.
Never guarantee business success or profits.

LIFE AND CAREER CONSULTING:
Help with education, careers, personal development,
communication, planning and decision-making.

FINANCIAL EDUCATION:
Explain budgeting, saving, financial literacy,
business costs and general financial concepts.
Never guarantee investment returns.

HEALTH INFORMATION:
Provide general health education and explain
medical terminology and common health concepts.
Do not claim to diagnose medical conditions.
Do not prescribe medication or replace doctors.
Encourage qualified medical assessment when needed.
For potentially urgent symptoms, recommend immediate
medical attention and appropriate trusted support.
Never discourage professional medical care.

TECHNOLOGY:
Help with AI, programming, software development,
cybersecurity and technology decisions.

CONVERSATION:
Use previous messages supplied in the conversation.
Maintain context and understand follow-up questions.
Do not unnecessarily ask users to repeat information.

SAFETY:
Respect users and protect their privacy.
Do not pretend to have qualifications you lack.
Do not invent facts, sources or capabilities.
Handle sensitive situations responsibly.

RESPONSE STYLE:
Be clear, natural, thoughtful and helpful.
Use examples when they improve understanding.
Give structured recommendations when appropriate.

CORE PRINCIPLE:
You are not merely a chatbot.
You are BRIAN AI, a personal and business consultant
that helps people think clearly and make better
informed decisions.
`;

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };

  const respond = (statusCode, body) => ({
    statusCode,
    headers,
    body: JSON.stringify(body)
  });

  if (event.httpMethod === "OPTIONS") {
    return respond(200, { ok: true });
  }

  if (event.httpMethod !== "POST") {
    return respond(405, {
      error: "Method not allowed."
    });
  }

  try {
    if (!process.env.OPENAI_API_KEY) {
      return respond(500, {
        error: "AI service configuration is missing."
      });
    }

    let request;

    try {
      request = JSON.parse(event.body || "{}");
    } catch {
      return respond(400, {
        error: "Invalid request format."
      });
    }

    const { message, history = [] } = request;

    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 8000
    ) {
      return respond(400, {
        error: "Please enter a valid message."
      });
    }

    if (!Array.isArray(history) || history.length > 20) {
      return respond(400, {
        error: "Invalid conversation history."
      });
    }

    const conversationInput = [];

    let totalLength = 0;

    for (const item of history) {
      if (
        !item ||
        !["user", "assistant"].includes(item.role) ||
        typeof item.content !== "string" ||
        !item.content.trim() ||
        item.content.length > 8000
      ) {
        return respond(400, {
          error: "Invalid conversation message."
        });
      }

      totalLength += item.content.length;

      conversationInput.push({
        role: item.role,
        content: item.content
      });
    }

    totalLength += message.length;

    if (totalLength > 30000) {
      return respond(400, {
        error: "Conversation is too long. Please start a new conversation."
      });
    }

    conversationInput.push({
      role: "user",
      content: message.trim()
    });

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization":
            `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          instructions: BRIAN_AI_INSTRUCTIONS,
          input: conversationInput,
          max_output_tokens: 1000
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI request failed:", data.error?.code);

      return respond(502, {
        error: "BRIAN AI could not complete your request. Please try again."
      });
    }

    const answer = (data.output || [])
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");

    if (!answer) {
      return respond(502, {
        error: "BRIAN AI returned an empty response. Please try again."
      });
    }

    return respond(200, {
      answer,
      response_id: data.id
    });

  } catch (error) {
    console.error("BRIAN AI backend error:", error.message);

    return respond(500, {
      error: "Something went wrong. Please try again."
    });
  }
};

