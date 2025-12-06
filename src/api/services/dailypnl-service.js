// 1. AQUI ESTÁ LA BITÁCORA Y RESPUESTAS (Igual que en tu ejemplo)
const { OK, FAIL, BITACORA, DATA, AddMSG } = require('../../middlewares/respPWA.handler');

// 2. AQUI ESTÁ EL DB HANDLER DE MONGO 
// (Este archivo internamente ya importa el modelo 'DailyPnl', por eso no hace falta importarlo aquí arriba)
const mongo = require('./dailypnl/mongo'); 

// 3. HANDLER DE DB NO SOPORTADA
const { handleUnsupported } = require('./common/unsupportedDb');

// 4. CONFIGURACIÓN DE COSMOS DB Y DOTENV (Igual que en tu ejemplo)
const { connectToAzureCosmosDB } = require('../../config/connectToAzureCosmosDB');
const dotenvXConfig = require('../../config/dotenvXConfig');

// ================= Helpers Cosmos =================
// (Este helper es necesario aquí porque la lógica de Cosmos la construimos en este archivo, 
// a diferencia de Mongo que la delegamos a su propio módulo)
function buildCosmosQuery(q = {}) {
  let query = "SELECT * FROM c";
  const parameters = [];
  const conditions = [];

  // Filtro por Account
  if (q.account) {
    conditions.push("c.account = @account");
    parameters.push({ name: "@account", value: String(q.account) });
  }
  // Filtro por Date (Cosmos suele usar Strings ISO para fechas)
  if (q.date) {
    conditions.push("c.date = @date");
    parameters.push({ name: "@date", value: String(q.date) });
  }

  // Puedes agregar más filtros si lo necesitas (realized, unrealized, etc.)

  if (conditions.length > 0) query += " WHERE " + conditions.join(" AND ");

  return { query, parameters };
}

