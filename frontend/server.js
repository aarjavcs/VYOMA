const express = require('express');
const path = require('path');

const app = express();
const PORT = 5500;

// Serve all static files from the frontend directory
app.use(express.static(path.join(__dirname)));

// Fallback to index.html for SPA-like routing
app.get('*', (req, res) => {
  const ext = path.extname(req.path);
  if (!ext) {
    // If no extension, try to serve as .html
    const htmlPath = path.join(__dirname, req.path + '.html');
    res.sendFile(htmlPath, (err) => {
      if (err) res.sendFile(path.join(__dirname, 'index.html'));
    });
  } else {
    res.status(404).send('Not found');
  }
});

app.listen(PORT, () => {
  console.log(`\n  ⬡ Vyoma Frontend Server`);
  console.log(`  ──────────────────────`);
  console.log(`  → http://localhost:${PORT}`);
  console.log(`  → http://localhost:${PORT}/login`);
  console.log(`  → http://localhost:${PORT}/dashboard\n`);
});
