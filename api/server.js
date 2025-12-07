const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const DATA_FILE = path.join(__dirname, '..', 'data', 'winners.json');
const PORT = process.env.PORT || 3000;

// allow your two sites (add or remove origins as needed)
const allowedOrigins = [
  'https://denim-game.vercel.app',
  'https://denim-game-admin.vercel.app',
  'http://localhost:3000',
  'http://localhost:8000'
];
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

// read/write helpers
function readData(){
  try { return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8') || '[]'); }
  catch(e){ return []; }
}
function writeData(arr){
  try { fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true }); }
  catch(e){}
  fs.writeFileSync(DATA_FILE, JSON.stringify(arr, null, 2));
}

// SSE clients
let clients = [];

app.get('/api/winners', (req, res) => {
  res.json(readData());
});

app.post('/api/winners', (req, res) => {
  const { name, ts } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name required' });
  const list = readData();
  list.push({ name: String(name), ts: ts || Date.now() });
  writeData(list);
  // broadcast to SSE clients
  const payload = JSON.stringify(list);
  clients.forEach(c => {
    try { c.write(`data: ${payload}\n\n`); } catch(e){}
  });
  res.status(201).json({ ok: true });
});

app.get('/api/winners/stream', (req, res) => {
  res.set({
    'Cache-Control': 'no-cache',
    'Content-Type': 'text/event-stream',
    'Connection': 'keep-alive'
  });
  // send current value immediately
  res.write(`data: ${JSON.stringify(readData())}\n\n`);
  clients.push(res);
  req.on('close', () => {
    clients = clients.filter(c => c !== res);
  });
});

app.listen(PORT, () => {
  console.log(`Denim API listening on ${PORT}`);
});
