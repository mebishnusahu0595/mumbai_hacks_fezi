// Poynter Scraper Config

module.exports = {
    domain: 'poynter.org',
    getListingUrl: (page) => `https://www.poynter.org/ifcn/page/${page}/`,
    getArticleUrls: ($) => {
        return $('h3.entry-title a').map((i, el) => $(el).attr('href')).get();
    },
    extractData: ($, url) => {
        const title = $('h1.entry-title').text().trim();
        const publish_date = $('time.entry-date').attr('datetime');
        const author = $('.entry-author').text().trim();

        let content = $('.entry-content').text().replace(/\s+/g, ' ').trim();

        let claim = title;
        let verdict = "Mixed";

        return {
            source: 'poynter.org',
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
