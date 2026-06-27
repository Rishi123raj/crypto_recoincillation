import express from 'express';
import { 
  triggerReconciliation, 
  getSummary, 
  getUnmatched, 
  getFullCsvReport 
} from '../controllers/reconciliation.controller.js';

const router = express.Router();

router.post('/reconcile', triggerReconciliation);
router.get('/report/:runId', getFullCsvReport);
router.get('/report/:runId/summary', getSummary);
router.get('/report/:runId/unmatched', getUnmatched);

export default router;