// ================= Dispatcher =================
async function crudDailyPnl(req) {
  let bitacora = BITACORA();
  let data = DATA();
  
  // Normalización de query params (para soportar llamadas OData o directas)
  const query = (req.req?.query || req.query || req._.query || {});
  const { ProcessType, DBServer } = query;
  data.processType = ProcessType;
  const db = (DBServer || 'mongodb').toLowerCase(); // Default a Mongo

  const body = req.req.body || {};
  bitacora.processType = ProcessType;
  bitacora.dbServer = DBServer;

  try {
    switch (ProcessType) {
      
      // ================= LECTURA (READ) =================
      case 'GetAll':
      case 'GetById': {
        if (db === 'mongodb') {
           // Usamos el módulo 'mongo' importado arriba
           const res = await mongo.get(query, body);
           data.dataRes = res;
        } else if (db === 'azure') {
           const container = connectToAzureCosmosDB(dotenvXConfig.COSMOSDB_CONTAINER);
           // Si es GetById, intentamos sacar la data del body.data o del query
           const filterData = (ProcessType === 'GetById') ? (body.data || query) : query;
           const qSpec = buildCosmosQuery(filterData);
           const { resources } = await container.items.query(qSpec).fetchAll();
           data.dataRes = resources;
        } else { return handleUnsupported(bitacora, data, db).result; }
        
        data.status = 200;
        data.messageUSR = 'Lectura exitosa';
        // Registramos en bitácora
        AddMSG(bitacora, data, 'OK', 200, true);
        break;
      }

      // ================= CREACIÓN (CREATE) =================
      case 'Create':
      case 'AddOne': {
        const payload = body.data || body; 
        const arr = Array.isArray(payload) ? payload : [payload];

        if (db === 'mongodb') {
           const inserted = await mongo.create(arr);
           data.dataRes = JSON.parse(JSON.stringify(inserted));
        } else if (db === 'azure') {
           const container = connectToAzureCosmosDB(dotenvXConfig.COSMOSDB_CONTAINER);
           const promises = arr.map(doc => {
              // Generar ID para Cosmos si no viene
              if (!doc.id) doc.id = `${doc.account}-${new Date(doc.date).toISOString().split('T')[0]}`; 
              // Convertir fechas a string para JSON de Cosmos
              doc.date = new Date(doc.date).toISOString(); 
              doc.createdAt = new Date().toISOString();
              return container.items.create(doc);
           });
           const results = await Promise.all(promises);
           data.dataRes = results.map(r => r.resource);
        } else { return handleUnsupported(bitacora, data, db).result; }

        data.status = 201;
        data.messageUSR = 'Creación exitosa';
        AddMSG(bitacora, data, 'OK', 201, true);
        break;
      }

      // ================= ACTUALIZACIÓN (UPDATE) =================
      case 'UpdateOne': {
        // 1. Extraemos todo del Body (llaves + datos a cambiar)
        const payload = body.data || body || {};
        
        // 2. Identificamos a QUIÉN actualizar usando el payload
        // (Mantenemos query como respaldo por si acaso, pero priorizamos body)
        const keys = { 
            account: payload.account || query.account, 
            date:    payload.date    || query.date 
        };

        if (!keys.account || !keys.date) throw new Error("Faltan llaves account/date en el body para Update");

        // 3. Los cambios son el mismo payload
        const changes = payload;

        if (db === 'mongodb') {
            const filter = { account: keys.account, date: new Date(keys.date) };
            
            // mongo.update usa $set internamente, así que solo actualizará los campos que vengan
            const updated = await mongo.update(filter, changes);
            
            if(!updated) throw new Error("No encontrado para actualizar");
            
            // Limpieza para evitar crash
            data.dataRes = JSON.parse(JSON.stringify(updated));

        } else if (db === 'azure') {
            const container = connectToAzureCosmosDB(dotenvXConfig.COSMOSDB_CONTAINER);
            
            // 1. Usar formato ISO para la BÚSQUEDA (encontrar el registro original)
            const keysForCosmos = {
                account: keys.account,
                date: new Date(keys.date).toISOString() 
            };
            
            const qSpec = buildCosmosQuery(keysForCosmos);
            const { resources } = await container.items.query(qSpec).fetchAll();
            if(resources.length === 0) throw new Error("No encontrado en Cosmos para actualizar");
            
            const doc = resources[0];

            // 2. PREVENCIÓN DE CORRUPCIÓN DE FECHAS (El arreglo clave)
            // Si en los cambios viene una fecha, la forzamos a formato ISO
            // para que no sobrescriba la fecha buena con una fecha corta.
            if (changes.date) {
                changes.date = new Date(changes.date).toISOString();
            }

            // 3. Preparar el documento actualizado
            const updatedDoc = { 
                ...doc,        // Datos originales
                ...changes,    // Datos nuevos (con la fecha ya corregida)
                updatedAt: new Date().toISOString() 
            };

            // 4. Asegurar integridad de llaves (ID y Partition Key no se deben tocar)
            updatedDoc.id = doc.id;
            updatedDoc.account = doc.account;

            // 5. Ejecutar el reemplazo (Pasando ID y Partition Key)
            const { resource } = await container.item(doc.id, doc.account).replace(updatedDoc);
            
            data.dataRes = resource;
        } else { return handleUnsupported(bitacora, data, db).result; }

        data.status = 201; 
        data.messageUSR = 'Actualización exitosa';
        AddMSG(bitacora, data, 'OK', 201, true);
        break;
      }

      // ================= BORRADO (DELETE) =================
      case 'DeleteHard': {
        // 1. Buscamos los datos en el Body (prioridad) o en Query (respaldo)
        const payload = body.data || body || {};
        const keys = { 
            account: payload.account || query.account, 
            date:    payload.date    || query.date 
        };

        if (!keys.account || !keys.date) throw new Error("Faltan llaves account/date (en body o query) para Delete");

        if (db === 'mongodb') {
            const filter = { account: keys.account, date: new Date(keys.date) };
            const deleted = await mongo.hardDelete(filter);
            if(!deleted) throw new Error("No encontrado para eliminar");
            data.dataRes = { message: 'Eliminado de Mongo' };
        } else if (db === 'azure') {
            const container = connectToAzureCosmosDB(dotenvXConfig.COSMOSDB_CONTAINER);

            // 1. Aseguramos el formato de fecha ISO (Igual que en Update)
            const keysForCosmos = {
                account: keys.account,
                date: new Date(keys.date).toISOString()
            };

            const qSpec = buildCosmosQuery(keysForCosmos);
            const { resources } = await container.items.query(qSpec).fetchAll();
            
            if(resources.length === 0) throw new Error("No encontrado en Cosmos para eliminar");
            
            const doc = resources[0];

            // 👇 CORRECCIÓN CLAVE: Pasar doc.account como segundo parámetro
            // await container.item(ID, PARTITION_KEY).delete();
            await container.item(doc.id, doc.account).delete(); 
            
            data.dataRes = { message: 'Eliminado de Cosmos' };
        } else { return handleUnsupported(bitacora, data, db).result; }

        data.status = 201;
        data.messageUSR = 'Borrado exitoso';
        AddMSG(bitacora, data, 'OK', 201, true);
        break;
      }

      default:
        throw new Error(`ProcessType '${ProcessType}' no soportado.`);
    }

    // Respuesta final Express
    req._.res.status(data.status);
    return OK(bitacora);

  } catch (error) {
    // Manejo de errores centralizado
    data.status = 500;
    data.messageUSR = error.message || 'Error interno';
    data.messageDEV = error.stack || error.toString();
    data.dataRes = error;
    // Si la bitácora falló antes, aseguramos devolver un FAIL
    return FAIL(AddMSG(bitacora, data, 'FAIL'));
  }
}

module.exports = { crudDailyPnl };