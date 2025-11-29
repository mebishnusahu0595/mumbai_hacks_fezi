const fs = require('fs');
const path = require('path');
const axios = require('axios');
const cheerio = require('cheerio');

const SITES_DIR = path.join(__dirname, 'sites');
const OUTPUT_FILE = path.join(__dirname, '../memory.json');
const DEBUG_DIR = path.join(__dirname, 'debug');

// Ensure debug directory exists
if (!fs.existsSync(DEBUG_DIR)) {
    fs.mkdirSync(DEBUG_DIR, { recursive: true });
}

// Load all site configs
const siteConfigs = fs.readdirSync(SITES_DIR)
    .filter(file => file.endsWith('.js'))
    .map(file => require(path.join(SITES_DIR, file)));

// Rate Limiter Helper
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

async function fetchWithRetry(url, retries = 1) {
    try {
        const response = await axios.get(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' },
            timeout: 8000
        });
        return response.data;
    } catch (error) {
        if (retries > 0 && error.response && error.response.status >= 500) {
            console.warn(`[Retry] ${url} failed with ${error.response.status}. Retrying...`);
            await delay(2000); // Exponential backoff could be more complex, simple 2s delay for now
            return fetchWithRetry(url, retries - 1);
        }
        throw error;
    }
}

async function processSite(config) {
    console.log(`\n[Starting] ${config.domain}`);
    let allArticles = [];

    // 1. Crawl Listing Pages
    for (let i = 1; i <= 3; i++) {
        const listingUrl = config.getListingUrl(i);
        console.log(`  [Crawling] Listing Page ${i}: ${listingUrl}`);

        try {
            await delay(1000); // Rate limit: 1s per request
            const html = await fetchWithRetry(listingUrl);
            const $ = cheerio.load(html);
            const articleUrls = config.getArticleUrls($);

            console.log(`    Found ${articleUrls.length} articles.`);

            // 2. Process Each Article
            for (const url of articleUrls) {
                try {
                    console.log(`    [Processing] ${url}`);
                    await delay(1000); // Rate limit

                    const articleHtml = await fetchWithRetry(url);
                    const $article = cheerio.load(articleHtml);

                    // Save raw HTML for debug
                    const filename = url.replace(/[^a-z0-9]/gi, '_').substring(0, 50) + '.html';
                    fs.writeFileSync(path.join(DEBUG_DIR, filename), articleHtml);

                    const data = config.extractData($article, url);
                    if (data) {
                        allArticles.push(data);
                    }
                } catch (err) {
                    console.error(`    [Error] Failed to process ${url}: ${err.message}`);
                }
            }
        } catch (err) {
            console.error(`  [Error] Failed to crawl listing ${listingUrl}: ${err.message}`);
        }
    }
    return allArticles;
}

async function main() {
    let existingMemory = { claims: [] };
    if (fs.existsSync(OUTPUT_FILE)) {
        try {
            existingMemory = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf8'));
        } catch (e) {
            console.warn("Could not parse existing memory, starting fresh.");
        }
    }

    for (const config of siteConfigs) {
        const articles = await processSite(config);
        console.log(`[Finished] ${config.domain}: Extracted ${articles.length} claims.`);

        // Merge into memory
        let addedCount = 0;
        articles.forEach(article => {
            // Avoid duplicates based on URL
            if (!existingMemory.claims.find(c => c.url === article.url)) {
                existingMemory.claims.push(article);
                addedCount++;
            }
        });

        // Save incrementally
        if (addedCount > 0) {
            fs.writeFileSync(OUTPUT_FILE, JSON.stringify(existingMemory, null, 2));
            console.log(`  [Saved] Added ${addedCount} new claims from ${config.domain}. Total: ${existingMemory.claims.length}`);
        }
    }

    console.log(`\n[Done] Saved ${existingMemory.claims.length} total claims to memory.json`);
}

main();
