# Microservicio de generación de reportes PDF

## Arquitectura

El backend principal conserva la conexión a MySQL y la autenticación. Cuando un usuario solicita el reporte de una evaluación, el backend verifica que la evaluación exista y que pertenezca al usuario autenticado (los administradores pueden consultar cualquier evaluación), obtiene los datos y consume por HTTP el microservicio independiente.

- Backend principal: `http://localhost:3000`
- Microservicio PDF: `http://localhost:4000`
- Salud del microservicio: `GET http://localhost:4000/health`
- Generación PDF interna: `POST http://localhost:4000/api/reportes/generar`
- Endpoint integrado para el usuario: `GET http://localhost:3000/api/evaluaciones/:id/reporte`

El microservicio no se conecta a MySQL ni comparte modelos con el backend. Recibe un JSON con el estudiante, el área, el resumen de resultados y las respuestas, valida un token compartido de servicio y devuelve un archivo PDF.

## Requisitos

- Node.js 18 o superior.
- MySQL disponible con la base de datos configurada en el `.env` del backend.

## Instalación

Desde la raíz del repositorio:

```bash
npm install
npm --prefix microservicio-reportes install
```

El archivo `.env` de la raíz contiene la configuración del backend. `microservicio-reportes/.env` contiene la configuración propia del proceso PDF. Ambos archivos comparten el valor de `REPORTES_SERVICE_TOKEN`; si se despliegan en servidores distintos, configura el mismo secreto en ambos entornos. El microservicio no necesita credenciales de base de datos.

## Ejecución en dos terminales

Terminal 1, backend principal:

```bash
npm start
```

Terminal 2, microservicio independiente:

```bash
npm run start:reportes
```

Comprobar el microservicio:

```bash
curl http://localhost:4000/health
```

Debe responder JSON con `"estado":"activo"`.

## Probar la integración

Primero iniciar sesión en el backend y copiar el token JWT. Luego solicitar el reporte de una evaluación a la que tenga acceso el usuario:

```bash
curl -H "Authorization: Bearer TU_TOKEN" \
  "http://localhost:3000/api/evaluaciones/ID_EVALUACION/reporte" \
  --output reporte-evaluacion.pdf
```

En Postman, usar el método `GET`, la misma URL y el encabezado `Authorization: Bearer TU_TOKEN`. La respuesta debe ser un PDF descargable.

## Manejo de errores

- `401`: falta el token o no es válido.
- `403`: el usuario no es propietario de la evaluación y no es administrador.
- `404`: no existe la evaluación o faltan sus datos relacionados.
- `503`: el backend principal no logra conectar con el microservicio, se agota el tiempo de espera o falta configurar el token compartido.
- `401`: el token interno entre los dos servicios no coincide.
- `502`: el microservicio devuelve un error o un contenido inesperado.

## Demostración para la sustentación

1. Mostrar que el backend principal está escuchando en el puerto 3000.
2. Mostrar que el microservicio PDF está escuchando independientemente en el puerto 4000.
3. Consultar `/health` para demostrar que el microservicio está activo.
4. Autenticarse en la aplicación y solicitar `/api/evaluaciones/:id/reporte`.
5. Mostrar que el PDF se obtiene mediante la llamada HTTP entre los dos procesos.
6. Detener el microservicio y repetir la solicitud para demostrar el manejo del error `503`; luego volver a iniciarlo.

## Beneficios

- Separación de responsabilidades: el backend principal gestiona usuarios, evaluaciones y datos; el microservicio se concentra en generar PDF.
- Despliegue y escalado independientes: se puede aumentar la capacidad del generador sin modificar ni escalar todo el backend.
- Mantenimiento: los cambios del diseño del PDF quedan aislados.
- Reutilización: otros sistemas pueden consumir el endpoint de generación si se define y protege adecuadamente su acceso.
