// content.js

// Listen for messages from popup or background
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === "extractText") {
        const text = extractPageContent();
        sendResponse({ text: text });
    }
});

function extractPageContent() {
    // Simple extraction: get all paragraph text
    // In a real app, use something like Readability.js
    const paragraphs = document.querySelectorAll('p, h1, h2, h3, li');
    let textContent = "";

    paragraphs.forEach(p => {
        if (p.innerText.length > 20) { // Filter out short snippets
            textContent += p.innerText + "\n";
        }
    });

    // Limit to first 2000 chars to save tokens/bandwidth for MVP
    return textContent.substring(0, 2000);
}
