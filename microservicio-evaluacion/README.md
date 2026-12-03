# Microservicio de Métricas y Reportes PDF (`microservicio-evaluacion`)

Microservicio independiente y desacoplado (*stateless*, sin base de datos propia) diseñado para procesar los modelos **`Evaluacion`** y **`DetalleEvaluacion`** del proyecto **Simulador ICFES** (`simulador-icfes`).

## 1. Arquitectura y desacoplamiento

```text
[Cliente / Postman]
        │  HTTP (JWT) - Puerto 3000
        ▼
[App Principal: simulador-icfes]  ──► MySQL (Evaluacion, DetalleEvaluacion, Pregunta, Area, Usuario)
        │
        │  HTTP REST (JSON + x-api-key opcional) - Puerto 4000
        ▼
[Microservicio: microservicio-evaluacion]  (Sin BD propia, procesamiento + PDFKit)
```

### Responsabilidad única
- **Cálculo de métricas avanzadas** (`POST /api/evaluaciones/metricas`):
  - Resumen de aciertos, pendientes, porcentaje total, precisión sobre respondidas, puntaje estimado escala ICFES (`0–500`) y nivel de desempeño (`Superior`, `Alto`, `Básico`, `Bajo`).
  - Desglose por nivel de dificultad (`FACIL`, `MEDIA`, `DIFICIL`).
  - Estadísticas de `tiempo_usado` (tiempo total, promedio, pregunta más rápida y más lenta).
  - Listado de preguntas para repaso y recomendaciones automáticas.
- **Generación de reporte PDF descargable** (`POST /api/evaluaciones/reporte-pdf`):
  - Genera un documento PDF (A4) con la ficha de la evaluación, métricas, recomendaciones y la tabla de `DetalleEvaluacion`.

## 2. Endpoints expuestos

| Método | Ruta | Descripción |
| --- | --- | --- |
| `GET` | `/health` | Verifica el estado del microservicio y su puerto. |
| `POST` | `/api/evaluaciones/metricas` | Calcula métricas a partir de `{ evaluacion, detalle }`. |
| `POST` | `/api/evaluaciones/reporte-pdf` | Genera y devuelve el archivo `application/pdf`. |

Si se configura `INTERNAL_API_KEY` en `.env`, las rutas `POST` exigen el header `x-api-key`.

### Endpoints integrados en la aplicación principal (`simulador-icfes`, puerto `3000`)
- `GET /api/evaluaciones/:id/metricas` (requiere JWT del propietario o `admin`)
- `GET /api/evaluaciones/:id/reporte-pdf` (requiere JWT del propietario o `admin`)
- `PUT /api/evaluaciones/:id/finalizar` (guarda `puntaje_obtenido` en MySQL y adjunta `metricas` con degradación elegante si el microservicio no está disponible)

## 3. Ejecución en servidores independientes

### Opción A: Dos procesos Node.js separados
Terminal 1 (Microservicio en puerto `4000`):
```bash
cd microservicio-evaluacion
npm install
npm start
```

Terminal 2 (Aplicación principal en puerto `3000`):
```bash
cd simulador-icfes
npm install
# Asegúrate de tener en .env: MICROSERVICIO_EVALUACION_URL=http://localhost:4000
npm start
```

### Opción B: Contenedores Docker independientes
Desde `C:\Users\Usuario\Desktop\simulador-icfes`:
```bash
docker compose up --build
```

## 4. Pruebas automatizadas

```bash
# Pruebas unitarias y de API del microservicio
cd microservicio-evaluacion
npm test

# Pruebas unitarias y de integración HTTP real de simulador-icfes con el microservicio
cd ../simulador-icfes
npm test
```

## 5. Beneficios técnicos y de negocio (Entrega Proyecto Final)
- **Desacoplamiento y mantenibilidad:** La generación de PDFs (`pdfkit`) y el análisis estadístico evolucionan sin tocar las consultas Sequelize/MySQL de la aplicación principal.
- **Escalabilidad independiente:** Si la descarga de reportes PDF o el cálculo de analítica consume más CPU/memoria al finalizar simulacros masivos, solo se escala este servicio.
- **Tolerancia a fallos (resiliencia):** El endpoint `PUT /api/evaluaciones/:id/finalizar` aplica degradación elegante: si el microservicio está caído o lento (timeout), la nota sigue guardándose en MySQL sin bloquear al estudiante.
- **Reutilización:** Cualquier otro cliente o futuro módulo (por ejemplo, un panel docente o app móvil) puede consumir directamente `POST /api/evaluaciones/metricas` o `POST /api/evaluaciones/reporte-pdf`.
