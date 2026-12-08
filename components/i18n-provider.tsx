'use client'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Language = 'en' | 'es'

const ES_DICT: Record<string, string> = {
  // Navigation & Auth
  Home: 'Inicio',
  Explore: 'Explorar',
  Library: 'Biblioteca',
  Community: 'Comunidad',
  Messages: 'Mensajes',
  Notifications: 'Notificaciones',
  Activity: 'Actividad',
  Profile: 'Perfil',
  Settings: 'Ajustes',
  Billing: 'Facturación',
  Shared: 'Compartido',
  'Sign in': 'Iniciar sesión',
  'Create account': 'Crear cuenta',
  'Sign out': 'Cerrar sesión',
  'Signing out…': 'Cerrando sesión…',
  'Workspace Navigation': 'Navegación principal',
  'Where builders play': 'Donde crean los desarrolladores',
  'Open menu': 'Abrir menú',
  'Close menu': 'Cerrar menú',
  'Your friends': 'Tus amigos',
  Friends: 'Amigos',
  Friend: 'Amigo',
  'Mutual follows will appear here as friends.':
    'Los seguimientos mutuos aparecerán aquí como amigos.',
  'Search repos, games, #tags or @users...': 'Buscar repos, juegos, #tags o @usuarios...',
  'Search repositories, creators, tags…': 'Buscar repositorios, creadores, tags…',
  'Search repositories': 'Buscar repositorios',
  Search: 'Buscar',
  'Search DevDB': 'Buscar en DevDB',
  'Searching DevDB…': 'Buscando en DevDB…',
  'No matching repositories or creators found.':
    'No se encontraron repositorios ni creadores que coincidan.',
  Repositories: 'Repositorios',
  Creators: 'Creadores',
  People: 'Personas',
  Matches: 'Coincidencias',
  'No similar repositories or creators found.':
    'No se encontraron repositorios ni creadores similares.',
  'Shared repository access': 'Acceso a repositorio compartido',
  Workspace: 'Espacio de trabajo',
  'Your space': 'Tu espacio',
  'Your profile': 'Tu perfil',
  'Shared projects': 'Proyectos compartidos',
  'Mutual follow': 'Seguimiento mutuo',
  'Follow each other to appear here as friends.':
    'Síganse mutuamente para aparecer aquí como amigos.',
  'Search projects or creators…': 'Buscar proyectos o creadores…',
  'No projects found.': 'No se encontraron proyectos.',
  'Try another search, or create your first repository.':
    'Prueba otra búsqueda o crea tu primer repositorio.',
  'Start something new': 'Empezar algo nuevo',
  projects: 'proyectos',
  'Public projects': 'Proyectos públicos',
  'Your projects': 'Tus proyectos',
  'Follows you': 'Te sigue',
  Unfollow: 'Dejar de seguir',
  'Profile details': 'Detalles del perfil',
  Username: 'Usuario',
  'About you': 'Acerca de ti',
  'Avatar URL (optional)': 'URL del avatar (opcional)',
  'A living collection of code, games and ideas.':
    'Una colección viva de código, juegos e ideas.',
  Following: 'Siguiendo',
  star: 'estrella',
  stars: 'estrellas',
  forks: 'forks',
  'Close dialog': 'Cerrar diálogo',

  // Home page
  'Find your next': 'Encuentra tu próximo',
  favorite: 'favorito',
  'project.': 'proyecto.',
  'Explore a living library of code, games, and ideas built by people who love making things.':
    'Explora una biblioteca viva de código, juegos e ideas creadas por personas apasionadas por construir.',
  'Explore the library': 'Explorar la biblioteca',
  'View your profile': 'Ver tu perfil',
  Trending: 'Tendencias',
  'Explore new ideas': 'Explora nuevas ideas',
  'Build something great': 'Construye algo increíble',
  'Your collection': 'Tu colección',
  repos: 'repos',
  'Community stars': 'Estrellas de la comunidad',
  total: 'total',
  'This week': 'Esta semana',
  actions: 'acciones',
  unread: 'sin leer',
  'Your notifications': 'Tus notificaciones',
  'Made for you': 'Hecho para ti',
  'Trending repositories': 'Repositorios en tendencia',
  'View all': 'Ver todos',
  'Build a repository from scratch': 'Crea un repositorio desde cero',
  'Community picks': 'Selección de la comunidad',
  'People are building': 'La comunidad está creando',
  'beautiful things.': 'cosas increíbles.',
  'See what the community is shipping this week.': 'Mira lo que la comunidad está publicando esta semana.',
  'Browse community': 'Explorar comunidad',
  'Your activity': 'Tu actividad',
  'Keep going': 'Sigue así',
  'All activity': 'Toda la actividad',
  'A fresh start.': 'Un nuevo comienzo.',

  // Explore & Library
  'Discover': 'Descubre',
  'Discover something new': 'Descubre algo nuevo',
  'Explore the library.': 'Explora la biblioteca.',
  'Filter repositories, inspect source files, star favorites and fork ideas.':
    'Filtra repositorios, inspecciona archivos, da estrellas y haz fork de ideas.',
  'Shared token': 'Token compartido',
  'Your library.': 'Tu biblioteca.',
  'The projects you own and build with others.':
    'Los proyectos que posees y construyes junto a otros.',
  'Create repositories, track issues, review pull requests and manage collaborators.':
    'Crea repositorios, gestiona incidencias, revisa pull requests y administra colaboradores.',
  'New repository': 'Nuevo repositorio',
  'Filter by name or owner...': 'Filtrar por nombre o autor...',
  'All types': 'Todos los tipos',
  'All tags': 'Todas las etiquetas',
  Newest: 'Más recientes',
  'Most stars': 'Más estrellas',
  'Most forks': 'Más forks',
  'No repositories match that filter.': 'Ningún repositorio coincide con ese filtro.',
  'Try clearing a search filter or create a new repository to get started.':
    'Prueba limpiar un filtro de búsqueda o crea un nuevo repositorio para comenzar.',
  'Add file': 'Agregar archivo',
  'Edit file': 'Editar archivo',
  'All clear.': 'Todo despejado.',
  'Track bugs, ideas and improvements here.': 'Haz seguimiento de errores, ideas y mejoras aquí.',
  'New issue': 'Nueva incidencia',
  'No pull requests yet.': 'Aún no hay pull requests.',
  'Repository access': 'Acceso al repositorio',
  'Access tokens': 'Tokens de acceso',

  // Repository Detail & Files
  'Back to library': 'Volver a la biblioteca',
  'Your library': 'Tu biblioteca',
  Fork: 'Fork',
  'Edit repository': 'Editar repositorio',
  '+ Add tag': '+ Agregar tag',
  Files: 'Archivos',
  Issues: 'Incidencias',
  'Pull requests': 'Pull requests',
  Collaborators: 'Colaboradores',
  Access: 'Accesos',
  'Project files': 'Archivos del proyecto',
  'Filter files...': 'Filtrar archivos...',
  'Download ZIP': 'Descargar ZIP',
  'Download full package (.zip)': 'Descargar paquete completo (.zip)',
  'Executable Package Ready': 'Paquete ejecutable listo',
  'Download the full repository bundle (.zip) to install and run with all accompanying assets.':
    'Descarga el paquete completo del repositorio (.zip) para instalarlo y ejecutarlo con todos sus archivos.',
  Name: 'Nombre',
  Version: 'Versión',
  Size: 'Tamaño',
  Updated: 'Actualizado',
  Actions: 'Acciones',
  'No files match your filter.': 'Ningún archivo coincide con tu filtro.',
  'A blank canvas.': 'Un lienzo en blanco.',
  'Add a README or your first text file to get started.':
    'Agrega un README o sube tu primer archivo para empezar.',
  'Drop a file here or click to upload (up to 10 MB)':
    'Arrastra un archivo aquí o haz clic para subirlo (hasta 10 MB)',
  'Supports source code, documents, PDFs, images, text & .exe packages':
    'Soporta código fuente, documentos, PDFs, imágenes, texto y paquetes .exe',
  'Choose file': 'Elegir archivo',
  'Upload selected file': 'Subir archivo seleccionado',
  'Or write / edit file content directly': 'O escribe / edita el contenido directamente',
  'Code editor (autocomplete)': 'Editor de código (autocompletado)',
  'Plain text editor': 'Editor de texto plano',
  'File path (e.g. src/index.ts)': 'Ruta del archivo (ej. src/index.ts)',
  'Text content': 'Contenido',
  Cancel: 'Cancelar',
  'Save changes': 'Guardar cambios',
  'Uploading…': 'Subiendo…',
  'Download file': 'Descargar archivo',
  'Copy content': 'Copiar contenido',
  Copied: 'Copiado',
  'Executable & Installer Package': 'Ejecutable y paquete instalador',
  'Binary executables (.exe, installers) require the full project package to run properly with their libraries and assets.':
    'Los ejecutables binarios (.exe, instaladores) requieren el paquete completo del proyecto para ejecutarse correctamente con sus librerías y recursos.',
  'Document Preview': 'Vista previa de documento',
  'Markdown Document': 'Documento Markdown',
  'Image Preview': 'Vista previa de imagen',
  'PDF Preview': 'Vista previa de PDF',
  'Code View': 'Vista de código',
  'Text Viewer': 'Visor de texto',
  'Open raw file': 'Abrir archivo original',
  'Download to view this document locally in Word, Excel, or your system viewer.':
    'Descarga este documento para abrirlo localmente en Word, Excel o tu visor del sistema.',

  // Profile & Settings
  'Your preferences': 'Tus preferencias',
  'Meet the maker': 'Conoce al creador',
  'Make it yours.': 'Hazlo tuyo.',
  'Update how your profile appears across DevDB and keep your account secure.':
    'Actualiza cómo aparece tu perfil en DevDB y mantén tu cuenta segura.',
  'Follow creators, explore public repositories and inspect their activity.':
    'Sigue a creadores, explora sus repositorios públicos y revisa su actividad.',
  'User not found.': 'Usuario no encontrado.',
  'Edit profile': 'Editar perfil',
  Follow: 'Seguir',
  Star: 'Estrella',
  Starred: 'Con estrella',
  Message: 'Mensaje',
  followers: 'seguidores',
  following: 'siguiendo',
  friends: 'amigos',
  'You follow each other — you are friends!': 'Se siguen mutuamente — ¡son amigos!',
  'Follow back to become friends': 'Sigue de vuelta para ser amigos',
  Projects: 'Proyectos',
  Followers: 'Seguidores',
  'No projects yet.': 'Aún no hay proyectos.',
  'No followers yet.': 'Aún no hay seguidores.',
  'Not following anyone yet.': 'Aún no sigue a nadie.',
  'No friends yet.': 'Aún no hay amigos.',
  'No mutual friends yet.': 'Aún no hay amigos mutuos.',
  'Something good is on the way.': 'Algo bueno está en camino.',
  'When two people follow each other, they appear here as friends.':
    'Cuando dos personas se siguen mutuamente, aparecen aquí como amigos.',
  'Follow people who follow you to unlock mutual friends.':
    'Sigue a personas que te siguen para desbloquear amigos mutuos.',
  Language: 'Idioma',
  'Interface language': 'Idioma de la interfaz',
  'Switch between English and Spanish across the workspace.':
    'Cambia entre inglés y español en todo el espacio de trabajo.',
  English: 'English',
  Spanish: 'Español',
  'Public profile': 'Perfil público',
  'Save profile': 'Guardar perfil',
  'Change password': 'Cambiar contraseña',
  'Current password': 'Contraseña actual',
  'New password': 'Nueva contraseña',
  'Confirm new password': 'Confirmar nueva contraseña',
  'Update password': 'Actualizar contraseña',
  'Active sessions': 'Sesiones activas',
  'Sign out other sessions': 'Cerrar otras sesiones',
  'Sign out other devices': 'Cerrar otros dispositivos',
  'Current device': 'Dispositivo actual',
  Active: 'Activa',
  'No active sessions found.': 'No se encontraron sesiones activas.',

  // Other modules
  'Open discussions': 'Debates abiertos',
  'Better together': 'Mejor juntos',
  'The community.': 'La comunidad.',
  'Share your progress. Ask a question. Find your people.':
    'Comparte tu progreso. Haz una pregunta. Encuentra a tu comunidad.',
  'Find a discussion…': 'Buscar un debate…',
  'New thread': 'Nuevo hilo',
  'Start a discussion': 'Iniciar un debate',
  'Start the conversation.': 'Inicia la conversación.',
  'Private channels': 'Canales privados',
  'Stay connected': 'Mantente conectado',
  'Your messages.': 'Tus mensajes.',
  'Good conversations lead to great things.':
    'Las buenas conversaciones llevan a grandes proyectos.',
  'New message': 'Nuevo mensaje',
  'New conversation': 'Nueva conversación',
  'Your inbox': 'Tu bandeja',
  'Stay in the loop.': 'Mantente al día.',
  'Updates from your projects and community.':
    'Novedades de tus proyectos y de la comunidad.',
  'Mark all read': 'Marcar todo como leído',
  'You are all caught up.': 'Estás al día.',
  'Your journey': 'Tu recorrido',
  'Recent activity.': 'Actividad reciente.',
  'A little progress, every day.': 'Un poco de progreso cada día.',
  'Your story starts here.': 'Tu historia comienza aquí.',
  'Your account': 'Tu cuenta',
  'Plans & billing.': 'Planes y facturación.',
  'Your subscription, transactions and invoices in one place.':
    'Tu suscripción, transacciones y facturas en un solo lugar.',
  'Someone shared something with you': 'Alguien compartió algo contigo',
  'Open a shared project.': 'Abrir un proyecto compartido.',
  'Enter a repository access token to view its files.':
    'Ingresa un token de acceso del repositorio para ver sus archivos.',
  'Access token': 'Token de acceso',
  'Open repository': 'Abrir repositorio',
  'Page not found.': 'Página no encontrada.',
  'Return home': 'Volver al inicio',

  // Compiler & Auth Prompt
  Run: 'Ejecutar',
  'Compile & Run': 'Compilar y ejecutar',
  Output: 'Salida',
  'Live preview': 'Vista previa en vivo',
  Clear: 'Limpiar',
  'Running…': 'Ejecutando…',
  'Sign in required': 'Inicio de sesión requerido',
  'You need to sign in to continue.': 'Necesitas iniciar sesión para continuar.',
  'Continue browsing': 'Seguir explorando',
  'star repositories': 'dar estrella a repositorios',
  'fork repositories': 'hacer fork a repositorios',
  'create a repository': 'crear un repositorio',
  'open an issue': 'abrir una incidencia',
  'create a pull request': 'crear un pull request',
  'start a discussion': 'iniciar un debate',
  'post a reply': 'publicar una respuesta',
  'star creators': 'dar estrella a creadores',
  'send messages': 'enviar mensajes',
  'follow creators': 'seguir creadores',
  'access your library': 'acceder a tu biblioteca',
  'Open navigation': 'Abrir menú',
  'Close navigation': 'Cerrar menú',

  // Forks & Pull Requests
  All: 'Todos',
  Owned: 'Propios',
  Forks: 'Forks',
  Collaborations: 'Colaboraciones',
  'Your fork': 'Tu fork',
  'Forked from': 'Fork de',
  'Sync fork': 'Sincronizar fork',
  'Contribute (Open PR)': 'Contribuir (Abrir PR)',
  'Fork repository': 'Hacer fork del repositorio',
  'Create a copy of': 'Crea una copia de',
  'in your library.': 'en tu biblioteca.',
  'Fork name': 'Nombre del fork',
  Visibility: 'Visibilidad',
  'Public (visible in Explore)': 'Público (visible en Explorar)',
  'Private (only you and collaborators)': 'Privado (solo tú y colaboradores)',
  'Unlisted (accessible by link)': 'No listado (accesible por enlace)',
  'Create fork': 'Crear fork',
  'Pull request': 'Pull request',
  'New pull request': 'Nuevo pull request',
  'Propose new or updated files from a fork or another repository. Review the diff before merging.':
    'Propón archivos nuevos o modificados desde un fork u otro repositorio. Revisa las diferencias antes de fusionar.',
  'View changes': 'Ver cambios',
  Added: 'Añadidos',
  Modified: 'Modificados',
  unchanged: 'sin cambios',
  'No file differences found.': 'No se encontraron diferencias de archivos.',
  'Both repositories currently have identical files.':
    'Ambos repositorios tienen actualmente los mismos archivos.',
  'Before (Target)': 'Antes (Destino)',
  'After (Source)': 'Después (Origen)',
  'From this fork': 'Desde este fork',
  'Into this repository': 'Hacia este repositorio',
  'Source repository': 'Repositorio de origen',
  'Target repository': 'Repositorio de destino',
  'Changes saved.': 'Cambios guardados.',
  'Password updated. Other sessions have been signed out.':
    'Contraseña actualizada. Se cerraron las demás sesiones.',
  Session: 'Sesión',
  Expires: 'Expira',
  'Show all sessions': 'Ver todas las sesiones',
  'Show fewer sessions': 'Mostrar menos sesiones',
  Code: 'Código',
  Game: 'Juego',
  Games: 'Juegos',
  Document: 'Documento',
  Mixed: 'Mixto',
  'Repository name': 'Nombre del repositorio',
  Description: 'Descripción',
  'Project type': 'Tipo de proyecto',
  'Presentation image': 'Imagen de presentación',
  'Presentation image (JPG / WebP, max 2 MB)': 'Imagen de presentación (JPG / WebP, máx. 2 MB)',
  'Upload a lightweight JPG or WebP cover image (max 2 MB) to showcase this repository.':
    'Sube una imagen ligera en formato JPG o WebP (máx. 2 MB) como portada de este proyecto.',
  'Choose JPG / WebP image': 'Elegir imagen JPG / WebP',
  'Remove cover': 'Quitar portada',
  'Only JPG or WebP cover images are allowed (max 2 MB).':
    'Solo se permiten imágenes JPG o WebP para la portada (máx. 2 MB).',
  'Cover image must be 2 MB or smaller.': 'La imagen de portada debe pesar 2 MB o menos.',
  'Adjust visible area': 'Ajustar área visible',
  'Drag the image or use the sliders to choose what is visible':
    'Arrastra la imagen o usa los controles para elegir qué parte se ve',
  Horizontal: 'Horizontal',
  Vertical: 'Vertical',
  Top: 'Arriba',
  Center: 'Centro',
  Bottom: 'Abajo',
  'Save framing': 'Guardar encuadre',
}

interface I18nContextValue {
  lang: Language
  setLang: (lang: Language) => void
  t: (text: string) => string
}

const I18nContext = createContext<I18nContextValue | null>(null)

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Language>('en')

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('devdb_lang')
      if (saved === 'en' || saved === 'es') {
        setLangState(saved)
        document.documentElement.lang = saved
      }
    } catch {
      // Ignore storage errors
    }
  }, [])

  function setLang(next: Language) {
    setLangState(next)
    try {
      window.localStorage.setItem('devdb_lang', next)
      document.documentElement.lang = next
    } catch {
      // Ignore storage errors
    }
  }

  function t(text: string): string {
    if (lang === 'en') return text
    return ES_DICT[text] || text
  }

  return <I18nContext.Provider value={{ lang, setLang, t }}>{children}</I18nContext.Provider>
}

export function useI18n(): I18nContextValue {
  const ctx = useContext(I18nContext)
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => undefined,
      t: (s: string) => s,
    }
  }
  return ctx
}
