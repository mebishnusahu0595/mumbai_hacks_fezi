const OpenAI = require('openai');

const API_KEY = 'psai__Ayqc_7zOMr7c5ygVtOYLpRLvPTYaeQ6DCNVq4r2cgcwmGLy';
const BASE_URL = 'https://api.pipeshift.com/api/v0/';
const MODEL_NAME = 'neysa-qwen3-vl-30b-a3b';

const openai = new OpenAI({
    apiKey: API_KEY,
    baseURL: BASE_URL,
});

async function getVerdict(claim, evidence, image = null) {
    let prompt;
    
    if (image && claim === "Analyze this screen content") {
        // OCR + Claim Extraction mode for screenshots
        prompt = `
        You are analyzing a screenshot from a news website or social media post.
        
        Page Text Context:
        ${evidence}
        
        Instructions:
        1. Carefully read the text visible in the image using OCR.
        2. Identify the MAIN CLAIM or headline from the screenshot.
        3. Extract any factual statements, statistics, or claims being made.
        4. Verify these claims against the page context and your knowledge.
        5. Determine if the content is True, False, Misleading, or Mixed.
        6. Provide confidence score (0-100) and clear explanation.
        
        Output JSON format ONLY:
        {
            "extracted_claims": "list of main claims found in the image",
            "verdict": "True" | "False" | "Misleading" | "Mixed",
            "confidence": number,
            "explanation": "detailed explanation of what was found and verdict reasoning"
        }
        `;
    } else {
        // Normal text-based fact checking
        prompt = `
        You are a Fact Checker AI. Your task is to verify the following claim based on the provided evidence.
        
        Claim: "${claim}"
        
        Evidence:
        ${evidence}
        
        Instructions:
        1. Analyze the claim against the evidence (and image if provided).
        2. Determine if the claim is True, False, or Mixed/Unverified.
        3. Provide a confidence score (0-100).
        4. Provide a brief explanation (max 2 sentences).
        
        Output JSON format ONLY:
        {
            "verdict": "True" | "False" | "Mixed",
            "confidence": number,
            "explanation": "string"
        }
        `;
    }

    const messages = [
        { role: "system", content: "You are a helpful assistant that outputs only JSON." }
    ];

    if (image) {
        messages.push({
            role: "user",
            content: [
                { type: "text", text: prompt },
                { type: "image_url", image_url: { url: image } }
            ]
        });
    } else {
        messages.push({ role: "user", content: prompt });
    }

    try {
        const response = await openai.chat.completions.create({
            model: MODEL_NAME,
            messages: messages,
            max_tokens: 5000,
            temperature: 0.6,
            response_format: { type: "json_object" }
        });

        let content = response.choices[0].message.content;
        console.log("[PipeShift Raw Response]:", content);

        // Clean markdown code blocks
        content = content.replace(/```json\n?/g, '').replace(/```/g, '').trim();

        try {
            return JSON.parse(content);
        } catch (e) {
            console.error("Failed to parse PipeShift JSON:", content);
            return { verdict: "Unverified", confidence: 0, explanation: "AI response parsing failed." };
        }

    } catch (error) {
        console.error('Error calling PipeShift API:', error.message);
        return {
            verdict: "Error",
            confidence: 0,
            explanation: "Failed to connect to AI model."
        };
    }
}

module.exports = { getVerdict };
