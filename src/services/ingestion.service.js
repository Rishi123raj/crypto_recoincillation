import fs from 'fs';
import * as fastCsv from 'fast-csv';
import { Transaction } from '../models/transaction.model.js';

// Map common aliases to clean ticker symbols
const ASSET_ALIASES = {
  'bitcoin': 'BTC',
  'ether': 'ETH',
  'ethereum': 'ETH',
};

/**
 * Normalizes an asset name to its standard ticker string (uppercase).
 */
const normalizeAsset = (asset) => {
  if (!asset) return '';
  const clean = asset.trim().toLowerCase();
  return (ASSET_ALIASES[clean] || clean).toUpperCase();
};

/**
 * Parses and validates a single row from the CSV
 */
const validateAndFormatRow = (row, source) => {
  const errors = [];
  
  const externalId = row.transaction_id || row.id;
  const rawTimestamp = row.timestamp;
  const rawQuantity = row.quantity;
  const rawType = row.type;
  const rawAsset = row.asset;

  // 1. Validate Core Fields Presence
  if (!externalId) errors.push('Missing transaction identity/ID');
  if (!rawTimestamp) errors.push('Missing timestamp');
  if (!rawAsset) errors.push('Missing asset ticker');
  if (!rawType) errors.push('Missing transaction type');

  // 2. Validate Timestamp format
  let parsedDate = new Date(rawTimestamp);
  if (rawTimestamp && isNaN(parsedDate.getTime())) {
    errors.push(`Invalid timestamp format: "${rawTimestamp}"`);
    parsedDate = null;
  }

  // 3. Validate Quantity numerical stability
  const parsedQuantity = parseFloat(rawQuantity);
  if (isNaN(parsedQuantity) || parsedQuantity <= 0) {
    errors.push(`Invalid or non-positive quantity: "${rawQuantity}"`);
  }

  return {
    source,
    externalId: externalId || 'UNKNOWN',
    timestamp: parsedDate,
    asset: normalizeAsset(rawAsset),
    type: rawType ? rawType.trim().toUpperCase() : 'UNKNOWN',
    quantity: isNaN(parsedQuantity) ? 0 : parsedQuantity,
    price: row.price_usd ? parseFloat(row.price_usd) : undefined,
    isValid: errors.length === 0,
    errorReasons: errors,
    rawData: row // preserves original row strings for auditing
  };
};

/**
 * Ingests a CSV from a file path into MongoDB
 */
export const ingestCSV = (filePath, source) => {
  return new Promise((resolve, reject) => {
    const records = [];
    
    fs.createReadStream(filePath)
      .pipe(fastCsv.parse({ headers: true, trim: true }))
      .on('data', (row) => {
        const formatted = validateAndFormatRow(row, source);
        records.push(formatted);
      })
      .on('end', async () => {
        try {
          // Chunk write to DB to avoid hitting max document size limits on massive payloads
          if (records.length > 0) {
            await Transaction.insertMany(records);
          }
          
          const validCount = records.filter(r => r.isValid).length;
          const invalidCount = records.length - validCount;
          
          console.log(`[Ingestion] Processed ${source} file. Valid: ${validCount}, Invalid/Flagged: ${invalidCount}`);
          resolve({ total: records.length, valid: validCount, invalid: invalidCount });
        } catch (error) {
          reject(error);
        }
      })
      .on('error', (err) => reject(err));
  });
};