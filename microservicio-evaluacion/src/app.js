const express = require("express");
const cors = require("cors");
const { createEvaluacionRoutes } = require("./routes/evaluacionRoutes");
const { ValidationError } = require("./utils/validaciones");

function createApp(options = {}) {
    const app = express();

    app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
    app.use(express.json({ limit: "2mb" }));

    app.get("/health", (_req, res) => {
        res.status(200).json({
            ok: true,
            servicio: "microservicio-evaluacion",
            version: "1.0.0",
            puerto: Number(process.env.PORT || 4000),
            timestamp: new Date().toISOString()
        });
    });

    app.use("/api/evaluaciones", createEvaluacionRoutes(options));

    app.use((err, _req, res, _next) => {
        if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
            return res.status(400).json({
                ok: false,
                error: "JSON inválido en el cuerpo de la petición."
            });
        }

        if (err instanceof ValidationError) {
            return res.status(err.statusCode).json({
                ok: false,
                error: err.message,
                detalles: err.detalles
            });
        }

        const statusCode = err.statusCode || 500;
        return res.status(statusCode).json({
            ok: false,
            error: err.message || "Error interno en microservicio-evaluacion."
        });
    });

    return app;
}

module.exports = { createApp };
