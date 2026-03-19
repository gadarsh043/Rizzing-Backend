# Rizzing - Backend

The core intelligence behind the Rizzing app. A lightweight, robust Express.js server that handles file uploads, complex OCR text extraction, and ultra-fast inference via the Groq SDK.

## Features
- **Stateless Multiple Uploads**: Uses `multer` in-memory/temp storage to process up to 5 images without accumulating cloud storage costs.
- **OCR Integration**: Utilizes `tesseract.js` and `sharp` to detect and extract textual context from raw dating profile screenshots.
- **Fast Groq Inference**: Takes advantage of Groq's high-speed inference endpoints mapping to the `llama3-70b-8192` model.
- **Targeted Chat Replies**: Exposes a `/reply` endpoint specifically for chat timeline responses.
- **Profile AI Optimization**: Exposes an `/optimize-bio` endpoint configured to rewrite user bios with flirty magnetism.

## Setup
1. Clone repo, run `npm install`
2. Run `npm start`
3. Ensure you have copied `.env.example` to `.env` and provided your `GROQ_API_KEY`.
