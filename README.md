# FEZI - AI-Powered Fact Verification System

FEZI is an advanced fact-checking platform that combines AI-powered multimodal analysis, Google Fact Check Tools API, and intelligent web scraping to combat misinformation and deliver instant, accurate verdicts on any claim.

## Features

### Core Capabilities
- **AI-Powered Analysis**: Utilizes Qwen VL 30B model for advanced multimodal text and image processing
- **Real-Time Verification**: Instant fact-checking against global databases and trusted sources
- **Image Analysis**: OCR and visual content analysis for screenshots and memes
- **Chrome Extension**: Seamless browser integration for one-click fact-checking
- **Interactive Chat**: Context-aware Q&A for detailed explanations
- **History Tracking**: Complete verification history with MongoDB storage

### Technology Stack
- **Frontend**: React + Vite with GSAP animations
- **Backend**: Node.js + Express
- **AI Model**: Qwen VL 30B via Ollama/Pipeshift
- **Database**: MongoDB for history and memory management
- **APIs**: Google Fact Check Tools API
- **Web Scraping**: Puppeteer-based scraper for 50+ fact-checking sources

## Project Structure

```
FEZI/
├── frontend/           # React application
│   ├── src/
│   │   ├── App.jsx    # Main application component
│   │   └── index.css  # Styling
│   └── public/        # Static assets
├── backend/           # Node.js server
│   ├── server.js      # Express server
│   ├── models/        # MongoDB models
│   ├── services/      # Fact-checking services
│   └── scraper/       # Web scraping utilities
└── extension/         # Chrome extension
    ├── manifest.json  # Extension configuration
    ├── popup.html     # Extension popup UI
    └── background.js  # Background service worker
```

## Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or cloud instance)
- Ollama with Qwen VL model
- Chrome browser (for extension)

### Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Start MongoDB service

4. Run the server:
```bash
node server.js
```

The backend will start on `http://localhost:3000`

### Frontend Setup

1. Navigate to the frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

The frontend will start on `http://localhost:5173`

### Chrome Extension Setup

1. Open Chrome and navigate to `chrome://extensions/`
2. Enable "Developer mode"
3. Click "Load unpacked"
4. Select the `extension/` directory

## Usage

### Web Application
1. Visit `http://localhost:5173`
2. Enter a claim or upload an image
3. Click "VERIFY" to get instant fact-check results
4. View detailed verdict, confidence score, and evidence

### Chrome Extension
1. Click the FEZI extension icon
2. Use "START SCANNING" to analyze the current webpage
3. Or enter a custom claim for verification
4. View results directly in the extension popup

## API Endpoints

### POST /api/check
Verify a claim with optional image analysis

**Request Body:**
```json
{
  "claim": "string",
  "image": "base64_string (optional)",
  "context": "string (optional)"
}
```

**Response:**
```json
{
  "verdict": "TRUE/FALSE/MIXED/UNVERIFIED",
  "confidence": "0-100",
  "explanation": "string",
  "evidence_snippet": "string",
  "source": "string"
}
```

### GET /api/history
Retrieve fact-checking history

## Data Sources

FEZI aggregates information from multiple trusted sources:
- Google Fact Check Tools API
- FactCheck.org
- Alt News
- Boom Live
- Snopes
- PolitiFact
- 50+ additional fact-checking websites

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is open source and available for educational purposes.

## Contact

For questions or support, please open an issue on GitHub.

---

Built with determination for Mumbai Hackathon 2025