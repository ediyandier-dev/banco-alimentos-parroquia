# Banco de alimentos · Asociación Centro Cristiano Talmíd

App web para organizar el reparto de comida de cada viernes.

- `index.html`: panel de voluntarios (viernes, reparto de bolsas, familias, historial, equipo).
- `familia.html`: portal para que cada familia confirme si viene (con su código personal).
- `actualizar.js`: botón «Actualizar» en las dos apps. Compara los archivos abiertos con los publicados, sin número de versión que subir. Toda página nueva debe cargarlo al final.
- `supabase/schema.sql`: tablas y reglas de seguridad (prefijo `ig_`).

Los datos de las familias viven en Supabase, nunca en este repositorio.
