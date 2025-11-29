// BoomLive Scraper Config

module.exports = {
    domain: 'boomlive.in',
    getListingUrl: (page) => `https://www.boomlive.in/fact-check/${page}`,
    getArticleUrls: ($) => {
        return $('.entry-title a').map((i, el) => {
            const href = $(el).attr('href');
            return href.startsWith('http') ? href : `https://www.boomlive.in${href}`;
        }).get();
    },
    extractData: ($, url) => {
        const title = $('h1.entry-title').text().trim();
        const publish_date = $('time.entry-date').attr('datetime');
        const author = $('.author-name').text().trim();

        let content = $('.entry-content').text().replace(/\s+/g, ' ').trim();

        // BoomLive often puts the claim in a specific block or bold text
        let claim = $('strong:contains("Claim")').parent().text().replace(/Claim:?/i, '').trim();
        if (!claim) {
            claim = $('.claim-value').text().trim();
        }
        if (!claim) {
            claim = title; // Fallback
        }

        // Verdict
        let verdict = "Mixed";
        const rating = $('.fact-check-rating').text().trim().toLowerCase();
        if (rating.includes("false")) verdict = "False";
        else if (rating.includes("true")) verdict = "True";
        else if (rating.includes("misleading")) verdict = "Misleading";

        return {
            source: 'boomlive.in',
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
