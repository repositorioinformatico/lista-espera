require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const rateLimit = require('express-rate-limit');
const { body, param, validationResult } = require('express-validator');
const winston = require('winston');

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración de logging
const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
    ),
    transports: [
        new winston.transports.File({ filename: 'error.log', level: 'error' }),
        new winston.transports.File({ filename: 'combined.log' }),
        new winston.transports.Console({
            format: winston.format.combine(
                winston.format.colorize(),
                winston.format.simple()
            )
        })
    ]
});

// Configuración desde variables de entorno
const PROFESOR_PASSWORD = process.env.PROFESOR_PASSWORD || 'sorCurso2022';
const DATA_FILE = process.env.DATA_FILE || './lista-espera.json';
const USUARIOS_FILE = process.env.USUARIOS_FILE || './usuarios.json';
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS || '*';

// Lista de espera y tokens de sesión
let listaEspera = [];
const profesorTokens = new Map(); // Map para almacenar tokens válidos con timestamp

// Cargar lista de espera desde archivo (persistencia)
function cargarListaEspera() {
    try {
        if (fs.existsSync(DATA_FILE)) {
            const data = fs.readFileSync(DATA_FILE, 'utf8');
            listaEspera = JSON.parse(data);
            logger.info(`Lista de espera cargada: ${listaEspera.length} estudiantes`);
        }
    } catch (error) {
        logger.error('Error al cargar lista de espera:', error);
        listaEspera = [];
    }
}

// Guardar lista de espera en archivo
function guardarListaEspera() {
    try {
        fs.writeFileSync(DATA_FILE, JSON.stringify(listaEspera, null, 2), 'utf8');
        logger.info('Lista de espera guardada correctamente');
    } catch (error) {
        logger.error('Error al guardar lista de espera:', error);
    }
}

// Cargar usuarios desde el archivo usuarios.json
let ALUMNOS_PERMITIDOS = {};
try {
    const usuariosData = fs.readFileSync(path.join(__dirname, USUARIOS_FILE), 'utf8');
    ALUMNOS_PERMITIDOS = JSON.parse(usuariosData);
    logger.info(`Usuarios cargados correctamente: ${Object.keys(ALUMNOS_PERMITIDOS).length} alumnos`);
} catch (error) {
    logger.error('Error al cargar usuarios.json:', error.message);
    logger.warn('Usando lista de usuarios vacía');
}

// Cargar lista de espera inicial
cargarListaEspera();

// Configuración de CORS
const corsOptions = {
    origin: ALLOWED_ORIGINS === '*' ? '*' : ALLOWED_ORIGINS.split(',').map(o => o.trim()),
    methods: ['GET', 'POST', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization']
};

// Rate limiting para login (prevenir fuerza bruta)
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 5, // 5 intentos por IP
    message: { success: false, message: 'Demasiados intentos de login. Intenta de nuevo en 15 minutos.' },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        logger.warn(`Rate limit excedido para IP: ${req.ip}`);
        res.status(429).json({
            success: false,
            message: 'Demasiados intentos de login. Intenta de nuevo en 15 minutos.'
        });
    }
});

// Rate limiting para añadir estudiantes (prevenir spam)
const estudianteLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minuto
    max: 10, // 10 intentos por minuto por IP
    message: { success: false, message: 'Demasiadas solicitudes. Espera un momento.' },
    standardHeaders: true,
    legacyHeaders: false
});

// Middleware
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.static('public'));

// Middleware para logging de peticiones
app.use((req, res, next) => {
    logger.info(`${req.method} ${req.path} - IP: ${req.ip}`);
    next();
});

// Función para limpiar tokens expirados (más de 24 horas)
function limpiarTokensExpirados() {
    const ahora = Date.now();
    const unDia = 24 * 60 * 60 * 1000;

    for (const [token, timestamp] of profesorTokens.entries()) {
        if (ahora - timestamp > unDia) {
            profesorTokens.delete(token);
            logger.info(`Token expirado eliminado: ${token.substring(0, 8)}...`);
        }
    }
}

// Limpiar tokens cada hora
setInterval(limpiarTokensExpirados, 60 * 60 * 1000);

// Rutas API

// 1. Obtener la lista actual
app.get('/api/lista', (req, res) => {
    res.json(listaEspera);
});

// 2. Obtener lista de alumnos permitidos (para el dropdown)
app.get('/api/alumnos', (req, res) => {
    // Devolver solo IDs y nombres, sin códigos
    const alumnosPublicos = Object.keys(ALUMNOS_PERMITIDOS).map(id => ({
        id: id,
        nombre: ALUMNOS_PERMITIDOS[id].nombre
    }));
    res.json(alumnosPublicos);
});

