// popup.js

document.addEventListener('DOMContentLoaded', () => {
    const scanBtn = document.getElementById('scan-btn');
    const resetBtn = document.getElementById('reset-btn');
    const loader = document.getElementById('loader');
    const initialView = document.getElementById('initial-view');
    const resultView = document.getElementById('result-view');

    const verdictText = document.getElementById('verdict-text');
    const confidenceText = document.getElementById('confidence-text');
    const explanationText = document.getElementById('explanation-text');
    const sourceText = document.getElementById('source-text');
    
    const chatInput = document.getElementById('chat-input');
    const sendChatBtn = document.getElementById('send-chat');
    const chatMessages = document.getElementById('chat-messages');
    
    let scanContext = '';
    let scanResultData = null;

    scanBtn.addEventListener('click', async () => {
        showLoader();

        try {
            // 1. Get active tab
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

            // 2. Ask content script to extract text
            chrome.tabs.sendMessage(tab.id, { action: "extractText" }, async (response) => {
                if (chrome.runtime.lastError) {
                    showError("Could not connect to page. Try reloading.");
                    return;
                }

                if (!response || !response.text) {
                    showError("No text found on this page.");
                    return;
                }

                // 3. Send text to background script to check with backend
                // For MVP, we just take the first 500 chars as the "claim" or summary
                // In a real app, we'd extract specific claims.
                // Here we assume the user wants to check the "topic" of the page.
                // OR, better: let's just send the first chunk as a claim for now.
                const claim = response.text.substring(0, 500).replace(/\n/g, " ");

                chrome.runtime.sendMessage({ action: "checkClaim", claim: claim }, (apiResponse) => {
                    if (apiResponse && apiResponse.success) {
                        showResult(apiResponse.data, response.text);
                    } else {
                        showError(apiResponse.error || "Backend connection failed.");
                    }
                });
            });
        } catch (e) {
            showError(e.message);
        }
    });

    resetBtn.addEventListener('click', () => {
        resultView.style.display = 'none';
        initialView.style.display = 'block';
        chatMessages.innerHTML = '';
        chatInput.value = '';
    });

    sendChatBtn.addEventListener('click', () => sendChatMessage());
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendChatMessage();
    });

    async function sendChatMessage() {
        const question = chatInput.value.trim();
        if (!question) return;

        // Add user message
        addChatMessage(question, 'user');
        chatInput.value = '';
        sendChatBtn.disabled = true;

        try {
            const response = await fetch('http://localhost:3000/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    question: question,
                    context: scanContext,
                    scanResult: scanResultData
                })
            });

            const data = await response.json();
            addChatMessage(data.answer || 'Sorry, I could not process that.', 'assistant');
        } catch (err) {
            console.error('Chat error:', err);
            addChatMessage('Error: Could not get response.', 'assistant');
        } finally {
            sendChatBtn.disabled = false;
        }
    }

    function addChatMessage(text, sender) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `chat-message ${sender}`;
        msgDiv.textContent = text;
        chatMessages.appendChild(msgDiv);
        chatMessages.scrollTop = chatMessages.scrollHeight;
    }

    function showLoader() {
        initialView.style.display = 'none';
        resultView.style.display = 'none';
        loader.style.display = 'block';
    }

    function showResult(data, context = '') {
        loader.style.display = 'none';
        resultView.style.display = 'block';

        verdictText.textContent = data.verdict;
        verdictText.className = `verdict ${data.verdict}`;

        confidenceText.textContent = `Confidence: ${data.confidence}%`;
        explanationText.textContent = data.explanation;
        sourceText.textContent = `Source: ${data.source}`;
        
        // Store context for chat
        scanContext = context;
        scanResultData = data;
        chatMessages.innerHTML = '';
    }

    function showError(msg) {
        loader.style.display = 'none';
        initialView.style.display = 'block';
        alert(msg);
    }
});
