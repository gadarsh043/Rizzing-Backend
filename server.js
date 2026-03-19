const express = require('express');
const multer = require('multer');
const Tesseract = require('tesseract.js');
const OpenAI = require('openai');
const cors = require('cors');
const fs = require('fs');
const sharp = require('sharp');
require('dotenv').config();

const app = express();
const upload = multer({ dest: 'uploads/' });

app.use(express.json());

// CORS configuration
const allowedOrigins = [
  'http://localhost:5173', // Vite dev server
  'http://localhost:3000', // Optional local frontend
  'https://rizzing-frontend.netlify.app'
];
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  methods: ['GET', 'POST'],
}));

app.post('/rizzing', upload.array('images', 5), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No images uploaded' });
    }

    const apiKey = req.headers['x-api-key'] || process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(401).json({ error: 'API key required' });
    }

    const openai = new OpenAI({
      apiKey,
      baseURL: 'https://api.groq.com/openai/v1',
    });

    let allText = '';

    for (const file of req.files) {
      const inputImagePath = file.path;
      const croppedImagePath = `uploads/cropped-${file.filename}`;
      const metadata = await sharp(inputImagePath).metadata();
      const { width, height } = metadata;
      
      // Attempting to crop out common top/bottom UI leaving the center profile
      const cropWidth = Math.min(600, Math.floor(width * 0.5));
      const cropHeight = Math.min(400, Math.floor(height * 0.5));
      const left = Math.max(0, Math.floor((width - cropWidth) / 2));
      const top = Math.max(0, Math.floor((height - cropHeight) / 2));

      let imageBuffer;
      try {
        imageBuffer = await sharp(inputImagePath)
          .extract({ left, top, width: cropWidth, height: cropHeight })
          .resize(800, 800, { fit: 'inside', withoutEnlargement: true })
          .toBuffer();
        await sharp(imageBuffer).toFile(croppedImagePath);
      } catch (cropErr) {
        console.warn('Cropping failed, using original image:', cropErr.message);
        fs.copyFileSync(inputImagePath, croppedImagePath);
      }

      const { data: { text } } = await Tesseract.recognize(croppedImagePath, 'eng');
      allText += text + '\n';

      fs.unlinkSync(inputImagePath);
      fs.unlinkSync(croppedImagePath);
    }

    console.log('OCR Text (Combined):', allText);

    const prompt = `Craft a casual, flirty opening line for this dating profile context: "${allText}". Return only the pickup line, no additional text or explanations.`;
    
    // Using Groq Llama 3 70B for fast, high-quality responses
    const response = await openai.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 100,
    });

    const rizzLine = response.choices[0].message.content.trim();
    res.json({ line: rizzLine, ocrText: allText });
  } catch (err) {
    console.error('Backend error:', err);
    res.status(500).json({ error: 'Something went wrong on our end!' });
  }
});

app.post('/generate-line', async (req, res) => {
  try {
    const { ocrText, tone } = req.body;
    if (!ocrText) return res.status(400).json({ error: 'No profile text provided' });

    const apiKey = req.headers['x-api-key'] || process.env.GROQ_API_KEY;
    if (!apiKey) return res.status(401).json({ error: 'API key required' });

    const openai = new OpenAI({ apiKey, baseURL: 'https://api.groq.com/openai/v1' });

    const toneInstructions = {
      Witty:      'clever, witty, and uses a smart observation or wordplay',
      Cheesy:     'playfully cheesy and uses a fun pun related to something in their profile',
      Direct:     'confident and direct, referencing specifics from their profile',
      Playful:    'lighthearted and playful, asking a fun question based on their profile',
      Mysterious: 'introspective and mysterious, sparking curiosity',
      Bold:       'bold and confident, skipping small talk with a direct proposal',
    };
    const toneDesc = toneInstructions[tone] || toneInstructions.Witty;

    const prompt = `Craft a ${toneDesc} opening message for this dating profile context: "${ocrText}". Make it specific to something in their actual profile. Return only the pickup line, no explanations.`;

    const response = await openai.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 100,
    });

    res.json({ line: response.choices[0].message.content.trim() });
  } catch (err) {
    console.error('Backend error:', err);
    res.status(500).json({ error: 'Failed to generate line' });
  }
});

app.post('/reply', async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'No conversation text provided' });
    }

    const apiKey = req.headers['x-api-key'] || process.env.GROQ_API_KEY;
    if (!apiKey) {
      return res.status(401).json({ error: 'API key required' });
    }

    const openai = new OpenAI({
      apiKey,
      baseURL: 'https://api.groq.com/openai/v1',
    });

    const prompt = `She said: "${text}". Suggest a witty, flirty reply. Return only the reply, no additional text or explanations.`;
    const response = await openai.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 100,
    });

    const reply = response.choices[0].message.content.trim();
    res.json({ reply });
  } catch (err) {
    console.error('Backend error:', err);
    res.status(500).json({ error: 'Failed to generate reply' });
  }
});

app.post('/optimize-bio', async (req, res) => {
  try {
    const { name, age, job, bio, interests } = req.body;
    
    const apiKey = req.headers['x-api-key'] || process.env.GROQ_API_KEY;
    if (!apiKey) return res.status(401).json({ error: 'API key required' });

    const openai = new OpenAI({
      apiKey,
      baseURL: 'https://api.groq.com/openai/v1',
    });

    const prompt = `Rewrite this dating app bio to be highly attractive, witty, and engaging.
Name: ${name}, Age: ${age}, Job: ${job}
Current Bio: ${bio}
Interests: ${interests ? interests.join(', ') : ''}
Requirements: Return ONLY the modern, rewritten bio text. Keep it under 2 sentences. Make it stand out.`;

    const response = await openai.chat.completions.create({
      model: 'llama-3.3-70b-versatile',
      messages: [{ role: 'user', content: prompt }],
      max_tokens: 150,
    });

    res.json({ optimizedBio: response.choices[0].message.content.trim() });
  } catch (err) {
    console.error('Backend error:', err);
    res.status(500).json({ error: 'Failed to optimize bio' });
  }
});

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Backend running on port ${port}`));