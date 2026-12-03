const PDFDocument = require("pdfkit");

function limpiarTexto(valor, maximo = 1200) {
    return String(valor ?? "")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, " ")
        .slice(0, maximo);
}

function fechaLegible(valor) {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return "No disponible";
    return new Intl.DateTimeFormat("es-CO", {
        dateStyle: "long",
        timeStyle: "short"
    }).format(fecha);
}

function generarReportePdf(datos) {
    return new Promise((resolve, reject) => {
        const partes = [];
        const doc = new PDFDocument({ size: "A4", margin: 48, bufferPages: true });

        doc.on("data", (parte) => partes.push(parte));
        doc.on("end", () => resolve(Buffer.concat(partes)));
        doc.on("error", reject);

        const estudiante = datos.student;
        const evaluacion = datos.evaluation;
        const respuestas = datos.answers;

        // Encabezado del documento
        doc.rect(0, 0, doc.page.width, 112).fill("#15324B");
        doc.fillColor("#FFFFFF").font("Helvetica-Bold").fontSize(20)
            .text("SIMULADOR ICFES", 48, 34, { width: 500 });
        doc.font("Helvetica").fontSize(11)
            .text("Reporte de resultados de evaluación", 48, 65, { width: 500 });
        doc.fillColor("#1F2937").font("Helvetica-Bold").fontSize(16)
            .text(`Evaluación #${evaluacion.id}`, 48, 132);

        doc.font("Helvetica").fontSize(10).fillColor("#4B5563")
            .text(`Fecha: ${fechaLegible(evaluacion.date)}`, 48, 157)
            .text(`Estado: ${evaluacion.isCompleted ? "Finalizada" : "En progreso"}`, 48, 173);

        doc.moveTo(48, 195).lineTo(doc.page.width - 48, 195).strokeColor("#D1D5DB").stroke();

        doc.fillColor("#111827").font("Helvetica-Bold").fontSize(12).text("Datos del estudiante", 48, 211);
        doc.font("Helvetica").fontSize(10).fillColor("#374151")
            .text(`Nombre: ${limpiarTexto(estudiante.name, 160)}`, 48, 234)
            .text(`Correo: ${limpiarTexto(estudiante.email, 180)}`, 48, 250)
            .text(`Área: ${limpiarTexto(evaluacion.areaName, 100)}`, 48, 266);

        doc.fillColor("#111827").font("Helvetica-Bold").fontSize(12).text("Resumen de resultados", 48, 297);
        const resumen = [
            ["Puntaje", `${evaluacion.score}/100`],
            ["Preguntas", String(evaluacion.totalQuestions)],
            ["Respondidas", String(evaluacion.answeredQuestions)],
            ["Correctas", String(evaluacion.correctAnswers)],
            ["Incorrectas", String(evaluacion.incorrectAnswers)],
            ["Sin responder", String(evaluacion.unansweredQuestions)]
        ];
        let y = 322;
        for (let i = 0; i < resumen.length; i += 2) {
            const izquierda = resumen[i];
            const derecha = resumen[i + 1];
            doc.roundedRect(48, y, 242, 43, 6).fill("#F1F5F9");
            doc.fillColor("#64748B").font("Helvetica").fontSize(8)
                .text(izquierda[0], 60, y + 8);
            doc.fillColor("#15324B").font("Helvetica-Bold").fontSize(13)
                .text(izquierda[1], 60, y + 21);

            if (derecha) {
                doc.roundedRect(306, y, 242, 43, 6).fill("#F1F5F9");
                doc.fillColor("#64748B").font("Helvetica").fontSize(8)
                    .text(derecha[0], 318, y + 8);
                doc.fillColor("#15324B").font("Helvetica-Bold").fontSize(13)
                    .text(derecha[1], 318, y + 21);
            }
            y += 52;
        }

        y += 5;
        if (y > 690) {
            doc.addPage();
            y = 55;
        }
        doc.fillColor("#111827").font("Helvetica-Bold").fontSize(12)
            .text("Detalle de respuestas", 48, y);
        y = doc.y + 10;

        if (respuestas.length === 0) {
            doc.font("Helvetica").fontSize(10).fillColor("#6B7280")
                .text("Todavía no hay respuestas registradas para esta evaluación.", 48, y);
        } else {
            respuestas.forEach((respuesta) => {
                const pregunta = limpiarTexto(respuesta.questionText, 1800);
                const textoRespuesta = `Respuesta seleccionada: ${limpiarTexto(respuesta.selectedAnswer, 20)}`;
                const resultado = respuesta.isCorrect ? "Correcta" : "Incorrecta";
                const colorResultado = respuesta.isCorrect ? "#15803D" : "#B91C1C";
                const altura = doc.heightOfString(`${respuesta.questionNumber}. ${pregunta}`, { width: 495, font: "Helvetica", fontSize: 9 }) + 31;
                if (doc.y + altura > doc.page.height - 55) {
                    doc.addPage();
                    doc.fillColor("#15324B").font("Helvetica-Bold").fontSize(10)
                        .text("Detalle de respuestas (continuación)", 48, 42);
                    doc.moveDown(1);
                }

                doc.fillColor("#111827").font("Helvetica-Bold").fontSize(9)
                    .text(`${respuesta.questionNumber}. ${pregunta}`, { width: 495 });
                doc.moveDown(0.25);
                doc.fillColor("#4B5563").font("Helvetica").fontSize(8)
                    .text(textoRespuesta, { continued: true });
                doc.fillColor(colorResultado).font("Helvetica-Bold")
                    .text(`  ·  ${resultado}`);
                doc.moveDown(0.65);
            });
        }

        // Pie de página en todas las páginas.
        const rango = doc.bufferedPageRange();
        for (let pagina = rango.start; pagina < rango.start + rango.count; pagina += 1) {
            doc.switchToPage(pagina);
            doc.save();
            doc.moveTo(48, doc.page.height - 36)
                .lineTo(doc.page.width - 48, doc.page.height - 36)
                .strokeColor("#E5E7EB").stroke();
            doc.fillColor("#9CA3AF").font("Helvetica").fontSize(7)
                .text(`Simulador ICFES · Página ${pagina + 1} de ${rango.count}`, 48, doc.page.height - 25, {
                    width: doc.page.width - 96,
                    align: "center"
                });
            doc.restore();
        }

        doc.end();
    });
}

module.exports = { generarReportePdf };
