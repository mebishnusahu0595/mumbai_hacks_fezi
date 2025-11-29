const axios = require('axios');

const OLLAMA_URL = 'http://localhost:11434/api/generate';
const MODEL_NAME = 'dolphin3:8b-llama3.1-q4_K_M';

async function getVerdict(claim, evidence) {
    const prompt = `
    You are a Fact Checker AI. Your task is to verify the following claim based on the provided evidence from 5 search results.
    
    Claim: "${claim}"
    
    Evidence:
    ${evidence}
    
    Instructions:
    1. Analyze the claim against the evidence from the 5 results.
    2. Determine if the claim is True, False, or Mixed/Unverified.
    3. Provide a confidence score (0-100).
    4. Provide a brief explanation (max 2 sentences) citing which results support your verdict.
    
    Output JSON format ONLY:
    {
        "verdict": "True" | "False" | "Mixed",
        "confidence": number,
        "explanation": "string"
    }
    `;

    try {
        const response = await axios.post(OLLAMA_URL, {
            model: MODEL_NAME,
            prompt: prompt,
            stream: false,
            format: 'json'
        }, { timeout: 30000 }); // 30s timeout

        try {
            return JSON.parse(response.data.response);
        } catch (e) {
            console.error("Failed to parse Ollama JSON:", response.data.response);
            return { verdict: "Unverified", confidence: 0, explanation: "AI response parsing failed." };
        }
    } catch (error) {
        console.error('Error calling Ollama:', error.message);
        return JSON.stringify({
            verdict: "Error",
            confidence: 0,
            explanation: "Failed to connect to AI model."
        });
    }
}

module.exports = { getVerdict };
