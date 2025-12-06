import axios from 'axios';

// La ruta base coincide con tu dailypnl-router.cds
const API_URL = '/api/financial/dailypnl/crud';

// Usuario por defecto para pruebas (igual que en tu Insomnia)
const DEFAULT_USER = 'AdminDiego';

export const dailyPnlService = {
  
  // GET ALL
 // GET ALL
  getAll: async (dbServer = 'mongodb') => {
    try {
      // OJO: Debe ser axios.post, NO axios.get
      const response = await axios.post(API_URL, {}, { 
        params: {
          ProcessType: 'GetAll',
          DBServer: dbServer,
          LoggedUser: 'AdminDiego'
        }
      });
      // ... resto del código ...

      // Lógica de extracción de datos (Respuesta PWA)
      const bitacora = response.data;
      
      // Si la respuesta trae 'dataRes' directamente en el objeto data (a veces pasa en ciertos handlers)
      if (bitacora.dataRes) return bitacora.dataRes;

      // Si viene dentro del array de logs 'data'
      const dataLog = bitacora.data?.find(d => d.dataRes);
      return dataLog ? dataLog.dataRes : [];
      
    } catch (error) {
      console.error("Error fetching data:", error);
      throw error;
    }
  },

  // ADD ONE
  addOne: async (data, dbServer = 'mongodb') => {
    return axios.post(API_URL, {
      data: data
    }, {
      params: { 
        ProcessType: 'AddOne',
        DBServer: dbServer,
        LoggedUser: DEFAULT_USER // <--- Agregado aquí
      }
    });
  },

  // UPDATE ONE
  updateOne: async (data, dbServer = 'mongodb') => {
    return axios.post(API_URL, {
      data: data
    }, {
      params: { 
        ProcessType: 'UpdateOne',
        DBServer: dbServer,
        LoggedUser: DEFAULT_USER // <--- Agregado aquí
      }
    });
  },

  // DELETE HARD
  deleteHard: async (account, date, dbServer = 'mongodb') => {
    return axios.post(API_URL, {
      data: { account, date }
    }, {
      params: { 
        ProcessType: 'DeleteHard',
        DBServer: dbServer,
        LoggedUser: DEFAULT_USER // <--- Agregado aquí
      }
    });
  }
};