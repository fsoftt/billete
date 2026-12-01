# Billete

PWA de presupuesto proyectado (ingresos, gastos, deudas, ahorro y prestaciones), pensada para usarse en el celular y sin conexión.

- **Privacidad:** los datos se guardan solo en el dispositivo (localStorage). El repo solo trae datos de ejemplo.
- **Importar:** en Ajustes se puede cargar el Excel de presupuesto (.xlsx); se lee en el navegador, no se sube a ningún lado.
- **Respaldo:** Ajustes → Exportar copia (.json).
- Sin build ni dependencias: HTML + JS (módulos ES). Estructura: `/` es la página de presentación y `/app/` es la PWA. Para probar local: `python3 -m http.server` y abre `/app/`.
- Al publicar cambios, sube `VERSION` en `app/sw.js` para refrescar el caché.
