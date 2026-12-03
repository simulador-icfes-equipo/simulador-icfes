require("dotenv").config();

const { createApp } = require("./src/app");

const PORT = Number(process.env.PORT || 4000);
const app = createApp();

app.listen(PORT, () => {
    console.log(`🚀 Microservicio de Evaluación corriendo en http://localhost:${PORT}`);
});
