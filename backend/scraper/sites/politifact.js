// PolitiFact Scraper Config

module.exports = {
    domain: 'politifact.com',
    getListingUrl: (page) => `https://www.politifact.com/factchecks/?page=${page}`,
    getArticleUrls: ($) => {
        return $('.m-statement__quote a').map((i, el) => {
            const href = $(el).attr('href');
            return href.startsWith('http') ? href : `https://www.politifact.com${href}`;
        }).get();
    },
    extractData: ($, url) => {
        const title = $('meta[property="og:title"]').attr('content');
        const publish_date = $('meta[property="article:published_time"]').attr('content');
        const author = $('.m-author__name').text().trim();

        let content = $('.m-textblock').text().replace(/\s+/g, ' ').trim();

        // PolitiFact has a clear statement class
        const claim = $('.m-statement__quote').text().trim();

        // Verdict is usually an image alt tag or class
        let verdict = "Mixed";
        const verdictAlt = $('.m-statement__meter img').attr('alt');
        if (verdictAlt) {
            if (verdictAlt.includes("False") || verdictAlt.includes("Pants on Fire")) verdict = "False";
            else if (verdictAlt.includes("True")) verdict = "True";
            else if (verdictAlt.includes("Mostly False")) verdict = "Mostly False";
            else if (verdictAlt.includes("Mostly True")) verdict = "Mostly True";
        }

        return {
            source: 'politifact.com',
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
