const MetricasEvaluacionService = require("../src/services/MetricasEvaluacionService");
const ReportePdfService = require("../src/services/ReportePdfService");
const { ValidationError, parseTiempoASegundos } = require("../src/utils/validaciones");

describe("MetricasEvaluacionService y ReportePdfService (Pruebas Unitarias)", () => {
    const payloadValido = {
        evaluacion: {
            id_evaluacion: 15,
            id_usuario: 4,
            id_area: 1,
            total_preguntas: 4,
            puntaje_obtenido: 50,
            fecha: "2026-12-03T14:00:00.000Z",
            Area: { nombre_area: "Matemáticas" },
            Usuario: { nombre: "Ana Gómez", correo: "ana@ejemplo.com" }
        },
        detalle: [
            {
                id_detalle: 101,
                id_pregunta: 10,
                respuesta_marcada: "A",
                es_correcta: true,
                tiempo_usado: "00:00:45",
                Pregunta: {
                    enunciado: "¿Cuánto es 2 + 2?",
                    respuesta_correcta: "A",
                    nivel_dificultad: "FACIL"
                }
            },
            {
                id_detalle: 102,
                id_pregunta: 11,
                respuesta_marcada: "C",
                es_correcta: 0,
                tiempo_usado: "00:02:30",
                Pregunta: {
                    enunciado: "Resuelve la ecuación cuadrática...",
                    respuesta_correcta: "B",
                    nivel_dificultad: "DIFICIL"
                }
            },
            {
                id_detalle: 103,
                id_pregunta: 12,
                respuesta_marcada: "B",
                es_correcta: 1,
                tiempo_usado: "00:01:15",
                Pregunta: {
                    enunciado: "Calcula el porcentaje...",
                    respuesta_correcta: "B",
                    nivel_dificultad: "MEDIA"
                }
            }
        ]
    };

    test("parseTiempoASegundos convierte correctamente formatos HH:MM:SS, MM:SS y números", () => {
        expect(parseTiempoASegundos("00:01:25")).toBe(85);
        expect(parseTiempoASegundos("02:10")).toBe(130);
        expect(parseTiempoASegundos(45)).toBe(45);
        expect(parseTiempoASegundos(null)).toBeNull();
    });

    test("calcular() produce métricas exactas de puntaje, dificultad, tiempos y preguntas para repaso", () => {
        const service = new MetricasEvaluacionService();
        const resultado = service.calcular(payloadValido);

        expect(resultado.resumen).toMatchObject({
            id_evaluacion: 15,
            area: "Matemáticas",
            estudiante: "Ana Gómez",
            total_preguntas: 4,
            preguntas_respondidas: 3,
            preguntas_pendientes: 1,
            correctas: 2,
            incorrectas: 1,
            porcentaje_acierto_total: 50,
            precision_sobre_respondidas: 67,
            puntaje_escala_icfes_estimado: 250,
            nivel_desempeno: "Básico"
        });

        expect(resultado.desglose_dificultad.FACIL.porcentaje_acierto).toBe(100);
        expect(resultado.desglose_dificultad.MEDIA.porcentaje_acierto).toBe(100);
        expect(resultado.desglose_dificultad.DIFICIL.porcentaje_acierto).toBe(0);

        expect(resultado.metricas_tiempo).toMatchObject({
            preguntas_con_tiempo: 3,
            total_segundos: 270,
            total_formateado: "00:04:30",
            promedio_segundos: 90,
            promedio_formateado: "00:01:30"
        });
        expect(resultado.metricas_tiempo.pregunta_mas_rapida.id_pregunta).toBe(10);
        expect(resultado.metricas_tiempo.pregunta_mas_lenta.id_pregunta).toBe(11);

        expect(resultado.preguntas_para_repaso).toHaveLength(1);
        expect(resultado.preguntas_para_repaso[0].id_pregunta).toBe(11);
        expect(resultado.recomendaciones.length).toBeGreaterThanOrEqual(2);
    });

    test("calcular() maneja evaluación sin respuestas registradas aún", () => {
        const service = new MetricasEvaluacionService();
        const resultado = service.calcular({
            evaluacion: { id_evaluacion: 20, total_preguntas: 5 },
            detalle: []
        });

        expect(resultado.resumen.preguntas_respondidas).toBe(0);
        expect(resultado.resumen.porcentaje_acierto_total).toBe(0);
        expect(resultado.metricas_tiempo.promedio_segundos).toBeNull();
    });

    test("calcular() lanza ValidationError cuando faltan campos requeridos", () => {
        const service = new MetricasEvaluacionService();
        expect(() => service.calcular({ evaluacion: {}, detalle: "no-array" })).toThrow(ValidationError);
    });

    test("ReportePdfService genera un PDF válido (%PDF-) con el resumen y detalle", async () => {
        const pdfService = new ReportePdfService();
        const buffer = await pdfService.generarBuffer(payloadValido);

        expect(Buffer.isBuffer(buffer)).toBe(true);
        expect(buffer.length).toBeGreaterThan(500);
        expect(buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    });
});
