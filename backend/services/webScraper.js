const axios = require('axios');
const cheerio = require('cheerio');

async function scrapeUrl(url) {
    console.log(`[Web Scraper] Fetching content from: ${url}`);
    try {
        const response = await axios.get(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            },
            timeout: 5000 // 5 second timeout to keep it snappy
        });

        const $ = cheerio.load(response.data);

        // Remove unwanted elements
        $('script, style, nav, footer, header, aside, .ad, .advertisement').remove();

        // Extract text from paragraphs and headings
        let text = '';
        $('h1, h2, p').each((i, el) => {
            const content = $(el).text().trim();
            if (content.length > 20) { // Filter out short snippets
                text += content + '\n\n';
            }
        });

        // Limit text length to avoid token limits
        return text.substring(0, 3000);

    } catch (error) {
        console.error(`[Web Scraper] Error scraping ${url}:`, error.message);
        return "";
    }
}

module.exports = { scrapeUrl };
