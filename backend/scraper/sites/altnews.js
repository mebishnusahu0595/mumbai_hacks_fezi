// AltNews.in Scraper Config

module.exports = {
    domain: 'altnews.in',
    getListingUrl: (page) => `https://www.altnews.in/page/${page}/`,
    getArticleUrls: ($) => {
        return $('h2.entry-title a').map((i, el) => $(el).attr('href')).get();
    },
    extractData: ($, url) => {
        const title = $('meta[property="og:title"]').attr('content') || $('title').text();
        const publish_date = $('meta[property="article:published_time"]').attr('content');
        const author = $('meta[name="author"]').attr('content') || $('.author-name').text();

        // Content extraction
        let content = $('.entry-content').text().replace(/\s+/g, ' ').trim();

        // Claim extraction heuristic
        let claim = null;
        const claimStrong = $('strong:contains("Claim")').parent().text();
        if (claimStrong) {
            claim = claimStrong.replace(/Claim:?/i, '').trim();
        } else {
            // Fallback: First paragraph with quotes
            const firstP = $('.entry-content p').first().text();
            if (firstP.includes('"') || firstP.includes('claim')) {
                claim = firstP;
            }
        }

        // Verdict extraction heuristic
        // AltNews often puts verdict in title or first paragraph, but doesn't have a standard meta tag for it always.
        // We can try to infer from common keywords in title
        let verdict = "Mixed/Check Text";
        const lowerTitle = title.toLowerCase();
        if (lowerTitle.includes("false") || lowerTitle.includes("fake") || lowerTitle.includes("hoax")) {
            verdict = "False";
        } else if (lowerTitle.includes("true") || lowerTitle.includes("fact")) {
            // "Fact" usually implies it's a fact check, not necessarily true, but let's be careful.
            // AltNews is mostly debunking, so "False" is a safe bet if not explicitly "True".
        }

        return {
            source: 'altnews.in',
            url,
            title,
            publish_date,
            author,
            claim: claim || title, // Fallback to title if claim not found
            verdict,
            content: content.substring(0, 5000) // Limit content size
        };
    }
};
