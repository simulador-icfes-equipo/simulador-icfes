class ReporteController {
    constructor(reporteService) {
        this.reporteService = reporteService;
        this.generar = this.generar.bind(this);
    }

    async generar(req, res) {
        try {
            const pdf = await this.reporteService.generarReporte(req.params.id);
            const nombreArchivo = `reporte-evaluacion-${req.params.id}.pdf`;

            res.setHeader("Content-Type", "application/pdf");
            res.setHeader("Content-Disposition", `attachment; filename="${nombreArchivo}"`);
            res.setHeader("Content-Length", pdf.length);
            return res.status(200).send(pdf);
        } catch (error) {
            const status = Number(error.statusCode) || 500;
            return res.status(status).json({
                error: error.message || "No fue posible generar el reporte."
            });
        }
    }
}

module.exports = ReporteController;
