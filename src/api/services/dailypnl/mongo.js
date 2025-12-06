const DailyPnl = require('../../models/mongodb/dailypnl');

// Construir filtro
function buildFilter(q = {}) {
  const f = {};
  if (q.account) f.account = String(q.account);
  // Importante: Castear a Date para Mongo
  if (q.date)    f.date = new Date(q.date); 
  return f;
}

// GET
async function get(paramsQuery = {}, body = {}) {
    const PT = (paramsQuery?.ProcessType || '').toLowerCase();
    
    // GetById (usando llave compuesta)
    if (PT === 'getbyid') {
        const account = body?.data?.account || paramsQuery.account;
        const dateStr = body?.data?.date || paramsQuery.date;

        if (!account || !dateStr) throw new Error('Faltan llaves (account, date)');

        const result = await DailyPnl.findOne({ 
            account: String(account), 
            date: new Date(dateStr) 
        }).lean();
        
        return result || null;
    }

    // GetAll o GetSome
    const filter = buildFilter(paramsQuery);
    return await DailyPnl.find(filter).lean();
}

// CREATE
async function create(docs = []) {
    // Asegurar que las fechas sean objetos Date
    const processedDocs = docs.map(d => ({
        ...d,
        date: new Date(d.date),
        createdAt: new Date(),
        updatedAt: new Date()
    }));
    return await DailyPnl.insertMany(processedDocs, { ordered: true });
}

// UPDATE
async function update(filter = {}, changes = {}) {
    changes.updatedAt = new Date(); // Actualizar timestamp
    return await DailyPnl.findOneAndUpdate(filter, changes, { new: true });
}

// DELETE (Físico, ya que tu modelo no tiene flag de borrado lógico 'ACTIVO')
async function hardDelete(filter = {}) {
    return await DailyPnl.findOneAndDelete(filter);
}

module.exports = { get, create, update, hardDelete, buildFilter };