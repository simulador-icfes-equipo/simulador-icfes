const {
    Evaluacion,
    Usuario,
    Area,
    DetalleEvaluacion,
    Pregunta
} = require("../models");

const REPORTES_SERVICE_URL = (process.env.REPORTES_SERVICE_URL || "http://localhost:4000").replace(/\/$/, "");
const REPORTES_SERVICE_TIMEOUT_MS = Number(process.env.REPORTES_SERVICE_TIMEOUT_MS || 15000);

class ReporteService {
    async generarReporte(idEvaluacion) {
        const id = Number(idEvaluacion);
        if (!Number.isInteger(id) || id <= 0) {
            const error = new Error("El identificador de la evaluación no es válido.");
            error.statusCode = 400;
            throw error;
        }

        const evaluacion = await Evaluacion.findByPk(id);
        if (!evaluacion) {
            const error = new Error("Evaluación no encontrada.");
            error.statusCode = 404;
            throw error;
        }

        const [estudiante, area, detalles] = await Promise.all([
            Usuario.findByPk(evaluacion.id_usuario, {
                attributes: ["id_usuario", "nombre", "correo"]
            }),
            Area.findByPk(evaluacion.id_area, {
                attributes: ["id_area", "nombre_area"]
            }),
            DetalleEvaluacion.findAll({
                where: { id_evaluacion: id },
                include: [{ model: Pregunta, attributes: ["enunciado"] }],
                order: [["id_detalle", "ASC"]]
            })
        ]);

        if (!estudiante || !area) {
            const error = new Error("No fue posible encontrar los datos del estudiante o del área.");
            error.statusCode = 404;
            throw error;
        }

        const totalPreguntas = Number(evaluacion.total_preguntas) || 0;
        const correctas = detalles.filter((detalle) => Boolean(detalle.es_correcta)).length;
        const incorrectas = detalles.length - correctas;
        const sinResponder = Math.max(totalPreguntas - detalles.length, 0);
        const finalizada = detalles.length >= totalPreguntas && totalPreguntas > 0;

        const datosReporte = {
            student: {
                name: estudiante.nombre,
                email: estudiante.correo
            },
            evaluation: {
                id: Number(evaluacion.id_evaluacion),
                date: evaluacion.fecha,
                areaName: area.nombre_area,
                totalQuestions: totalPreguntas,
                answeredQuestions: detalles.length,
                correctAnswers: correctas,
                incorrectAnswers: incorrectas,
                unansweredQuestions: sinResponder,
                score: totalPreguntas > 0 ? Math.round((correctas / totalPreguntas) * 100) : 0,
                isCompleted: finalizada
            },
            answers: detalles.map((detalle, index) => ({
                questionNumber: index + 1,
                questionText: detalle.Pregunta ? detalle.Pregunta.enunciado : "Enunciado no disponible",
                selectedAnswer: detalle.respuesta_marcada || "Sin respuesta",
                isCorrect: Boolean(detalle.es_correcta)
            }))
        };

        return this.solicitarPdf(datosReporte);
    }

    async solicitarPdf(datosReporte) {
        let respuesta;
        try {
            respuesta = await fetch(`${REPORTES_SERVICE_URL}/api/reportes/generar`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Accept: "application/pdf",
                    "x-service-token": process.env.REPORTES_SERVICE_TOKEN || ""
                },
                body: JSON.stringify(datosReporte),
                signal: AbortSignal.timeout(REPORTES_SERVICE_TIMEOUT_MS)
            });
        } catch (error) {
            const detalle = error.name === "TimeoutError"
                ? "El microservicio de reportes tardó demasiado en responder."
                : "No fue posible conectar con el microservicio de reportes. Verifica que esté ejecutándose en el puerto 4000.";
            const servicioError = new Error(detalle);
            servicioError.statusCode = 503;
            throw servicioError;
        }

        if (!respuesta.ok) {
            const mensaje = await respuesta.text().catch(() => "");
            const servicioError = new Error(
                `El microservicio rechazó la solicitud (${respuesta.status}). ${mensaje.slice(0, 250)}`
            );
            servicioError.statusCode = 502;
            throw servicioError;
        }

        const tipoContenido = respuesta.headers.get("content-type") || "";
        if (!tipoContenido.includes("application/pdf")) {
            const servicioError = new Error("El microservicio respondió con un formato distinto a PDF.");
            servicioError.statusCode = 502;
            throw servicioError;
        }

        return Buffer.from(await respuesta.arrayBuffer());
    }
}

module.exports = ReporteService;
