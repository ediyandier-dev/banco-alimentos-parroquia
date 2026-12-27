# Centro Cristiano Finestrat "Banco de Alimentos"

App web para organizar el reparto de comida de cada viernes.

- `index.html`: panel de voluntarios (viernes, reparto de bolsas, familias, historial, equipo).
- `manifest.json`: instalación del panel. Su `scope` es solo `index.html` para que Android deje instalar también «Mi bolsa» con el panel ya puesto. El de «Mi bolsa» sigue siendo toda la carpeta, porque de él dependen los avisos: no se cambia.
- `familia.html`: portal para que cada familia confirme si viene (con su código personal).
- `actualizar.js`: botón «Actualizar» en las dos apps. Compara los archivos abiertos con los publicados, sin número de versión que subir. Toda página nueva debe cargarlo al final.
- `fiesta.js`: tarjeta y confeti del día del cumpleaños, para «Mi bolsa» y la vista previa del panel.
- `styles.css`: diseño «Cartel» (amarillo, negro y rojo) de las dos apps. La letra es Archivo, y Atkinson Mono en los códigos; van en `fonts/` (licencia OFL).
- `iconos.js`: iconos (Lucide). Se usan con `ic("nombre")`; no se ponen emojis en la interfaz.
- `icon.svg` e `icono/`: icono de la app (el logo de la iglesia, la espada sobre la Biblia), amarillo para las familias y negro (`panel`) para los voluntarios. Los `-180` son para iPhone, los `redondo` para Android y `aviso.png` es la silueta de la barra de avisos. Si se cambia el dibujo, hay que cambiar también el nombre de los PNG: Chrome no vuelve a mirar un icono con el mismo nombre.
- `fotos/cesta.jpg`: foto de Frann Leach (https://www.flickr.com/photos/tiggsy/6005573866), CC BY 2.0, recortada y aclarada. La licencia obliga a citar al autor: sale también en «Mi bolsa» → Mis datos → Privacidad.
- `supabase/schema.sql`: tablas y reglas de seguridad (prefijo `ig_`). Los cambios posteriores están en `supabase/migrations/`.

Los datos de las familias viven en Supabase, nunca en este repositorio.
