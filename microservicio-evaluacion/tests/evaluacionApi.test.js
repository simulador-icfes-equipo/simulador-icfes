const request = require("supertest");
const { createApp } = require("../src/app");

describe("API REST de microservicio-evaluacion (Pruebas de Integración HTTP)", () => {
    const payloadBase = {
        evaluacion: {
            id_evaluacion: 7,
            id_usuario: 2,
            id_area: 3,
            total_preguntas: 2,
            puntaje_obtenido: 100,
            Area: { nombre_area: "Lectura Crítica" },
            Usuario: { nombre: "Carlos Ruiz" }
        },
        detalle: [
            {
                id_detalle: 1,
                id_pregunta: 40,
                respuesta_marcada: "C",
                es_correcta: true,
                tiempo_usado: "00:00:50",
                Pregunta: {
                    enunciado: "Idea principal del texto",
                    respuesta_correcta: "C",
                    nivel_dificultad: "MEDIA"
                }
            },
            {
                id_detalle: 2,
                id_pregunta: 41,
                respuesta_marcada: "D",
                es_correcta: true,
                tiempo_usado: "00:01:10",
                Pregunta: {
                    enunciado: "Propósito comunicativo",
                    respuesta_correcta: "D",
                    nivel_dificultad: "FACIL"
                }
            }
        ]
    };

    test("GET /health responde 200 con estado activo del microservicio", async () => {
        const app = createApp();
        const res = await request(app).get("/health").expect(200);

        expect(res.body.ok).toBe(true);
        expect(res.body.servicio).toBe("microservicio-evaluacion");
    });

    test("POST /api/evaluaciones/metricas calcula métricas y retorna 200", async () => {
        const app = createApp();
        const res = await request(app)
            .post("/api/evaluaciones/metricas")
            .send(payloadBase)
            .expect(200);

        expect(res.body.ok).toBe(true);
        expect(res.body.data.resumen.nivel_desempeno).toBe("Superior");
        expect(res.body.data.resumen.porcentaje_acierto_total).toBe(100);
        expect(res.body.data.metricas_tiempo.promedio_segundos).toBe(60);
    });

    test("POST /api/evaluaciones/reporte-pdf devuelve un archivo PDF descargable", async () => {
        const app = createApp();
        const res = await request(app)
            .post("/api/evaluaciones/reporte-pdf")
            .send(payloadBase)
            .buffer(true)
            .parse((resStream, callback) => {
                const chunks = [];
                resStream.on("data", (c) => chunks.push(c));
                resStream.on("end", () => callback(null, Buffer.concat(chunks)));
            })
            .expect(200);

        expect(res.headers["content-type"]).toContain("application/pdf");
        expect(res.headers["content-disposition"]).toContain("reporte-evaluacion-7.pdf");
        expect(res.body.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    });

    test("POST /api/evaluaciones/metricas valida payload inválido con HTTP 400", async () => {
        const app = createApp();
        const res = await request(app)
            .post("/api/evaluaciones/metricas")
            .send({ evaluacion: { total_preguntas: 0 } })
            .expect(400);

        expect(res.body.ok).toBe(false);
        expect(Array.isArray(res.body.detalles)).toBe(true);
    });

    test("exige x-api-key cuando apiKey está configurada", async () => {
        const app = createApp({ apiKey: "secreto-interno-123" });

        await request(app)
            .post("/api/evaluaciones/metricas")
            .send(payloadBase)
            .expect(401);

        const resOk = await request(app)
            .post("/api/evaluaciones/metricas")
            .set("x-api-key", "secreto-interno-123")
            .send(payloadBase)
            .expect(200);

        expect(resOk.body.ok).toBe(true);
    });
});
