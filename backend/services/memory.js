const fs = require('fs');
const path = require('path');

const MEMORY_FILE = path.join(__dirname, '../memory.json');

// Initialize memory file if not exists
if (!fs.existsSync(MEMORY_FILE)) {
    fs.writeFileSync(MEMORY_FILE, JSON.stringify({ claims: [] }, null, 2));
}

function getMemory() {
    try {
        const data = fs.readFileSync(MEMORY_FILE, 'utf8');
        return JSON.parse(data);
    } catch (e) {
        return { claims: [] };
    }
}

// Simple Levenshtein distance for fuzzy matching
function levenshtein(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    const matrix = [];
    for (let i = 0; i <= b.length; i++) { matrix[i] = [i]; }
    for (let j = 0; j <= a.length; j++) { matrix[0][j] = j; }
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, Math.min(matrix[i][j - 1] + 1, matrix[i - 1][j] + 1));
            }
        }
    }
    return matrix[b.length][a.length];
}

function findClaim(queryText) {
    const memory = getMemory();
    const query = queryText.toLowerCase();

    // 1. Exact match (fast)
    const exact = memory.claims.find(c => c.claim && c.claim.toLowerCase() === query);
    if (exact) return { ...exact, match_type: 'exact' };

    // 2. Fuzzy match (slower but better)
    // Find the best match with < 40% difference or simple substring
    let bestMatch = null;
    let minDistance = Infinity;

    for (const item of memory.claims) {
        if (!item.claim) continue;
        const claim = item.claim.toLowerCase();

        // Substring check
        if (claim.includes(query) || query.includes(claim)) {
            return { ...item, match_type: 'substring' };
        }

        // Levenshtein check (only for reasonably short strings to avoid perf hit)
        if (Math.abs(claim.length - query.length) < 50) {
            const dist = levenshtein(claim, query);
            const maxLen = Math.max(claim.length, query.length);
            const similarity = 1 - (dist / maxLen);

            if (similarity > 0.6 && dist < minDistance) { // > 60% match
                minDistance = dist;
                bestMatch = { ...item, match_type: 'fuzzy', similarity };
            }
        }
    }

    return bestMatch;
}

module.exports = { findClaim };
