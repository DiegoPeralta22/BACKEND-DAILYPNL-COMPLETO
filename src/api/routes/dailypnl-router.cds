using Financial as myfin from '../models/dailypnl';

// Vincula este router con tu controller JS
@impl: 'src/api/controllers/dailypnl-controller.js'
service DailyPnlRoute @(path: '/api/financial/dailypnl') {

  // Exponemos la entidad como proyección
  @cds.autoexpose
  entity DailyPnl as projection on myfin.DailyPnl;

  // Dispatcher único (CRUD)
  @Core.Description: 'CRUD dispatcher para DailyPnl'
  @path: 'crud'
  action crud(
    // Tipo de operación
    ProcessType : String,

    // Claves y campos para filtros (Mismos campos que tu modelo)
    account     : String,
    date        : Date,
    realized    : Decimal(15, 2),
    unrealized  : Decimal(15, 2),
    // Puedes agregar createdAt/updatedAt si planeas filtrar por ellos

    // Carga útil flexible
    data        : Map
  ) returns DailyPnl; 
  // Nota: Al igual que en gruposet, retornamos la entidad singular. 
  // SAP CDS manejará el array si el servicio responde una lista.
}