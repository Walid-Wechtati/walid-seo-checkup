require('dotenv').config();

const app = require('./src/app');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SEO Audit Dashboard is running on http://localhost:${PORT}`);
});
