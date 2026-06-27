import mongoose from 'mongoose';

const runSchema = new mongoose.Schema({
  configUsed: {
    timestampTolerance: Number,
    quantityTolerance: Number
  },
  summary: {
    matched: { type: Number, default: 0 },
    conflicting: { type: Number, default: 0 },
    unmatchedUser: { type: Number, default: 0 },
    unmatchedExchange: { type: Number, default: 0 }
  },
  details: [{
    status: { 
      type: String, 
      enum: ['MATCHED', 'CONFLICTING', 'UNMATCHED_USER', 'UNMATCHED_EXCHANGE'] 
    },
    reason: String,
    userTransaction: { type: mongoose.Schema.Types.Mixed },
    exchangeTransaction: { type: mongoose.Schema.Types.Mixed }
  }]
}, { timestamps: true });

export const ReconciliationRun = mongoose.model('ReconciliationRun', runSchema);