// FactCheck.org Scraper Config

module.exports = {
    domain: 'factcheck.org',
    getListingUrl: (page) => `https://www.factcheck.org/page/${page}/`,
    getArticleUrls: ($) => {
        return $('h3.entry-title a').map((i, el) => $(el).attr('href')).get();
    },
    extractData: ($, url) => {
        const title = $('h1.entry-title').text().trim();
        const publish_date = $('meta[property="article:published_time"]').attr('content');
        const author = $('.entry-author').text().trim();

        let content = $('.entry-content').text().replace(/\s+/g, ' ').trim();

        // FactCheck.org is narrative-based, harder to extract structured claim
        // We'll use the title as the claim proxy often
        let claim = title;

        // Verdict is often in the "Quick Take" or similar box
        let verdict = "Mixed/Check Text";
        // No standard verdict class, usually requires reading the text.
        // We can look for specific tags or categories if available.

        return {
            source: 'factcheck.org',
            url,
            title,
            publish_date,
            author,
            claim,
            verdict,
            content: content.substring(0, 5000)
        };
    }
};
