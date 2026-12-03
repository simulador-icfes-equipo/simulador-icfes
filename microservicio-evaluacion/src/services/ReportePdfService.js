const PDFDocument = require("pdfkit");
const { validarYNormalizarPayload, formatearSegundos } = require("../utils/validaciones");
const MetricasEvaluacionService = require("./MetricasEvaluacionService");

class ReportePdfService {
    constructor(metricasService = new MetricasEvaluacionService()) {
        this.metricasService = metricasService;
    }

    /**
     * Genera un Buffer PDF con el resumen de Evaluacion, métricas calculadas y DetalleEvaluacion.
     * @param {Record<string, any>} payload
     * @returns {Promise<Buffer>}
     */
    async generarBuffer(payload) {
        const { evaluacion, detalle } = validarYNormalizarPayload(payload);
        const metricas = this.metricasService.calcular(payload);

        return new Promise((resolve, reject) => {
            const doc = new PDFDocument({ size: "A4", margin: 45 });
            const chunks = [];

            doc.on("data", (chunk) => chunks.push(chunk));
            doc.on("end", () => resolve(Buffer.concat(chunks)));
            doc.on("error", reject);

            const pageWidth = doc.page.width - 90;

            // Encabezado
            doc.rect(45, 40, pageWidth, 62).fill("#0f172a");
            doc.fillColor("#94a3b8")
                .fontSize(9)
                .text("SIMULADOR ICFES · REPORTE OFICIAL DE EVALUACIÓN", 60, 52);
            doc.fillColor("#ffffff")
                .fontSize(17)
                .text(`Evaluación #${evaluacion.id_evaluacion} - ${evaluacion.nombre_area}`, 60, 68, {
                    width: pageWidth - 30
                });

            doc.y = 118;

            // Ficha general
            const fechaTexto = new Date(evaluacion.fecha).toLocaleString("es-CO");
            doc.fillColor("#0f172a").fontSize(12).text("1. Información General", 45);
            doc.moveDown(0.3);

            const infoItems = [
                ["Estudiante", evaluacion.nombre_usuario],
                ["Área evaluada", evaluacion.nombre_area],
                ["Fecha de registro", fechaTexto],
                ["Nivel de desempeño", metricas.resumen.nivel_desempeno],
                [
                    "Puntaje obtenido",
                    `${metricas.resumen.porcentaje_acierto_total}% (${metricas.resumen.correctas}/${metricas.resumen.total_preguntas} correctas)`
                ],
                ["Escala ICFES estimada", `${metricas.resumen.puntaje_escala_icfes_estimado} / 500`],
                ["Tiempo total / promedio", `${metricas.metricas_tiempo.total_formateado} / ${metricas.metricas_tiempo.promedio_formateado}`]
            ];

            for (const [clave, valor] of infoItems) {
                const y = doc.y;
                doc.fontSize(10).fillColor("#475569").text(`${clave}:`, 45, y, { width: 170 });
                doc.fontSize(10).fillColor("#0f172a").text(String(valor), 220, y, { width: 320 });
                doc.moveDown(0.35);
            }

            doc.moveDown(0.5);
            doc.moveTo(45, doc.y).lineTo(45 + pageWidth, doc.y).strokeColor("#cbd5e1").stroke();
            doc.moveDown(0.6);

            // Desglose por dificultad
            doc.fillColor("#0f172a").fontSize(12).text("2. Desempeño por Nivel de Dificultad", 45);
            doc.moveDown(0.4);

            for (const nivel of ["FACIL", "MEDIA", "DIFICIL", "SIN_CLASIFICAR"]) {
                const stats = metricas.desglose_dificultad[nivel];
                if (!stats || (nivel === "SIN_CLASIFICAR" && stats.total === 0)) continue;
                doc.fontSize(10)
                    .fillColor("#334155")
                    .text(
                        `• ${nivel}: ${stats.correctas}/${stats.total} correctas (${stats.porcentaje_acierto}% de acierto)`,
                        55
                    );
                doc.moveDown(0.2);
            }

            doc.moveDown(0.5);

            // Recomendaciones
            doc.fillColor("#0f172a").fontSize(12).text("3. Recomendaciones", 45);
            doc.moveDown(0.4);
            for (const rec of metricas.recomendaciones) {
                doc.fontSize(10).fillColor("#334155").text(`• ${rec}`, 55, doc.y, {
                    width: pageWidth - 15
                });
                doc.moveDown(0.25);
            }

            doc.moveDown(0.6);
            doc.moveTo(45, doc.y).lineTo(45 + pageWidth, doc.y).strokeColor("#cbd5e1").stroke();
            doc.moveDown(0.6);

            // Detalle por pregunta
            doc.fillColor("#0f172a").fontSize(12).text("4. Detalle de Respuestas (DetalleEvaluacion)", 45);
            doc.moveDown(0.4);

            if (detalle.length === 0) {
                doc.fontSize(10).fillColor("#64748b").text("No hay respuestas registradas en esta evaluación.", 55);
            } else {
                for (const item of detalle) {
                    if (doc.y > 730) {
                        doc.addPage();
                    }

                    const estado = item.es_correcta ? "CORRECTA" : "INCORRECTA";
                    const colorEstado = item.es_correcta ? "#15803d" : "#b91c1c";
                    const tiempoTexto = item.tiempo_segundos !== null
                        ? formatearSegundos(item.tiempo_segundos)
                        : "N/A";

                    const enunciadoCorto = item.enunciado.length > 95
                        ? `${item.enunciado.slice(0, 92)}...`
                        : item.enunciado;

                    doc.fontSize(9.5)
                        .fillColor("#0f172a")
                        .text(`${item.numero_item}. [P#${item.id_pregunta ?? "-"} | ${item.nivel_dificultad}] ${enunciadoCorto}`, 50, doc.y, {
                            width: pageWidth - 10
                        });
                    doc.fontSize(9)
                        .fillColor(colorEstado)
                        .text(
                            `   Estado: ${estado} | Marcada: ${item.respuesta_marcada} | Correcta: ${item.respuesta_correcta} | Tiempo: ${tiempoTexto}`,
                            50
                        );
                    doc.moveDown(0.35);
                }
            }

            doc.moveDown(1);
            doc.fontSize(8.5)
                .fillColor("#64748b")
                .text("Documento generado por el microservicio independiente microservicio-evaluacion.", 45, doc.y, {
                    align: "center",
                    width: pageWidth
                });

            doc.end();
        });
    }
}

module.exports = ReportePdfService;
