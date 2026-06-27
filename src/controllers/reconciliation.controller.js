import { runReconciliation } from '../services/matching.service.js';
import { ReconciliationRun } from '../models/run.model.js';
import * as fastCsv from 'fast-csv';

export const triggerReconciliation = async (req, res) => {
  try {
    const { timestampTolerance, quantityTolerance } = req.body;
    
    // Execute matching engine
    const results = await runReconciliation({ timestampTolerance, quantityTolerance });
    
    // Persist results to DB
    const savedRun = await ReconciliationRun.create({
      configUsed: {
        timestampTolerance: timestampTolerance || process.env.TIMESTAMP_TOLERANCE_SECONDS || 300,
        quantityTolerance: quantityTolerance || process.env.QUANTITY_TOLERANCE_PCT || 0.01
      },
      summary: results.summary,
      details: results.details
    });

    res.status(201).json({ 
      message: 'Reconciliation run completed successfully.', 
      runId: savedRun._id,
      summary: savedRun.summary 
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getSummary = async (req, res) => {
  try {
    const run = await ReconciliationRun.findById(req.params.runId).select('summary configUsed');
    if (!run) return res.status(404).json({ message: 'Run not found' });
    res.json(run);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getUnmatched = async (req, res) => {
  try {
    const run = await ReconciliationRun.findById(req.params.runId);
    if (!run) return res.status(404).json({ message: 'Run not found' });
    
    const unmatched = run.details.filter(item => 
      ['UNMATCHED_USER', 'UNMATCHED_EXCHANGE'].includes(item.status)
    );
    res.json({ unmatched });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

export const getFullCsvReport = async (req, res) => {
  try {
    const run = await ReconciliationRun.findById(req.params.runId);
    if (!run) return res.status(404).json({ message: 'Run not found' });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=reconciliation_report_${req.params.runId}.csv`);

    const csvStream = fastCsv.format({ headers: true });
    csvStream.pipe(res);

    run.details.forEach(item => {
      csvStream.write({
        Category: item.status,
        Reason: item.reason,
        User_Tx_ID: item.userTransaction?.externalId || '',
        User_Asset: item.userTransaction?.asset || '',
        User_Qty: item.userTransaction?.quantity || '',
        User_Time: item.userTransaction?.timestamp || '',
        Exchange_Tx_ID: item.exchangeTransaction?.externalId || '',
        Exchange_Asset: item.exchangeTransaction?.asset || '',
        Exchange_Qty: item.exchangeTransaction?.quantity || '',
        Exchange_Time: item.exchangeTransaction?.timestamp || ''
      });
    });

    csvStream.end();
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};