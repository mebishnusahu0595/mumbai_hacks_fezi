// Snopes Scraper Config

module.exports = {
    domain: 'snopes.com',
    getListingUrl: (page) => `https://www.snopes.com/fact-check/page/${page}/`,
    getArticleUrls: ($) => {
        return $('article a').map((i, el) => {
            const href = $(el).attr('href');
            return href && href.startsWith('/') ? `https://www.snopes.com${href}` : href;
        }).get();
    },
    extractData: ($, url) => {
        const title = $('h1.title').text().trim();
        const publish_date = $('meta[property="article:published_time"]').attr('content');
        const author = $('.author-name').text().trim();

        let content = $('.content-wrapper').text().replace(/\s+/g, ' ').trim();

        let claim = $('.claim-text').text().trim();
        if (!claim) claim = title;

        let verdict = "Mixed";
        const rating = $('.rating-label').text().trim().toLowerCase();
        if (rating.includes("false")) verdict = "False";
        else if (rating.includes("true")) verdict = "True";
        else if (rating.includes("mixture")) verdict = "Mixed";

        return {
            source: 'snopes.com',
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