// 3. Añadir estudiante con validación
app.post('/api/estudiante',
    estudianteLimiter,
    [
        body('nombre').trim().notEmpty().withMessage('El nombre es requerido'),
        body('codigo').trim().notEmpty().withMessage('El código es requerido')
    ],
    (req, res) => {
        // Validar entrada
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            logger.warn(`Validación fallida al añadir estudiante: ${JSON.stringify(errors.array())}`);
            return res.status(400).json({
                success: false,
                message: 'Datos inválidos',
                errors: errors.array()
            });
        }

        const { nombre, codigo } = req.body;

        // Validar que el ID existe
        if (!ALUMNOS_PERMITIDOS[nombre]) {
            logger.warn(`Intento de registro con ID no válido: ${nombre}`);
            return res.status(401).json({
                success: false,
                message: 'Credenciales incorrectas'
            });
        }

        // Validar que el código coincide
        if (ALUMNOS_PERMITIDOS[nombre].codigo !== codigo) {
            logger.warn(`Código incorrecto para el alumno ID: ${nombre}`);
            return res.status(401).json({
                success: false,
                message: 'Credenciales incorrectas'
            });
        }

        const nombreReal = ALUMNOS_PERMITIDOS[nombre].nombre;

        // Verificar si el estudiante ya está en la lista
        const yaEnLista = listaEspera.some(estudiante => estudiante.nombre === nombreReal);
        if (yaEnLista) {
            logger.info(`Estudiante ya en lista: ${nombreReal}`);
            return res.status(409).json({
                success: false,
                message: 'Ya estás en la lista de espera'
            });
        }

        const estudiante = {
            id: Date.now(),
            nombre: nombreReal,
            timestamp: Date.now() // Ahora guardamos timestamp en lugar de string
        };

        listaEspera.push(estudiante);
        guardarListaEspera(); // Persistir cambios

        logger.info(`Estudiante añadido: ${nombreReal}`);
        res.json({
            success: true,
            message: 'Añadido a la lista correctamente',
            lista: listaEspera
        });
    }
);

// 4. Validar profesor y generar token único
app.post('/api/login',
    loginLimiter,
    [
        body('password').notEmpty().withMessage('La contraseña es requerida')
    ],
    (req, res) => {
        // Validar entrada
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'Contraseña requerida'
            });
        }

        const { password } = req.body;

        if (password === PROFESOR_PASSWORD) {
            // Generar token único con UUID
            const token = uuidv4();
            profesorTokens.set(token, Date.now());

            logger.info(`Login exitoso desde IP: ${req.ip} - Token: ${token.substring(0, 8)}...`);
            res.json({
                success: true,
                token: token,
                message: 'Login exitoso'
            });
        } else {
            logger.warn(`Intento de login fallido desde IP: ${req.ip}`);
            res.status(401).json({
                success: false,
                message: 'Contraseña incorrecta'
            });
        }
    }
);

// 5. Cerrar sesión (invalidar token)
app.post('/api/logout', (req, res) => {
    const { authorization } = req.headers;

    if (authorization && authorization.startsWith('Bearer ')) {
        const token = authorization.substring(7);
        if (profesorTokens.has(token)) {
            profesorTokens.delete(token);
            logger.info(`Sesión cerrada - Token: ${token.substring(0, 8)}...`);
            return res.json({ success: true, message: 'Sesión cerrada' });
        }
    }

    res.status(401).json({ success: false, message: 'Token inválido' });
});

// 6. Atender estudiante (requiere autenticación)
app.delete('/api/estudiante/:id',
    [
        param('id').isNumeric().withMessage('ID debe ser numérico')
    ],
    (req, res) => {
        // Validar parámetros
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({
                success: false,
                message: 'ID inválido'
            });
        }

        const { authorization } = req.headers;

        // Verificar token
        if (!authorization || !authorization.startsWith('Bearer ')) {
            logger.warn(`Intento de eliminar estudiante sin token`);
            return res.status(401).json({
                success: false,
                message: 'No autorizado'
            });
        }

        const token = authorization.substring(7);

        if (!profesorTokens.has(token)) {
            logger.warn(`Intento de eliminar estudiante con token inválido: ${token.substring(0, 8)}...`);
            return res.status(401).json({
                success: false,
                message: 'Token inválido o expirado'
            });
        }

        const id = parseInt(req.params.id);
        const estudianteEliminado = listaEspera.find(e => e.id === id);

        listaEspera = listaEspera.filter(estudiante => estudiante.id !== id);
        guardarListaEspera(); // Persistir cambios

        if (estudianteEliminado) {
            logger.info(`Estudiante atendido y eliminado: ${estudianteEliminado.nombre}`);
        }

        res.json({
            success: true,
            message: 'Estudiante atendido',
            lista: listaEspera
        });
    }
);

// 7. Limpiar toda la lista (requiere autenticación)
app.delete('/api/lista',
    (req, res) => {
        const { authorization } = req.headers;

        // Verificar token
        if (!authorization || !authorization.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'No autorizado'
            });
        }

        const token = authorization.substring(7);

        if (!profesorTokens.has(token)) {
            return res.status(401).json({
                success: false,
                message: 'Token inválido o expirado'
            });
        }

        listaEspera = [];
        guardarListaEspera();

        logger.info('Lista de espera limpiada por el profesor');
        res.json({
            success: true,
            message: 'Lista limpiada',
            lista: []
        });
    }
);

// Ruta para servir el index.html
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Manejador de errores global
app.use((err, req, res, next) => {
    logger.error(`Error no manejado: ${err.message}`, { error: err.stack });
    res.status(500).json({
        success: false,
        message: 'Error interno del servidor'
    });
});

// Manejador de rutas no encontradas
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Ruta no encontrada'
    });
});

// Iniciar servidor
app.listen(PORT, () => {
    logger.info(`Servidor corriendo en http://localhost:${PORT}`);
    logger.info(`CORS configurado para: ${ALLOWED_ORIGINS}`);
    logger.info(`Archivo de datos: ${DATA_FILE}`);
});

// Manejo de cierre graceful
process.on('SIGTERM', () => {
    logger.info('SIGTERM recibido. Guardando datos y cerrando...');
    guardarListaEspera();
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('SIGINT recibido. Guardando datos y cerrando...');
    guardarListaEspera();
    process.exit(0);
});
