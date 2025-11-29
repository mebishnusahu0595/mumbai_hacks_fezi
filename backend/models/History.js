const mongoose = require('mongoose');

const historySchema = new mongoose.Schema({
    claim: {
        type: String,
        required: true
    },
    verdict: {
        type: String,
        required: true
    },
    confidence: {
        type: Number,
        required: true
    },
    explanation: {
        type: String,
        required: true
    },
    evidence_snippet: {
        type: String,
        default: ''
    },
    source: {
        type: String,
        required: true
    },
    hasImage: {
        type: Boolean,
        default: false
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
});

// Index for faster queries (most recent first)
historySchema.index({ timestamp: -1 });

module.exports = mongoose.model('History', historySchema);
