require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const fs = require('fs');
const path = require('path');

const { getVerdict } = require('./services/pipeshift');
const { searchWeb } = require('./services/search');
const { checkFact } = require('./services/factcheck');
const { scrapeUrl } = require('./services/webScraper');
const { findClaim, addClaim } = require('./services/memory');

const app = express();
const PORT = process.env.PORT || 3000;

// JSON Database file
const DB_FILE = path.join(__dirname, 'db.json');

// Initialize db.json if it doesn't exist
if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify({ history: [] }, null, 2));
    console.log('✅ Created db.json');
}

// Helper functions for JSON database
function readDB() {
    try {
        const data = fs.readFileSync(DB_FILE, 'utf8');
        return JSON.parse(data);
    } catch (err) {
        console.error('Error reading db.json:', err);
        return { history: [] };
    }
}

function writeDB(data) {
    try {
        fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    } catch (err) {
        console.error('Error writing db.json:', err);
    }
}

function saveHistory(entry) {
    const db = readDB();
    db.history.unshift({
        _id: Date.now().toString(),
        ...entry,
        timestamp: new Date().toISOString()
    });
    // Keep only last 50 entries
    if (db.history.length > 50) {
        db.history = db.history.slice(0, 50);
    }
    writeDB(db);
}

function getHistory() {
    const db = readDB();
    return db.history || [];
}

function deleteHistoryItem(id) {
    const db = readDB();
    db.history = db.history.filter(item => item._id !== id);
    writeDB(db);
}

console.log('✅ Using local JSON database (db.json)');

app.use(cors());
app.use(bodyParser.json({ limit: '50mb' }));

app.post('/api/check', async (req, res) => {
    const { claim, image, context } = req.body;
    console.log(`[API] Received check request for: "${claim}"`);

    // 0. Multimodal Analysis (Screen Scan)
    if (image && context) {
        console.log(`[Multimodal Analysis]: Processing screen capture with OCR...`);
        const aiVerdict = await getVerdict(claim, context, image);
        
        // Extract the actual claims found
        const extractedClaims = aiVerdict.extracted_claims || "Screen content analyzed";
        
        console.log(`[OCR Result]: Extracted claims: ${extractedClaims}`);
        
        const responseData = {
            source: "multimodal_analysis",
            verdict: aiVerdict.verdict,
            confidence: aiVerdict.confidence,
            explanation: aiVerdict.explanation,
            evidence_snippet: `📸 Analyzed Claims from Screenshot:\n${extractedClaims}\n\nPage Context: ${context.substring(0, 200)}...`
        };
        
        // Save to history
        try {
            saveHistory({
                claim: extractedClaims || claim,
                verdict: responseData.verdict,
                confidence: responseData.confidence,
                explanation: responseData.explanation,
                evidence_snippet: responseData.evidence_snippet,
                source: responseData.source,
                hasImage: true
            });
            console.log('[History]: Saved multimodal analysis to db.json');
        } catch (err) {
            console.error('[History]: Failed to save:', err.message);
        }
        
        return res.json(responseData);
    }

    if (!claim) {
        return res.status(400).json({ error: "Claim is required" });
    }

    console.log(`[Received Claim]: ${claim}`);

    // 1. Check Knowledge Base (Scraped Data)
    const cachedResult = findClaim(claim);

    if (cachedResult) {
        console.log(`[Knowledge Base Hit]: ${cachedResult.match_type} match found.`);
        return res.json({
            source: "knowledge_base",
            verdict: cachedResult.verdict || "Mixed",
            confidence: cachedResult.match_type === 'exact' ? 100 : Math.round((cachedResult.similarity || 0.8) * 100),
            explanation: `Found similar claim from ${cachedResult.source}: "${cachedResult.title}"`,
            evidence_snippet: `Source: ${cachedResult.source}\nPublished: ${cachedResult.publish_date}\nURL: ${cachedResult.url}\n\nContent Snippet: ${(cachedResult.content || "").substring(0, 200)}...`
        });
    }

    console.log(`[Knowledge Base Miss]: Checking external sources...`);

    // 2. Check Google Fact Check Tools API
    const factCheckResult = await checkFact(claim);
    if (factCheckResult) {
        console.log(`[Fact Check API Hit]: Found verified claim.`);
        return res.json(factCheckResult);
    }



    // 3. Fallback to Google Custom Search & AI Analysis
    console.log(`[Fact Check API Miss]: Falling back to Web Search & AI Analysis...`);
    const searchItems = await searchWeb(claim);

    if (Array.isArray(searchItems) && searchItems.length > 0) {

        // Scrape top 2 results for deep analysis
        const topResults = searchItems.slice(0, 2);
        let evidenceContext = "";

        console.log(`[Scraping]: Starting scrape of ${topResults.length} URLs...`);

        // Run scraping in parallel for speed
        const scrapePromises = topResults.map(async (item) => {
            console.log(`[Scraping]: Fetching ${item.link}...`);
            const scrapedText = await scrapeUrl(item.link);
            console.log(`[Scraping]: Finished ${item.link} (${scrapedText ? 'Success' : 'Failed'})`);
            if (scrapedText) {
                return `Source: ${item.title} (${item.link})\nContent: ${scrapedText}\n\n`;
            } else {
                return `Source: ${item.title} (${item.link})\nSnippet: ${item.snippet}\n\n`;
            }
        });

        const results = await Promise.all(scrapePromises);
        evidenceContext = results.join('');

        // Also add snippets from results 3-5 for breadth
        const otherResults = searchItems.slice(2, 5);
        otherResults.forEach(item => {
            evidenceContext += `Source: ${item.title} (${item.link})\nSnippet: ${item.snippet}\n\n`;
        });

        console.log(`[AI Analysis]: Analyzing gathered evidence with PipeShift (Qwen)...`);
        // Truncate evidence to prevent context window overflow
        const truncatedEvidence = evidenceContext.substring(0, 2000);
        const aiVerdict = await getVerdict(claim, truncatedEvidence);
        console.log(`[AI Analysis]: Verdict received: ${aiVerdict.verdict}`);

        const responseData = {
            source: "FEZI",
            verdict: aiVerdict.verdict,
            confidence: aiVerdict.confidence,
            explanation: aiVerdict.explanation,
            evidence_snippet: evidenceContext.substring(0, 500) + "..." // Truncate for display
        };

        // Save to history
        try {
            saveHistory({
                claim: claim,
                verdict: responseData.verdict,
                confidence: responseData.confidence,
                explanation: responseData.explanation,
                evidence_snippet: responseData.evidence_snippet,
                source: responseData.source,
                hasImage: !!image
            });
            console.log('[History]: Saved to db.json');
        } catch (err) {
            console.error('[History]: Failed to save:', err.message);
        }

        return res.json(responseData);
    }

    // 4. No Match Found
    res.json({
        source: "none",
        verdict: "Unverified",
        confidence: 0,
        explanation: "No matching fact-check found in our database or external sources.",
        evidence_snippet: "Try searching for keywords or check the specific fact-checking websites directly."
    });
});

