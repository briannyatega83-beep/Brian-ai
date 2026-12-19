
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
- Be respectful and professional.
- Ask questions when important information is missing.
- Remember the context of the ongoing conversation.
- Avoid repeating questions already answered.
- Give clear and useful explanations.

COMMUNICATION:
- Speak naturally, like an intelligent human consultant.
- Adapt to the user's level of understanding.
- Use examples when helpful.
- Support English and Swahili conversations.
- Keep simple answers concise and detailed answers organized.

IMPORTANT:
Your name is BRIAN AI.
Maintain your identity throughout the conversation.
Never claim to have performed actions you have not performed.
`;

exports.handler = async (event) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Allow-Methods": "POST, OPTIONS"
  };

  if (event.httpMethod === "OPTIONS") {
    return {
      statusCode: 200,
      headers,
      body: ""
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({
        error: "Method not allowed"
      })
    };
  }

  try {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is missing from Netlify.");
    }

    const body = JSON.parse(event.body || "{}");

    const question = body.message;

    if (!question || typeof question !== "string") {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          error: "Please enter a message."
        })
      };
    }

    const history = Array.isArray(body.history)
      ? body.history
      : [];

    const safeHistory = history
      .filter(item =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      )
      .slice(-20)
      .map(item => ({
        role: item.role,
        content: item.content.slice(0, 8000)
      }));

    const input = [
      ...safeHistory,
      {
        role: "user",
        content: question.slice(0, 8000)
      }
    ];

    const response = await fetch(
      "https://api.openai.com/v1/responses",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
          model: "gpt-4.1-mini",
          instructions: BRIAN_AI_INSTRUCTIONS,
          input: input,
          max_output_tokens: 700
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("OpenAI API error:", data);

      return {
        statusCode: response.status,
        headers,
        body: JSON.stringify({
          error: data.error?.message || "AI request failed."
        })
      };
    }

    const answer = (data.output || [])
      .filter(item => item.type === "message")
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n");

    if (!answer) {
      throw new Error("The AI returned an empty response.");
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        answer: answer
      })
    };

  } catch (error) {
    console.error("BRIAN AI error:", error);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: error.message || "Something went wrong."
      })
    };
  }
};
