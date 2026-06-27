import { Transaction } from '../models/transaction.model.js';

/**
 * Helper to check if transaction types match or map correctly across perspectives
 */
const typesMatch = (userType, exchangeType) => {
  if (userType === exchangeType) return true;
  
  // Handshake rule: USER transferring out means EXCHANGE sees it transferring in
  if (userType === 'TRANSFER_OUT' && exchangeType === 'TRANSFER_IN') return true;
  if (userType === 'TRANSFER_IN' && exchangeType === 'TRANSFER_OUT') return true;
  
  return false;
};

/**
 * Core matching execution algorithm
 */
export const runReconciliation = async (options = {}) => {
  // Use runtime configuration overrides or fall back to system env settings
  const timeToleranceSeconds = parseInt(options.timestampTolerance || process.env.TIMESTAMP_TOLERANCE_SECONDS || 300);
  const qtyTolerancePct = parseFloat(options.quantityTolerance || process.env.QUANTITY_TOLERANCE_PCT || 0.01);

  // Fetch only clean, parseable items to run reconciliation on
  const userTxes = await Transaction.find({ source: 'USER', isValid: true });
  const exchangeTxes = await Transaction.find({ source: 'EXCHANGE', isValid: true });

  const matchedExchangeIds = new Set();
  const reports = [];

  // Initialize summary tallies
  let matchedCount = 0;
  let conflictingCount = 0;

  for (const uTx of userTxes) {
    // 1. Narrow down matching candidates using optimization rules
    const timeLowerBound = new Date(uTx.timestamp.getTime() - timeToleranceSeconds * 1000);
    const timeUpperBound = new Date(uTx.timestamp.getTime() + timeToleranceSeconds * 1000);

    // Find any potential counterpart matches in our loaded exchange pool
    const candidates = exchangeTxes.filter(eTx => {
      if (matchedExchangeIds.has(eTx._id.toString())) return false; // skip already claimed records
      if (eTx.asset !== uTx.asset) return false;
      return eTx.timestamp >= timeLowerBound && eTx.timestamp <= timeUpperBound;
    });

    if (candidates.length === 0) {
      // No exchange counterparts within time frame -> Unmatched User
      reports.push({
        status: 'UNMATCHED_USER',
        userTransaction: uTx,
        reason: 'No matching transaction asset or time window found on the exchange.'
      });
      continue;
    }

    // 2. Evaluate candidates against precise fields (Type & Quantity)
    let bestMatch = null;
    let conflictCandidate = null;

    for (const candidate of candidates) {
      const typeOk = typesMatch(uTx.type, candidate.type);
      
      // Calculate variance percentage: |UserQty - ExchangeQty| / UserQty
      const qtyDelta = Math.abs(uTx.quantity - candidate.quantity);
      const qtyVariancePct = (qtyDelta / uTx.quantity) * 100;
      const qtyOk = qtyVariancePct <= qtyTolerancePct;

      if (typeOk && qtyOk) {
        bestMatch = candidate;
        break; // found our clean match!
      } else if (typeOk && !qtyOk) {
        conflictCandidate = candidate; // holds potential conflict profile
      }
    }

    // 3. Assign category bucket based on properties found
    if (bestMatch) {
      matchedExchangeIds.add(bestMatch._id.toString());
      matchedCount++;
      reports.push({
        status: 'MATCHED',
        userTransaction: uTx,
        exchangeTransaction: bestMatch,
        reason: 'Transaction successfully paired within tolerances.'
      });
    } else if (conflictCandidate) {
      matchedExchangeIds.add(conflictCandidate._id.toString());
      conflictingCount++;
      reports.push({
        status: 'CONFLICTING',
        userTransaction: uTx,
        exchangeTransaction: conflictCandidate,
        reason: `Matched by proximity, but quantity variance exceeds tolerance threshold.`
      });
    } else {
      reports.push({
        status: 'UNMATCHED_USER',
        userTransaction: uTx,
        reason: 'Assets aligned in window framework, but operation types are conflicting.'
      });
    }
  }

  // 4. Any remaining exchange entries are flagged as unmatched
  const unmatchedExchangeRecords = exchangeTxes.filter(eTx => !matchedExchangeIds.has(eTx._id.toString()));
  for (const eTx of unmatchedExchangeRecords) {
    reports.push({
      status: 'UNMATCHED_EXCHANGE',
      exchangeTransaction: eTx,
      reason: 'Transaction documented on exchange record but missing from user input logs.'
    });
  }

  return {
    summary: {
      matched: matchedCount,
      conflicting: conflictingCount,
      unmatchedUser: reports.filter(r => r.status === 'UNMATCHED_USER').length,
      unmatchedExchange: unmatchedExchangeRecords.length,
    },
    details: reports
  };
};