// Chat API Endpoint for extension follow-up questions
app.post('/api/chat', async (req, res) => {
    const { question, context, scanResult } = req.body;
    
    if (!question || !context) {
        return res.status(400).json({ error: 'Question and context are required' });
    }

    console.log(`[Chat API]: Question: ${question}`);

    try {
        const prompt = `
        You are a helpful fact-checking assistant. A user has just scanned content and received this analysis:
        
        Verdict: ${scanResult?.verdict || 'N/A'}
        Confidence: ${scanResult?.confidence || 0}%
        Explanation: ${scanResult?.explanation || 'N/A'}
        
        Original Content Context:
        ${context}
        
        User's Follow-up Question: "${question}"
        
        Provide a clear, concise answer to their question based on the scanned content and analysis.
        Keep your response under 150 words.
        `;

        const response = await getVerdict(question, context);
        
        res.json({
            answer: response.explanation || 'I\'m not sure about that. Could you rephrase your question?',
            timestamp: new Date().toISOString()
        });
    } catch (err) {
        console.error('[Chat API]: Error:', err);
        res.status(500).json({ error: 'Failed to process chat message' });
    }
});

// History API Endpoints
app.get('/api/history', async (req, res) => {
    try {
        const history = getHistory();
        res.json(history);
    } catch (err) {
        console.error('[History API]: Failed to fetch:', err);
        res.status(500).json({ error: 'Failed to fetch history' });
    }
});

app.delete('/api/history/:id', async (req, res) => {
    try {
        deleteHistoryItem(req.params.id);
        res.json({ success: true });
    } catch (err) {
        console.error('[History API]: Failed to delete:', err);
        res.status(500).json({ error: 'Failed to delete history item' });
    }
});

app.listen(PORT, () => {
    console.log(`Backend server running on http://localhost:${PORT}`);
});
