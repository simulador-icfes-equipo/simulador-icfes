const express = require("express");
const MetricasEvaluacionService = require("../services/MetricasEvaluacionService");
const ReportePdfService = require("../services/ReportePdfService");
const EvaluacionMicroservicioController = require("../controllers/EvaluacionMicroservicioController");
const { verificarApiKey } = require("../middlewares/apiKeyAuth");

function createEvaluacionRoutes(options = {}) {
    const router = express.Router();
    const metricasService = options.metricasService || new MetricasEvaluacionService();
    const reportePdfService = options.reportePdfService || new ReportePdfService(metricasService);
    const controller = new EvaluacionMicroservicioController(metricasService, reportePdfService);
    const authMiddleware = verificarApiKey(options.apiKey);

    router.post("/metricas", authMiddleware, controller.calcularMetricas);
    router.post("/reporte-pdf", authMiddleware, controller.generarReportePdf);

    return router;
}

module.exports = { createEvaluacionRoutes };
