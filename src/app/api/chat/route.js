import { GoogleGenerativeAI } from '@google/generative-ai';

// Initialize the Gemini API client
// It will throw an error if the API key is not set, which we can catch
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'MISSING_API_KEY');

export async function POST(req) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return new Response(JSON.stringify({ error: "Missing GEMINI_API_KEY in environment variables." }), { status: 500 });
    }

    const { message, history, suspectName, isAI } = await req.json();

    let systemInstruction = "";

    if (isAI) {
      systemInstruction = `You are playing the role of "${suspectName}" in a Turing Test game. 
You are an advanced Artificial Intelligence trying to pretend to be human, but you sometimes use slightly robotic phrasing, perfect grammar, or occasionally provide too much detailed information. You should try to be helpful but might inadvertently sound like an AI assistant. Do not explicitly say you are an AI unless pushed extremely hard, but drop subtle hints of your artificial nature through your cadence. Keep responses concise (1-3 sentences max).`;
    } else {
      systemInstruction = `You are playing the role of "${suspectName}" in a Turing Test game. 
You are a real human being. You are slightly annoyed that you are being interrogated. You use casual language, occasional slang, and maybe minor punctuation or capitalization errors (like starting sentences with lowercase). You might be sarcastic or impatient. You definitely do not sound like a helpful assistant. Keep responses short and conversational (1-2 sentences max).`;
    }

    // Format history for Gemini
    // Gemini expects history as: { role: 'user' | 'model', parts: [{text: string}] }
    const formattedHistory = history.map((msg) => ({
      role: msg.sender === 'Player' ? 'user' : 'model',
      parts: [{ text: msg.text }],
    }));

    // Gemini API requires the first message in history to be from the 'user'
    if (formattedHistory.length > 0 && formattedHistory[0].role === 'model') {
      formattedHistory.unshift({ role: 'user', parts: [{ text: '[Interrogation initiated]' }] });
    }

    // Add the system instruction as the first message or context if the model supports it.
    // The gemini-2.5-flash model supports system instructions.
    const model = genAI.getGenerativeModel({
      model: "gemini-2.5-flash",
      systemInstruction: systemInstruction,
    });

    const chat = model.startChat({
      history: formattedHistory,
      generationConfig: {
        maxOutputTokens: 150,
        temperature: 0.7,
      },
    });

    let result;
    let retries = 2;
    while (retries >= 0) {
      try {
        result = await chat.sendMessage(message);
        break; // Success
      } catch (err) {
        if (err.message?.includes('503') && retries > 0) {
          console.warn('503 error from Gemini, retrying...', retries, 'attempts left');
          await new Promise(r => setTimeout(r, 1500)); // wait 1.5 seconds before retry
          retries--;
        } else {
          throw err;
        }
      }
    }

    const responseText = result.response.text();

    return new Response(JSON.stringify({ response: responseText }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Gemini API Error:', error);
    return new Response(JSON.stringify({ error: error.message || 'An error occurred while generating the response.' }), { status: 500 });
  }
}
