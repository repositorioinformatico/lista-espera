# Lista de Espera - Sistema de Gestión de Consultas

Sistema web seguro para gestionar consultas del alumnado de forma ordenada. Los estudiantes pueden apuntarse a una lista de espera y el profesor atiende las consultas en orden de llegada.

## ✨ Características

- 🔐 **Autenticación segura** con tokens UUID
- 📝 **Persistencia de datos** en archivos JSON locales
- 🛡️ **Protección contra fuerza bruta** con rate limiting
- 📊 **Logging completo** de eventos y errores
- ⏰ **Zona horaria local** correcta para cada usuario
- 🚫 **Protección XSS** en el frontend
- 📱 **Interfaz responsive** y moderna
- ⚙️ **Configuración flexible** mediante variables de entorno

## 🚀 Cómo arrancar el proyecto

### 1. Requisitos previos
- Node.js instalado (versión 12 o superior)
- Tener el proyecto descargado o clonado

### 2. Configurar variables de entorno

**IMPORTANTE**: Antes de arrancar, copia el archivo de ejemplo y configura tus variables:

```bash
cp .env.example .env
```

Luego edita el archivo `.env` con tu configuración:

```env
PORT=3000
PROFESOR_PASSWORD=TuContraseñaSegura123
ALLOWED_ORIGINS=*
DATA_FILE=./lista-espera.json
USUARIOS_FILE=./usuarios.json
```

**Notas sobre configuración:**
- `PROFESOR_PASSWORD`: Cambia esto a una contraseña segura
- `ALLOWED_ORIGINS`: Usa `*` para desarrollo local, o especifica IPs/dominios separados por comas
- `PORT`: Puerto donde correrá el servidor (por defecto 3000)

### 3. Configurar usuarios

Copia el archivo de ejemplo y configura tus alumnos:

```bash
cp usuarios.json.example usuarios.json
```

Luego edita `usuarios.json` con tus alumnos y sus códigos personales:

```json
{
  "1": { "nombre": "Nombre Alumno 1", "codigo": "codigo1" },
  "2": { "nombre": "Nombre Alumno 2", "codigo": "codigo2" }
}
```

**Importante**:
- Los IDs deben ser únicos
- Los códigos deben ser secretos y únicos para cada alumno
- Este archivo NO se sube al repositorio por seguridad

### 4. Instalación de dependencias

Abre una terminal en la carpeta del proyecto y ejecuta:

```bash
npm install
```

### 5. Arrancar el servidor

```bash
npm start
```

El servidor se iniciará en `http://localhost:3000` (o el puerto que hayas configurado)

### 6. Obtener la IP para que accedan los alumnos

**Windows**:
```cmd
ipconfig
```
Busca la "Dirección IPv4" (suele ser 192.168.x.x)

**Mac/Linux**:
```bash
ifconfig
# o
ip addr
```
Busca tu IP local en la interfaz de red activa

### 7. Acceso del alumnado

Los alumnos deben acceder desde sus dispositivos a:

```
http://[IP-DEL-PROFESOR]:3000
```

Por ejemplo: `http://192.168.1.100:3000`

## 🎯 Funcionamiento

### Para el Alumnado

1. Acceden mediante la URL con la IP del profesor
2. Seleccionan su nombre del desplegable
3. Introducen su código personal
4. Se añaden automáticamente a la lista de espera
5. Ven su posición en la cola en tiempo real
6. Reciben feedback visual de errores o éxitos

### Para el Docente

**Antes de empezar:**
1. Crear `.env` desde `.env.example` y configurar contraseña
2. Crear `usuarios.json` desde `usuarios.json.example` y añadir alumnos con sus códigos

**Durante la clase:**
1. Hacer login con la contraseña configurada
2. Ver todos los estudiantes en espera
3. Hacer clic en "Atendido" para eliminar estudiantes de la lista
4. Usar "Limpiar Lista Completa" para vaciar toda la lista
5. Cerrar sesión cuando termine

## 🔒 Seguridad implementada

### Autenticación robusta
- ✅ Tokens UUID únicos por sesión (no reutilizables)
- ✅ Contraseñas en variables de entorno (no en código)
- ✅ Validación de credenciales en cada petición
- ✅ Tokens con expiración automática (24 horas)

