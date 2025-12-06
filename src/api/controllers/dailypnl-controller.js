// src/api/controllers/sec-gruposet-controller.js
const cds = require('@sap/cds');
const { crudDailyPnl } = require('../services/dailypnl-service');

class DailyPnlController extends cds.ApplicationService {
  async init() {
    // Delegar todo al dispatcher
    this.on('crud', req => crudDailyPnl(req));
    return super.init();
  }
}

module.exports = DailyPnlController;
