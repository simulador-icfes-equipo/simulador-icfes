# Simulador ICFES

Backend del simulador de preguntas ICFES desarrollado con Node.js, Express, Sequelize y MySQL. Incluye un microservicio independiente para generar reportes PDF de las evaluaciones.

## Requisitos

- Node.js 18 o superior.
- MySQL.

## Instalación

1. Revisa el archivo `.env` de la raíz y configura tu conexión local a MySQL y un `JWT_SECRET` privado.
2. Instala las dependencias del backend: `npm install`.
3. Instala las dependencias del microservicio: `npm --prefix microservicio-reportes install`.

## Ejecución

Abre dos terminales desde la raíz del proyecto:

**Terminal 1 - backend principal (puerto 3000):**

```bash
npm start
```

**Terminal 2 - microservicio de reportes (puerto 4000):**

```bash
npm run start:reportes
```

## Generación de reportes

Con un token JWT válido, solicita:

```text
GET http://localhost:3000/api/evaluaciones/:id/reporte
```

El backend verifica la propiedad de la evaluación, consulta MySQL y consume el microservicio PDF por HTTP. El navegador o Postman recibe el documento PDF como descarga.

Consulta [`MICROSERVICIO_REPORTES.md`](MICROSERVICIO_REPORTES.md) para la arquitectura, instalación, pruebas, manejo de errores y demostración de la actividad final.

## Seguridad

No compartas los archivos `.env` de la raíz y de `microservicio-reportes`: contienen la contraseña local de MySQL y secretos JWT/servicio. El archivo está excluido de Git mediante `.gitignore`. Antes de publicar el proyecto o compartir el ZIP, reemplaza las credenciales por valores propios y elimina los secretos del paquete.

Consulta [`README_ROLES_Y_MODELOS.md`](README_ROLES_Y_MODELOS.md) para información sobre roles, permisos y modelos. Revisa [`CAMBIOS_REALIZADOS.md`](CAMBIOS_REALIZADOS.md) para conocer los cambios previos del proyecto.
