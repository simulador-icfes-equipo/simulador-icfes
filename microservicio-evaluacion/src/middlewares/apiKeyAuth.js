/**
 * Middleware ligero de autenticación entre servicios mediante header x-api-key.
 * Si INTERNAL_API_KEY no está configurada, permite el paso en entorno local.
 * @param {string} [configuredKey]
 */
function verificarApiKey(configuredKey) {
    return (req, res, next) => {
        const expectedKey = configuredKey !== undefined
            ? configuredKey
            : (process.env.INTERNAL_API_KEY || "").trim();

        if (!expectedKey) {
            return next();
        }

        const providedKey = req.headers["x-api-key"];
        if (!providedKey || providedKey !== expectedKey) {
            return res.status(401).json({
                ok: false,
                error: "Acceso no autorizado al microservicio: x-api-key inválida o ausente."
            });
        }

        return next();
    };
}

module.exports = { verificarApiKey };
