const { search } = require('duck-duck-scrape');

async function testSearch() {
    console.log("Testing search...");
    try {
        const results = await search("The earth is circle", {
            safeSearch: 0
        });
        console.log("Results found:", results.results.length);
        results.results.slice(0, 5).forEach((r, i) => {
            console.log(`\n--- Result ${i + 1} ---`);
            console.log("Title:", r.title);
            console.log("URL:", r.url);
            console.log("Description:", r.description);
        });
    } catch (error) {
        console.error("Search failed:", error);
    }
}

testSearch();
