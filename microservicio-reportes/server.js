require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const express = require("express");
const crypto = require("crypto");
const cors = require("cors");
const { generarReportePdf } = require("./src/reportePdf");

const app = express();
const PORT = Number(process.env.PORT || 4000);
const corsOrigin = process.env.CORS_ORIGIN || "http://localhost:3000";
const SERVICE_TOKEN = process.env.REPORTES_SERVICE_TOKEN || "";

app.use(cors({ origin: corsOrigin === "*" ? "*" : corsOrigin.split(",").map((origen) => origen.trim()) }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
    res.status(200).json({
        servicio: "microservicio-reportes-icfes",
        estado: "activo"
    });
});

app.post("/api/reportes/generar", async (req, res) => {
    const tokenRecibido = req.headers["x-service-token"] || "";
    const esperado = Buffer.from(SERVICE_TOKEN);
    const recibido = Buffer.from(String(tokenRecibido));
    const tokenValido = SERVICE_TOKEN.length > 0
        && esperado.length === recibido.length
        && crypto.timingSafeEqual(esperado, recibido);

    if (!tokenValido) {
        return res.status(SERVICE_TOKEN ? 401 : 503).json({
            error: SERVICE_TOKEN ? "No autorizado para consumir este microservicio." : "Falta configurar REPORTES_SERVICE_TOKEN."
        });
    }

    const { student, evaluation, answers } = req.body || {};

    if (!student || !evaluation || !Array.isArray(answers)) {
        return res.status(400).json({ error: "El cuerpo debe incluir student, evaluation y answers." });
    }

    const totalQuestions = Number(evaluation.totalQuestions);
    const score = Number(evaluation.score);
    const counts = [
        evaluation.answeredQuestions,
        evaluation.correctAnswers,
        evaluation.incorrectAnswers,
        evaluation.unansweredQuestions
    ].map(Number);

    if (!student.name || !evaluation.areaName || !Number.isInteger(totalQuestions) || totalQuestions <= 0) {
        return res.status(400).json({ error: "Faltan datos válidos del estudiante, área o total de preguntas." });
    }
    if (!Number.isFinite(score) || score < 0 || score > 100 || counts.some((cantidad) => !Number.isInteger(cantidad) || cantidad < 0)) {
        return res.status(400).json({ error: "Los valores del resumen de resultados no son válidos." });
    }
    if (answers.length > totalQuestions) {
        return res.status(400).json({ error: "Hay más respuestas registradas que preguntas en la evaluación." });
    }

    try {
        const pdf = await generarReportePdf(req.body);
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `attachment; filename="reporte-evaluacion-${Number(evaluation.id) || "icfes"}.pdf"`);
        res.setHeader("Content-Length", pdf.length);
        return res.status(200).send(pdf);
    } catch (error) {
        console.error("Error generando PDF:", error.message);
        return res.status(500).json({ error: "No fue posible generar el documento PDF." });
    }
});

app.use((error, _req, res, _next) => {
    console.error("Error en microservicio de reportes:", error.message);
    return res.status(500).json({ error: "Error interno del microservicio de reportes." });
});

app.listen(PORT, () => {
    console.log(`Microservicio de reportes activo en http://localhost:${PORT}`);
});
