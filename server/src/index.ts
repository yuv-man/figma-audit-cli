import express from 'express';
import cors from 'cors';
import path from 'path';
import auditRoutes from './routes/audit';

const app = express();
const PORT = process.env.PORT || 5002;

// Middleware
app.use(cors());
app.use(express.json());

// Serve screenshots statically
app.use('/screenshots', express.static(path.join(__dirname, '../screenshots')));

// API routes
app.use('/api/audit', auditRoutes);

// Health check
app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
