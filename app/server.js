const express = require('express');
const { MongoClient } = require('mongodb');
const os = require('os');

const app = express();
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://mongo:27017/fruits_db';
const DB_NAME = process.env.DB_NAME || 'fruits_db';

let client;
let db;

async function connectToMongo(retries = 10, delayMs = 2000) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      client = new MongoClient(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      await client.connect();
      db = client.db(DB_NAME);
      console.log(`Connected to MongoDB (${DB_NAME}) on attempt ${attempt}`);
      return;
    } catch (err) {
      console.error(`MongoDB connection attempt ${attempt}/${retries} failed: ${err.message}`);
      if (attempt === retries) throw err;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

app.get('/', async (req, res) => {
  try {
    const apples = await db.collection('fruits').findOne({ name: 'apples' });
    if (!apples) {
      return res.status(404).send('<h1>Hello World!</h1><p>Apples record not found in DB.</p>');
    }

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Hello World - Apples</title>
  <style>
    body { font-family: Arial, sans-serif; max-width: 600px; margin: 60px auto; text-align: center; }
    .card { border: 1px solid #ddd; border-radius: 10px; padding: 24px; box-shadow: 0 2px 8px rgba(0,0,0,0.08); }
    .count { font-size: 2.2rem; color: #c0392b; font-weight: bold; }
    .meta { margin-top: 16px; font-size: 0.9rem; color: #666; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Hello World!</h1>
    <p>Number of apples in the DB:</p>
    <div class="count">${apples.qty}</div>
    <div class="meta">Served by container: <code>${os.hostname()}</code></div>
  </div>
</body>
</html>`;

    res.status(200).send(html);
  } catch (err) {
    console.error('Error querying apples:', err);
    res.status(500).send('<h1>Internal Server Error</h1>');
  }
});

app.get('/api/apples', async (req, res) => {
  try {
    const apples = await db.collection('fruits').findOne({ name: 'apples' });
    if (!apples) return res.status(404).json({ error: 'apples not found' });
    res.status(200).json({ ...apples, servedBy: os.hostname() });
  } catch (err) {
    console.error('API error:', err);
    res.status(500).json({ error: 'Database query failed' });
  }
});

app.get('/health', async (req, res) => {
  try {
    if (!db) return res.status(503).json({ status: 'starting' });
    await db.command({ ping: 1 });
    res.status(200).json({ status: 'ok', container: os.hostname() });
  } catch (err) {
    res.status(503).json({ status: 'unhealthy', error: err.message });
  }
});

async function start() {
  await connectToMongo();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on port ${PORT} (container: ${os.hostname()})`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      if (client) await client.close();
      process.exit(0);
    });
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
