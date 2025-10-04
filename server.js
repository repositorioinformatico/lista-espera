const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Lista de espera en memoria
let listaEspera = [];

// Contraseña del profesor (en un caso real, estaría en variables de entorno)
const PROFESOR_PASSWORD = 'sorCurso2022';

// Cargar usuarios desde el archivo usuarios.json
let ALUMNOS_PERMITIDOS = {};
try {
    const usuariosData = fs.readFileSync(path.join(__dirname, 'usuarios.json'), 'utf8');
    ALUMNOS_PERMITIDOS = JSON.parse(usuariosData);
    console.log('Usuarios cargados correctamente:', Object.keys(ALUMNOS_PERMITIDOS).length, 'alumnos');
} catch (error) {
    console.error('Error al cargar usuarios.json:', error.message);
    console.log('Usando lista de usuarios vacía');
}


// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Rutas API

// 1. Obtener la lista actual
app.get('/api/lista', (req, res) => {
    res.json(listaEspera);
});

// 2. Añadir estudiante
app.post('/api/estudiante', (req, res) => {
    const { nombre, codigo } = req.body;
    
    // Validar que el ID existe y el código coincide
    if (!nombre || 
        !ALUMNOS_PERMITIDOS[nombre] || 
        ALUMNOS_PERMITIDOS[nombre].codigo !== codigo) {
        return res.json(listaEspera); // Si no coincide, devuelve la lista sin cambios
    }

    const nombreReal = ALUMNOS_PERMITIDOS[nombre].nombre;

    // Verificar si el estudiante ya está en la lista
    const yaEnLista = listaEspera.some(estudiante => estudiante.nombre === nombreReal);
    if (yaEnLista) {
        return res.json(listaEspera);
    }

    const estudiante = {
        id: Date.now(),
        nombre: nombreReal,
        tiempo: new Date().toLocaleTimeString('es-ES')
    };

    listaEspera.push(estudiante);
    res.json(listaEspera);
});

// 3. Validar profesor
app.post('/api/login', (req, res) => {
    const { password } = req.body;
    if (password === PROFESOR_PASSWORD) {
        res.json({ success: true, token: 'profesor-token' });
    } else {
        res.status(401).json({ success: false, message: 'Contraseña incorrecta' });
    }
});

// 4. Atender estudiante (requiere autenticación)
app.delete('/api/estudiante/:id', (req, res) => {
    const { authorization } = req.headers;
    
    if (authorization !== 'Bearer profesor-token') {
        return res.status(401).json({ error: 'No autorizado' });
    }

    const id = parseInt(req.params.id);
    listaEspera = listaEspera.filter(estudiante => estudiante.id !== id);
    res.json(listaEspera);
});

// Ruta para servir el index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Iniciar servidor
app.listen(PORT, () => {
    console.log(`Servidor corriendo en http://localhost:${PORT}`);
});
