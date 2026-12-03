/**
 * Error de validación para payloads de entrada inválidos.
 */
class ValidationError extends Error {
    constructor(message, detalles = []) {
        super(message);
        this.name = "ValidationError";
        this.statusCode = 400;
        this.detalles = detalles;
    }
}

/**
 * Convierte tiempo_usado (ej. "00:01:25", "01:25", o segundos numéricos) a segundos.
 * Devuelve null si el valor está ausente o no es válido.
 * @param {string | number | null | undefined} tiempo
 * @returns {number | null}
 */
function parseTiempoASegundos(tiempo) {
    if (tiempo === null || tiempo === undefined || tiempo === "") {
        return null;
    }

    if (typeof tiempo === "number") {
        return Number.isFinite(tiempo) && tiempo >= 0 ? Math.round(tiempo) : null;
    }

    if (typeof tiempo === "string") {
        const limpio = tiempo.trim();
        if (/^\d+$/.test(limpio)) {
            return Number(limpio);
        }

        const partes = limpio.split(":").map(Number);
        if (partes.some((p) => !Number.isFinite(p) || p < 0)) {
            return null;
        }

        if (partes.length === 3) {
            const [horas, minutos, segundos] = partes;
            return Math.round(horas * 3600 + minutos * 60 + segundos);
        }

        if (partes.length === 2) {
            const [minutos, segundos] = partes;
            return Math.round(minutos * 60 + segundos);
        }
    }

    return null;
}

/**
 * Formatea una cantidad de segundos a "HH:MM:SS".
 * @param {number | null} totalSegundos
 * @returns {string}
 */
function formatearSegundos(totalSegundos) {
    if (totalSegundos === null || totalSegundos === undefined || !Number.isFinite(totalSegundos)) {
        return "N/A";
    }
    const seg = Math.max(0, Math.round(totalSegundos));
    const horas = Math.floor(seg / 3600);
    const minutos = Math.floor((seg % 3600) / 60);
    const segundos = seg % 60;
    return [horas, minutos, segundos]
        .map((valor) => String(valor).padStart(2, "0"))
        .join(":");
}

/**
 * Valida y normaliza el payload { evaluacion, detalle } basado en los modelos
 * Evaluacion y DetalleEvaluacion de simulador-icfes.
 * @param {Record<string, any>} payload
 */
function validarYNormalizarPayload(payload) {
    if (!payload || typeof payload !== "object") {
        throw new ValidationError("El cuerpo de la petición debe ser un objeto JSON.");
    }

    const { evaluacion, detalle } = payload;
    const errores = [];

    if (!evaluacion || typeof evaluacion !== "object") {
        errores.push("El objeto 'evaluacion' es obligatorio.");
    } else {
        if (!evaluacion.id_evaluacion || Number.isNaN(Number(evaluacion.id_evaluacion))) {
            errores.push("'evaluacion.id_evaluacion' es obligatorio y debe ser numérico.");
        }
        if (
            evaluacion.total_preguntas === undefined ||
            evaluacion.total_preguntas === null ||
            Number(evaluacion.total_preguntas) <= 0 ||
            !Number.isInteger(Number(evaluacion.total_preguntas))
        ) {
            errores.push("'evaluacion.total_preguntas' debe ser un entero mayor a 0.");
        }
    }

    if (!Array.isArray(detalle)) {
        errores.push("El campo 'detalle' es obligatorio y debe ser un arreglo de respuestas (DetalleEvaluacion).");
    }

    if (errores.length > 0) {
        throw new ValidationError("Payload inválido para procesar la evaluación.", errores);
    }

    const areaNombre =
        evaluacion.Area?.nombre_area ||
        evaluacion.area_nombre ||
        (evaluacion.id_area ? `Área #${evaluacion.id_area}` : "Área general");

    const estudianteNombre =
        evaluacion.Usuario?.nombre ||
        evaluacion.nombre_usuario ||
        (evaluacion.id_usuario ? `Usuario #${evaluacion.id_usuario}` : "Estudiante");

    const evaluacionNormalizada = {
        id_evaluacion: Number(evaluacion.id_evaluacion),
        id_usuario: evaluacion.id_usuario ? Number(evaluacion.id_usuario) : null,
        id_area: evaluacion.id_area ? Number(evaluacion.id_area) : null,
        id_plantilla_evaluacion: evaluacion.id_plantilla_evaluacion
            ? Number(evaluacion.id_plantilla_evaluacion)
            : null,
        fecha: evaluacion.fecha || new Date().toISOString(),
        puntaje_obtenido:
            evaluacion.puntaje_obtenido !== undefined && evaluacion.puntaje_obtenido !== null
                ? Number(evaluacion.puntaje_obtenido)
                : 0,
        total_preguntas: Number(evaluacion.total_preguntas),
        nombre_area: String(areaNombre),
        nombre_usuario: String(estudianteNombre),
        correo_usuario: evaluacion.Usuario?.correo || evaluacion.correo_usuario || null
    };

    const detalleNormalizado = detalle.map((item, idx) => {
        const pregunta = item.Pregunta || item.pregunta || {};
        const nivelRaw = (pregunta.nivel_dificultad || item.nivel_dificultad || "SIN_CLASIFICAR")
            .toString()
            .trim()
            .toUpperCase();
        const nivelValido = ["FACIL", "MEDIA", "DIFICIL"].includes(nivelRaw)
            ? nivelRaw
            : "SIN_CLASIFICAR";

        const esCorrecta = item.es_correcta === true || Number(item.es_correcta) === 1;
        const segundos = parseTiempoASegundos(item.tiempo_usado);

        return {
            numero_item: idx + 1,
            id_detalle: item.id_detalle ? Number(item.id_detalle) : null,
            id_pregunta: item.id_pregunta ? Number(item.id_pregunta) : null,
            respuesta_marcada: item.respuesta_marcada
                ? String(item.respuesta_marcada).trim().toUpperCase()
                : "-",
            respuesta_correcta: pregunta.respuesta_correcta
                ? String(pregunta.respuesta_correcta).trim().toUpperCase()
                : (item.respuesta_correcta ? String(item.respuesta_correcta).trim().toUpperCase() : "-"),
            es_correcta: esCorrecta,
            tiempo_usado: item.tiempo_usado || null,
            tiempo_segundos: segundos,
            enunciado: pregunta.enunciado || item.enunciado || `Pregunta #${item.id_pregunta || idx + 1}`,
            nivel_dificultad: nivelValido
        };
    });

    return {
        evaluacion: evaluacionNormalizada,
        detalle: detalleNormalizado
    };
}

module.exports = {
    ValidationError,
    parseTiempoASegundos,
    formatearSegundos,
    validarYNormalizarPayload
};
