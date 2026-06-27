import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  source: { 
    type: String, 
    required: true, 
    enum: ['USER', 'EXCHANGE'] 
  },
  isValid: { 
    type: Boolean, 
    default: true 
  },
  errorReasons: [String],
  externalId: { type: String },
  timestamp: { type: Date },
  asset: { type: String },      
  type: { type: String },       
  quantity: { type: Number },
  price: { type: Number },      
  rawData: { type: Map, of: String } 
}, { timestamps: true });

transactionSchema.index({ asset: 1, source: 1, isValid: 1 });
transactionSchema.index({ timestamp: 1 });

export const Transaction = mongoose.model('Transaction', transactionSchema);