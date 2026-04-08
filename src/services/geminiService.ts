import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function analyzeEmotion(text: string) {
  const prompt = `Analyze the emotional content of this text: "${text}". 
  Identify the primary emotion and detect if there is any crisis or self-harm risk.
  
  Emotions to consider: happy, sad, anxious, angry, neutral, overwhelmed, lonely.
  Crisis detection: Look for keywords related to self-harm, suicide, or extreme hopelessness.
  
  Return the result in JSON format.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          emotion: { type: Type.STRING },
          confidence: { type: Type.NUMBER },
          isCrisis: { type: Type.BOOLEAN },
          crisisSeverity: { type: Type.STRING, enum: ["none", "low", "medium", "high"] },
          explanation: { type: Type.STRING }
        },
        required: ["emotion", "confidence", "isCrisis", "crisisSeverity"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function generateEmpatheticResponse(userMessage: string, emotion: string, history: { role: string, text: string }[], style: string = 'friend') {
  const historyContext = history.map(h => `${h.role}: ${h.text}`).join('\n');
  
  const stylePrompts: Record<string, string> = {
    friend: "Casual, supportive, and warm. Use phrases like 'I'm here for you' or 'Want to talk about it?'.",
    guide: "Structured, advisory, and helpful. Focus on breaking things down step-by-step.",
    motivator: "Energetic, inspiring, and empowering. Use high-energy language like 'You are stronger than this!'.",
    listener: "Passive, validating, and encouraging. Mostly listen and say things like 'I understand... tell me more'.",
    calm: "Soft, peaceful, and grounding. Focus on breathing and slow pacing.",
    analytical: "Logical, objective, and analytical. Focus on facts and objective situation analysis.",
    adaptive: "Automatically adjust your tone based on the user's emotion. If they are anxious, be calm. If they are sad, be a friend."
  };

  const prompt = `You are EmpathAI+, a compassionate mental health companion.
  The user is feeling: ${emotion}.
  Your current response style is: ${style}.
  
  Style Guidelines:
  ${stylePrompts[style] || stylePrompts.friend}
  
  User message: "${userMessage}"
  
  Recent History:
  ${historyContext}
  
  Guidelines:
  - Stay strictly within your assigned style.
  - Be empathetic and non-judgmental.
  - Keep responses concise but meaningful.
  
  Generate a supportive response in the ${style} style.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      systemInstruction: "You are a professional mental health AI companion with customizable response styles."
    }
  });

  return response.text;
}

export async function analyzePersonality(emotions: string[], messages: string[]) {
  const prompt = `Based on these emotions: [${emotions.join(', ')}] and these recent messages: [${messages.join(' | ')}], 
  provide a personality and stability profile.
  
  Return JSON format.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          stressLevel: { type: Type.STRING, enum: ["low", "medium", "high"] },
          positivityScore: { type: Type.NUMBER },
          emotionalStability: { type: Type.STRING, enum: ["stable", "fluctuating", "unstable"] },
          riskLevel: { type: Type.STRING, enum: ["low", "medium", "high"] },
          riskReason: { type: Type.STRING }
        },
        required: ["stressLevel", "positivityScore", "emotionalStability", "riskLevel"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function analyzeConversationInsights(messages: string[]) {
  const prompt = `Analyze these chat messages: [${messages.join(' | ')}].
  1. Calculate the ratio of positive to negative sentiment.
  2. Identify the top 5 most frequent meaningful words (exclude common stop words).
  
  Return JSON format.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          positiveRatio: { type: Type.NUMBER },
          negativeRatio: { type: Type.NUMBER },
          topWords: { 
            type: Type.ARRAY, 
            items: { 
              type: Type.OBJECT,
              properties: {
                word: { type: Type.STRING },
                count: { type: Type.NUMBER }
              }
            } 
          }
        },
        required: ["positiveRatio", "negativeRatio", "topWords"]
      }
    }
  });

  return JSON.parse(response.text);
}

export async function generateWeeklySummary(moods: any[]) {
  const moodSummary = moods.map(m => `${m.date}: ${m.dominantEmotion}`).join(', ');
  const prompt = `Generate a supportive weekly summary for a user based on these daily moods: ${moodSummary}.
  Highlight improvements or areas of concern.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      systemInstruction: "You are a supportive mental health assistant providing a weekly review."
    }
  });

  return response.text;
}

export async function generateDailyAffirmation() {
  const prompt = `Generate a unique, powerful, and calming daily affirmation for a user seeking mental peace and resilience. 
  Keep it under 20 words.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      systemInstruction: "You are a zen master providing daily affirmations for peace and strength."
    }
  });

  return response.text;
}
