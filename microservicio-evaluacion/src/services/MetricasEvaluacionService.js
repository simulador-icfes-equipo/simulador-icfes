const { formatearSegundos, validarYNormalizarPayload } = require("../utils/validaciones");

/**
 * Clasifica el nivel de desempeño según el porcentaje de aciertos.
 * @param {number} porcentaje
 * @returns {string}
 */
function clasificarNivelDesempeno(porcentaje) {
    if (porcentaje >= 80) return "Superior";
    if (porcentaje >= 60) return "Alto";
    if (porcentaje >= 40) return "Básico";
    return "Bajo";
}

/**
 * Genera recomendaciones accionables según precisión, dificultad y tiempos.
 * @param {object} resumen
 * @param {Record<string, object>} porDificultad
 * @param {object} tiempos
 * @returns {string[]}
 */
function generarRecomendaciones(resumen, porDificultad, tiempos) {
    const recomendaciones = [];

    if (resumen.preguntas_respondidas === 0) {
        recomendaciones.push("Aún no hay respuestas registradas en esta evaluación. Completa el intento para obtener un diagnóstico detallado.");
        return recomendaciones;
    }

    if (resumen.preguntas_pendientes > 0) {
        recomendaciones.push(
            `Quedaron ${resumen.preguntas_pendientes} pregunta(s) sin responder; procura gestionar el tiempo para completar todo el simulacro.`
        );
    }

    if (resumen.porcentaje_acierto_total >= 80) {
        recomendaciones.push("Excelente dominio del área. Mantén el ritmo practicando preguntas de nivel DIFICIL.");
    } else if (resumen.porcentaje_acierto_total >= 60) {
        recomendaciones.push("Buen desempeño general. Refuerza los temas de las preguntas falladas para alcanzar el nivel Superior.");
    } else {
        recomendaciones.push("Se recomienda repasar los fundamentos del área y revisar las explicaciones de las preguntas incorrectas.");
    }

    for (const nivel of ["FACIL", "MEDIA", "DIFICIL"]) {
        const stats = porDificultad[nivel];
        if (stats && stats.total > 0 && stats.porcentaje_acierto < 60) {
            recomendaciones.push(
                `Refuerza el nivel ${nivel}: obtuviste ${stats.correctas}/${stats.total} aciertos (${stats.porcentaje_acierto}%).`
            );
        }
    }

    if (tiempos.promedio_segundos !== null && tiempos.promedio_segundos > 120) {
        recomendaciones.push(
            `El tiempo promedio por pregunta (${tiempos.promedio_formateado}) supera los 2 minutos; entrena lectura rápida y descarte de opciones.`
        );
    }

    return recomendaciones;
}

