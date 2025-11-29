const axios = require('axios');

const GOOGLE_API_KEY = 'AIzaSyBD8ljy28cPsoiFUrdTs_1xmUU3uqGN9aM';
// TODO: Replace with the user's Programmable Search Engine ID (CX)
const GOOGLE_CX_ID = 'f01dc95c9146d4b2e';

async function searchWeb(query) {
    console.log(`[Search Service] Querying Google Custom Search: ${query}`);

    if (GOOGLE_CX_ID === 'YOUR_CX_ID_HERE') {
        console.error("[Search Service] Error: Google CX ID is missing. Please provide your Programmable Search Engine ID.");
        return "Error: Google Search Engine ID (CX) is not configured. Please provide it to enable search.";
    }

    try {
        const response = await axios.get('https://www.googleapis.com/customsearch/v1', {
            params: {
                key: GOOGLE_API_KEY,
                cx: GOOGLE_CX_ID,
                q: query,
                num: 5 // Fetch top 5 results
            }
        });

        const items = response.data.items || [];

        if (items.length === 0) {
            return "No search results found.";
        }

        return items;

    } catch (error) {
        console.error("[Search Service] Google API Error:", error.message);
        if (error.response) {
            console.error("Response Data:", error.response.data);
        }
        return "Error occurred while fetching search results.";
    }
}

module.exports = { searchWeb };
