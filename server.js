import express from 'express';
import dotenv from 'dotenv';
import { connectDB } from './src/config/db.js';
import reconciliationRoutes from './src/routes/reconciliation.routes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// Main Application Routes
app.use('/api', reconciliationRoutes);

// Simple Health Check
app.get('/health', (req, res) => {
  res.json({ status: 'OK', message: 'Reconciliation Engine Is Operational' });
});

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server executing successfully on port ${PORT}`);
  });
});