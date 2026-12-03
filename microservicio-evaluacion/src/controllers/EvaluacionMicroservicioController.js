class EvaluacionMicroservicioController {
    constructor(metricasService, reportePdfService) {
        this.metricasService = metricasService;
        this.reportePdfService = reportePdfService;

        this.calcularMetricas = this.calcularMetricas.bind(this);
        this.generarReportePdf = this.generarReportePdf.bind(this);
    }

    async calcularMetricas(req, res, next) {
        try {
            const metricas = this.metricasService.calcular(req.body);
            return res.status(200).json({
                ok: true,
                data: metricas
            });
        } catch (error) {
            return next(error);
        }
    }

    async generarReportePdf(req, res, next) {
        try {
            const pdfBuffer = await this.reportePdfService.generarBuffer(req.body);
            const idEvaluacion = Number(req.body?.evaluacion?.id_evaluacion) || "sin-id";

            res.setHeader("Content-Type", "application/pdf");
            res.setHeader(
                "Content-Disposition",
                `attachment; filename="reporte-evaluacion-${idEvaluacion}.pdf"`
            );
            res.setHeader("Content-Length", pdfBuffer.length);
            return res.status(200).send(pdfBuffer);
        } catch (error) {
            return next(error);
        }
    }
}

module.exports = EvaluacionMicroservicioController;
