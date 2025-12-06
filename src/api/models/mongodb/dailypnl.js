const mongoose = require('mongoose');

const DailyPnlSchema = new mongoose.Schema({
  // Llave compuesta (account + date)
  account:    { type: String, required: true, trim: true }, 
  date:       { type: Date, required: true },

  // Datos financieros
  realized:   { type: Number, default: 0 },
  unrealized: { type: Number, default: 0 },

  // Auditoría (Gestionada manualmente o por timestamps si se habilitara, 
  // pero seguiremos tu patrón de auditoría manual si es necesario, 
  // aunque tu modelo pide createdAt/updatedAt nativos)
  createdAt:  { type: Date, default: Date.now },
  updatedAt:  { type: Date, default: Date.now }

}, { 
  collection: 'DailyPnl', 
  versionKey: false 
});

// Índice único compuesto
DailyPnlSchema.index({ account: 1, date: 1 }, { unique: true });

module.exports = mongoose.model('DailyPnl', DailyPnlSchema);