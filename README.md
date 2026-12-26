# Centro Cristiano Finestrat "Banco de Alimentos"

App web para organizar el reparto de comida de cada viernes.

- `index.html`: panel de voluntarios (viernes, reparto de bolsas, familias, historial, equipo).
- `familia.html`: portal para que cada familia confirme si viene (con su código personal).
- `actualizar.js`: botón «Actualizar» en las dos apps. Compara los archivos abiertos con los publicados, sin número de versión que subir. Toda página nueva debe cargarlo al final.
- `fiesta.js`: tarjeta y confeti del día del cumpleaños, para «Mi bolsa» y la vista previa del panel.
- `styles.css`: colores, letra y piezas de las dos apps. La letra va en `fonts/` (licencia OFL).
- `iconos.js`: iconos (Lucide). Se usan con `ic("nombre")`; no se ponen emojis en la interfaz.
- `bolsa.js`: dibujo de la bolsa. Se llena con la clase `llena`; cualquier elemento con `data-bolsa` lo muestra.
- `supabase/schema.sql`: tablas y reglas de seguridad (prefijo `ig_`). Los cambios posteriores están en `supabase/migrations/`.

Los datos de las familias viven en Supabase, nunca en este repositorio.