class MetricasEvaluacionService {
    /**
     * Calcula métricas completas a partir de Evaluacion y DetalleEvaluacion.
     * No requiere persistencia propia (microservicio stateless de procesamiento).
     * @param {Record<string, any>} payload
     */
    calcular(payload) {
        const { evaluacion, detalle } = validarYNormalizarPayload(payload);

        const totalPreguntas = evaluacion.total_preguntas;
        const respondidas = detalle.length;
        const correctas = detalle.filter((d) => d.es_correcta).length;
        const incorrectas = respondidas - correctas;
        const pendientes = Math.max(0, totalPreguntas - respondidas);

        const porcentajeAciertoTotal = Math.round((correctas / totalPreguntas) * 100);
        const precisionSobreRespondidas = respondidas > 0
            ? Math.round((correctas / respondidas) * 100)
            : 0;
        const puntajeEscalaIcfes = Math.round((correctas / totalPreguntas) * 500);

        const porDificultad = {
            FACIL: { total: 0, correctas: 0, incorrectas: 0, porcentaje_acierto: 0 },
            MEDIA: { total: 0, correctas: 0, incorrectas: 0, porcentaje_acierto: 0 },
            DIFICIL: { total: 0, correctas: 0, incorrectas: 0, porcentaje_acierto: 0 }
        };

        for (const item of detalle) {
            const clave = item.nivel_dificultad;
            if (!porDificultad[clave]) {
                porDificultad[clave] = { total: 0, correctas: 0, incorrectas: 0, porcentaje_acierto: 0 };
            }
            porDificultad[clave].total += 1;
            if (item.es_correcta) {
                porDificultad[clave].correctas += 1;
            } else {
                porDificultad[clave].incorrectas += 1;
            }
        }

        for (const stats of Object.values(porDificultad)) {
            stats.porcentaje_acierto = stats.total > 0
                ? Math.round((stats.correctas / stats.total) * 100)
                : 0;
        }

        const itemsConTiempo = detalle.filter((d) => d.tiempo_segundos !== null);
        let tiempos;

        if (itemsConTiempo.length > 0) {
            const totalSegundos = itemsConTiempo.reduce((acc, d) => acc + d.tiempo_segundos, 0);
            const promedioSegundos = Math.round(totalSegundos / itemsConTiempo.length);
            const masRapida = itemsConTiempo.reduce((min, d) =>
                d.tiempo_segundos < min.tiempo_segundos ? d : min
            );
            const masLenta = itemsConTiempo.reduce((max, d) =>
                d.tiempo_segundos > max.tiempo_segundos ? d : max
            );

            tiempos = {
                preguntas_con_tiempo: itemsConTiempo.length,
                total_segundos: totalSegundos,
                total_formateado: formatearSegundos(totalSegundos),
                promedio_segundos: promedioSegundos,
                promedio_formateado: formatearSegundos(promedioSegundos),
                pregunta_mas_rapida: {
                    id_pregunta: masRapida.id_pregunta,
                    segundos: masRapida.tiempo_segundos,
                    tiempo_formateado: formatearSegundos(masRapida.tiempo_segundos)
                },
                pregunta_mas_lenta: {
                    id_pregunta: masLenta.id_pregunta,
                    segundos: masLenta.tiempo_segundos,
                    tiempo_formateado: formatearSegundos(masLenta.tiempo_segundos)
                }
            };
        } else {
            tiempos = {
                preguntas_con_tiempo: 0,
                total_segundos: 0,
                total_formateado: "00:00:00",
                promedio_segundos: null,
                promedio_formateado: "N/A",
                pregunta_mas_rapida: null,
                pregunta_mas_lenta: null
            };
        }

        const preguntasParaRepaso = detalle
            .filter((d) => !d.es_correcta)
            .map((d) => ({
                id_pregunta: d.id_pregunta,
                enunciado: d.enunciado,
                nivel_dificultad: d.nivel_dificultad,
                respuesta_marcada: d.respuesta_marcada,
                respuesta_correcta: d.respuesta_correcta,
                tiempo_usado: d.tiempo_usado
            }));

        const resumen = {
            id_evaluacion: evaluacion.id_evaluacion,
            area: evaluacion.nombre_area,
            estudiante: evaluacion.nombre_usuario,
            fecha: evaluacion.fecha,
            total_preguntas: totalPreguntas,
            preguntas_respondidas: respondidas,
            preguntas_pendientes: pendientes,
            correctas,
            incorrectas,
            puntaje_registrado: evaluacion.puntaje_obtenido,
            porcentaje_acierto_total: porcentajeAciertoTotal,
            precision_sobre_respondidas: precisionSobreRespondidas,
            puntaje_escala_icfes_estimado: puntajeEscalaIcfes,
            nivel_desempeno: clasificarNivelDesempeno(porcentajeAciertoTotal)
        };

        const recomendaciones = generarRecomendaciones(resumen, porDificultad, tiempos);

        return {
            servicio: "microservicio-evaluacion",
            calculado_en: new Date().toISOString(),
            resumen,
            desglose_dificultad: porDificultad,
            metricas_tiempo: tiempos,
            preguntas_para_repaso: preguntasParaRepaso,
            recomendaciones
        };
    }
}

module.exports = MetricasEvaluacionService;
