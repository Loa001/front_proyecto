# HomeSecure · Frontend

Interfaz web de HomeSecure, un sistema de monitoreo y alerta temprana para el hogar.
HTML, CSS y JavaScript con Bootstrap y Chart.js.

## Importante

Este repositorio contiene solo el frontend. Todos los datos (inicio de sesión, cámaras,
sensores, alarma, eventos) vienen de la API en Spring Boot, que se espera en `/api/v1`
del mismo servidor. Sin el backend las páginas se ven, pero no funcionan.

El backend entrega estas páginas copiándolas desde la carpeta superior a `backend/`.
