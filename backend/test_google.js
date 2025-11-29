const google = require('googlethis');

async function testGoogle() {
    console.log("Testing Google search...");
    try {
        const options = {
            page: 0,
            safe: false,
            additional_params: {
                hl: 'en'
            }
        };
        const response = await google.search('The earth is circle', options);
        console.log("Results found:", response.results.length);
        response.results.forEach((r, i) => {
            console.log(`\n--- Result ${i + 1} ---`);
            console.log("Title:", r.title);
            console.log("URL:", r.url);
            console.log("Description:", r.description);
        });
    } catch (error) {
        console.error("Search failed:", error);
    }
}

testGoogle();
