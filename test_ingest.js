import dotenv from 'dotenv';
import { connectDB } from './src/config/db.js';
import { ingestCSV } from './src/services/ingestion.service.js';
import { runReconciliation } from './src/services/matching.service.js'; // Import engine
import mongoose from 'mongoose';

dotenv.config();

const runTest = async () => {
  await connectDB();
  await mongoose.connection.db.collection('transactions').deleteMany({});
  
  try {
    await ingestCSV('./user_transactions.csv', 'USER');
    await ingestCSV('./exchange_transactions.csv', 'EXCHANGE');

    console.log("\n--- Executing Engine Matching Sequences ---");
    const reportResults = await runReconciliation();
    
    console.log("Reconciliation Run Completed!");
    console.log("Summary Metrics:", reportResults.summary);

  } catch (error) {
    console.error("Pipeline failed:", error);
  } finally {
    await mongoose.disconnect();
  }
};

runTest();