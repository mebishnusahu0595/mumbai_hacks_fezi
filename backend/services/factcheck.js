const axios = require('axios');

const GOOGLE_API_KEY = 'AIzaSyBD8ljy28cPsoiFUrdTs_1xmUU3uqGN9aM';

async function checkFact(query) {
    console.log(`[Fact Check Service] Querying Google Fact Check Tools: ${query}`);

    try {
        const response = await axios.get('https://factchecktools.googleapis.com/v1alpha1/claims:search', {
            params: {
                key: GOOGLE_API_KEY,
                query: query,
                languageCode: 'en'
            }
        });

        const claims = response.data.claims || [];

        if (claims.length === 0) {
            return null;
        }

        // Process the first (most relevant) claim
        const bestClaim = claims[0];
        const review = bestClaim.claimReview && bestClaim.claimReview[0];

        if (!review) {
            return null;
        }

        return {
            source: "google_fact_check",
            verdict: review.textualRating,
            confidence: 90, // High confidence for direct fact check hits
            explanation: `Fact Check by ${review.publisher.name}: ${review.title || "Claim reviewed"}. \n\nSpecific Claim Checked: "${bestClaim.text}"`,
            evidence_snippet: `Claim: ${bestClaim.text}\nRating: ${review.textualRating}\nSource: ${review.publisher.name}\nURL: ${review.url}`
        };

    } catch (error) {
        console.error("[Fact Check Service] API Error:", error.message);
        return null;
    }
}

module.exports = { checkFact };