### Protección contra ataques
- ✅ **Rate limiting en login**: Máximo 5 intentos cada 15 minutos
- ✅ **Rate limiting en registro**: Máximo 10 registros por minuto
- ✅ **Validación de entrada** con express-validator
- ✅ **Protección XSS** usando textContent en lugar de innerHTML
- ✅ **Respuestas HTTP apropiadas** (401, 403, 409, etc.)

### Persistencia y logging
- ✅ **Persistencia en JSON** - Los datos sobreviven reinicios
- ✅ **Logging completo** con Winston (error.log, combined.log)
- ✅ **Guardado automático** en operaciones críticas
- ✅ **Cierre graceful** - Guarda datos antes de cerrar

## 📁 Estructura del proyecto

```
lista-espera/
├── .env                    # Configuración (NO en git)
├── .env.example           # Ejemplo de configuración
├── usuarios.json          # Alumnos y códigos (NO en git)
├── usuarios.json.example  # Ejemplo de usuarios
├── lista-espera.json      # Persistencia de la lista (NO en git)
├── server.js              # Servidor backend con Express
├── package.json           # Dependencias
├── error.log              # Log de errores (NO en git)
├── combined.log           # Log completo (NO en git)
└── public/
    └── index.html         # Interfaz web
```

## 🛠️ Tecnologías

**Backend:**
- Node.js con Express
- dotenv - Variables de entorno
- uuid - Generación de tokens únicos
- express-rate-limit - Protección contra fuerza bruta
- express-validator - Validación de entrada
- winston - Logging profesional
- cors - Control de acceso CORS

**Frontend:**
- HTML5, CSS3, JavaScript vanilla
- Fetch API para comunicación asíncrona
- Interfaz responsive y moderna

## 📝 API Endpoints

### Públicos
- `GET /api/lista` - Obtener lista actual de espera
- `GET /api/alumnos` - Obtener lista de alumnos permitidos (sin códigos)
- `POST /api/estudiante` - Añadir estudiante a la lista (requiere credenciales)

### Profesor (requieren autenticación)
- `POST /api/login` - Login del profesor (rate limited)
- `POST /api/logout` - Cerrar sesión
- `DELETE /api/estudiante/:id` - Atender/eliminar estudiante
- `DELETE /api/lista` - Limpiar lista completa

## 🔧 Configuración avanzada

### CORS para producción

Si vas a desplegar en un servidor público, configura orígenes específicos:

```env
ALLOWED_ORIGINS=https://midominio.com,https://www.midominio.com
```

### Cambiar límites de rate limiting

Edita `server.js` líneas 88-111 para ajustar los límites según tus necesidades.

### Configurar zona horaria del servidor

Los timestamps se formatean en el cliente, por lo que cada usuario verá la hora en su zona horaria local automáticamente.

## 📊 Logs y monitoreo

El sistema genera dos archivos de log:

- **error.log**: Solo errores críticos
- **combined.log**: Todos los eventos (login, registros, eliminaciones, etc.)

Revisa estos archivos para auditar actividad o depurar problemas.

## 🐛 Solución de problemas

**El servidor no arranca:**
- Verifica que copiaste `.env.example` a `.env`
- Asegúrate de que el puerto no esté en uso
- Ejecuta `npm install` de nuevo

**Los alumnos no pueden acceder:**
- Verifica que estén en la misma red WiFi
- Confirma que usas la IP correcta (usa `ipconfig` o `ifconfig`)
- Desactiva el firewall temporalmente para probar

**Los códigos no funcionan:**
- Verifica que `usuarios.json` existe y tiene el formato correcto
- Los códigos son sensibles a mayúsculas/minúsculas
- Revisa `combined.log` para ver los intentos fallidos

**La lista se borra al reiniciar:**
- Esto NO debería pasar ahora con la persistencia
- Verifica que el archivo `lista-espera.json` se crea correctamente
- Revisa permisos de escritura en la carpeta del proyecto

## 📄 Licencia

ISC

## 🤝 Contribuciones

Este es un proyecto educativo. Si encuentras bugs o tienes sugerencias, siéntete libre de hacer pull requests.
