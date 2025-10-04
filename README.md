# Lista de Espera - Sistema de Gestión de Consultas

Sistema web para gestionar consultas del alumnado de forma ordenada. Los estudiantes pueden apuntarse a una lista de espera y el profesor atiende las consultas en orden de llegada.

## Cómo arrancar el proyecto en el PC del profesor

### 1. Requisitos previos
- Node.js instalado (versión 12 o superior)
- Tener el proyecto descargado o clonado

### 2. Configurar usuarios
Antes de arrancar, copia el archivo de ejemplo y configura tus alumnos:
```bash
cp usuarios.json.example usuarios.json
```

Luego edita `usuarios.json` con tus alumnos y sus códigos:
```json
{
  "1": { "nombre": "Nombre Alumno 1", "codigo": "codigo1" },
  "2": { "nombre": "Nombre Alumno 2", "codigo": "codigo2" }
}
```

### 3. Instalación
Abre una terminal en la carpeta del proyecto y ejecuta:
```bash
npm install
```

### 4. Arrancar el servidor
```bash
npm start
```

El servidor se iniciará en `http://localhost:3000`

### 5. Obtener la IP para que accedan los alumnos
- **Windows**: Abre CMD y ejecuta `ipconfig` - busca la "Dirección IPv4"
- **Mac/Linux**: Abre Terminal y ejecuta `ifconfig` o `ip addr` - busca tu IP local (suele ser 192.168.x.x)

### 6. Acceso del alumnado
Los alumnos deben acceder desde sus dispositivos a: `http://[IP-DEL-PROFESOR]:3000`

Por ejemplo: `http://192.168.1.100:3000`

## Funcionamiento

### Para el Alumnado
1. Acceden mediante la URL con la IP del profesor
2. Introducen su ID de estudiante y código personal
3. Se añaden automáticamente a la lista de espera
4. Ven su posición en la cola en tiempo real

### Para el Docente
1. **Configuración inicial**: Crear `usuarios.json` desde `usuarios.json.example` y añadir alumnos con sus códigos
2. **Cambiar contraseña**: Modificar `PROFESOR_PASSWORD` en `server.js` (línea 13)
3. **Gestión**: Usar la contraseña para acceder al panel y eliminar estudiantes atendidos

## Configuración de seguridad

### Contraseña del Profesor
Edita en `server.js`:
```javascript
const PROFESOR_PASSWORD = 'sorCurso2022'; // Cambiar esta contraseña
```

### Códigos de Alumnos
Copia y edita el archivo de usuarios:
```bash
cp usuarios.json.example usuarios.json
```

Edita `usuarios.json`:
```json
{
  "1": { "nombre": "Alumno 1", "codigo": "codigo1" },
  "2": { "nombre": "Alumno 2", "codigo": "codigo2" }
}
```

**Importante**: El archivo `usuarios.json` NO se sube al repositorio por seguridad

## Tecnologías
- Backend: Node.js con Express
- Frontend: HTML, CSS, JavaScript
- Base de datos: En memoria (se reinicia con el servidor)
