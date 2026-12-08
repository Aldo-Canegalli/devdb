# DevDB

Aplicación Next.js con el diseño oscuro y verde menta del Home original. Los módulos trabajan con PostgreSQL y datos persistentes desde el servidor.

## Abrir en Windows

1. Extraer toda la carpeta del ZIP.
2. Tener instalado Node.js 22 o superior (probado con Node.js 24).
3. Abrir **Iniciar-DevDB.cmd** con doble clic. En el primer inicio instala las dependencias, prepara la base y compila la aplicación. Requiere internet solo para instalar dependencias.
4. Abrir http://127.0.0.1:3000 si el navegador no se abre automáticamente.

Cuenta de prueba: **alex@devdb.test** / **DevDB.local.2026!**. También existen maya@devdb.test y theo@devdb.test con la misma contraseña. Son cuentas ficticias; puedes registrar otras desde la pantalla de acceso.

Mantener abierta la ventana del servidor durante el uso. Para detenerlo, presionar Ctrl+C en esa ventana. Los datos permanecen en `data/devdb`. No abrir dos servidores sobre esa misma carpeta ni ejecutar la preparación mientras el servidor está usando la base.

## Ejecución manual

```powershell
npm ci
Copy-Item .env.example .env.local
npm run db:setup
npm run build
npm start
```

En desarrollo: `npm run dev`. Las variables se cargan desde `.env.local`. Ese archivo y los datos locales están excluidos del control de versiones.

## Base de datos

El SQL recibido es PostgreSQL, no MySQL/MariaDB. Se conserva su esquema, migración a 3FN, claves, vistas y triggers. La ejecución local usa **PGlite**, PostgreSQL integrado con persistencia en disco, de modo que no requiere modificar XAMPP ni instalar un servidor adicional.

`database/schema.sql` contiene la estructura y migración del respaldo, **sin sus filas originales ni datos personales**. `database/application.sql` agrega sesiones, permisos explícitos y un índice único por ruta de archivo. `scripts/setup.mjs` crea únicamente datos ficticios cuando la base está vacía. Volver a ejecutar la preparación no elimina registros existentes.

Para un servidor PostgreSQL independiente, configurar:

```dotenv
DATABASE_MODE=postgres
DATABASE_URL=postgresql://USUARIO:CONTRASENA@HOST:5432/BASE
COOKIE_SECURE=true
```

La contraseña de conexión se mantiene en el servidor. En localhost por HTTP dejar `COOKIE_SECURE=false`. Restaurar la estructura en una base vacía y ejecutar `npm run db:setup`. Se incluye el adaptador `pg`; la conexión a un servidor remoto no se ha probado porque no se proporcionaron credenciales. Supabase Auth no forma parte de esta versión: las sesiones se vinculan con los IDs enteros del esquema original.

PGlite es apropiado para esta ejecución local en un solo proceso. Para desplegar varias instancias, usar el adaptador de servidor PostgreSQL.

## Módulos

| Ruta                               | Funciones                                                                                                              |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `/`                                | Estadísticas, repositorios destacados y actividad desde SQL                                                            |
| `/explore`                         | Búsqueda y filtro por tipo de repositorio público                                                                      |
| `/library`                         | Repositorios propios y compartidos; creación                                                                           |
| `/repositories/[id]`               | Edición y eliminación de repositorios; archivos de texto con versiones, descarga y vista previa; estrellas y forks     |
| Detalle → Issues                   | Creación, estados, eliminación y comentarios                                                                           |
| Detalle → Pull requests            | Propuestas entre repositorios, cierre, reapertura, revisiones y merge de archivos nuevos sin conflictos                |
| Detalle → Collaborators            | Agregar miembros con roles y revocar acceso                                                                            |
| Detalle → Access                   | Generar y revocar tokens de lectura con vencimiento de 30 días                                                         |
| `/shared`                          | Consultar archivos mediante un token válido, sin iniciar sesión                                                        |
| `/community`                       | Crear, editar y eliminar discusiones; publicar y eliminar respuestas propias                                           |
| `/messages`                        | Conversaciones por usuario, envío y eliminación de mensajes propios; recibos de lectura; actualización cada 8 segundos |
| `/notifications`                   | Listado, marcar como leído y eliminar                                                                                  |
| `/activity`                        | Historial de acciones registrado para el usuario                                                                       |
| `/profile` y `/profile/[username]` | Biografía, proyectos, seguidores y seguir/dejar de seguir                                                              |
| `/settings`                        | Edición de la biografía del perfil                                                                                     |
| `/billing`                         | Consulta de suscripciones, transacciones y comprobantes del usuario                                                    |

Las pantallas incluyen carga, estados vacíos, errores, confirmaciones de eliminación y formularios en modales accesibles. La interfaz conserva el idioma inglés del Home recibido.

## Límites funcionales

- Facturación es de **consulta**. No hay una pasarela de pago conectada, cargos reales, almacenamiento de tarjetas ni emisión fiscal. No se simulan pagos exitosos.
- El manejo de archivos corresponde al contenido textual del esquema recibido. No se implementó almacenamiento de binarios, ejecución de juegos, Git real ni un editor de ramas.
- El merge copia archivos nuevos y rechaza contenidos distintos en rutas coincidentes; no realiza un merge de tres vías. Los conflictos se resuelven editando los archivos antes de reintentar.
- No se incluyen recuperación de contraseña por correo, verificación de email, presencia en línea ni WebSockets. El listado de amigos y los contadores ficticios del Home original se sustituyeron por navegación y datos reales disponibles.
- Esta entrega se prepara para uso local. Antes de una publicación pública se necesita configurar dominio HTTPS, recuperación de cuentas y límites de intentos acordes al alojamiento.

## Organización

```text
app/                         Rutas, layout y endpoint HTTP
components/                  Interfaz compartida y módulos
services/api.ts              Cliente HTTP del navegador
lib/backend.mjs              Operaciones de dominio y autorización
lib/database.mjs             Adaptadores PGlite / PostgreSQL
lib/passwords.mjs            Hashes scrypt y verificación
database/                    Estructura SQL y extensión de aplicación
scripts/setup.mjs            Inicialización sin datos privados
tests/integration.test.mjs    Pruebas sobre una base aislada
e2e/                         Pruebas reales de navegador
```

Las consultas usan parámetros SQL. El servidor comprueba la sesión y los permisos en cada operación; no confía en IDs de usuario enviados por el navegador. Las sesiones usan cookies HttpOnly y hashes de tokens; las contraseñas usan scrypt. Los cambios de base conservan la auditoría del esquema y su protección frente a borrado. Las vistas calculan contadores y lecturas a partir de las relaciones normalizadas.

## Verificación

```powershell
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Las pruebas de integración generan y eliminan una base temporal; no alteran la base de uso. Las de navegador crean un repositorio de prueba y lo eliminan al finalizar, y pueden marcar mensajes como leídos al comprobar sus pantallas. Para el navegador se usa Chrome instalado; si no existe, ejecutar `npx playwright install chromium` o definir `PLAYWRIGHT_CHROMIUM_PATH`.

El SQL original y la carpeta original del compañero permanecen sin cambios. Trabajar con esta copia preparada.
