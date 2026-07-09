const express = require('express');
const fs = require('fs').promises;
const cors = require('cors');

const app = express();
const PORT = 3000;

// Middlewares
app.use(cors());
app.use(express.json());

// Middleware para restringir los métodos permitidos (Punto 1)
app.use((req, res, next) => {
    // NOTA: 'OPTIONS' se incluye porque los navegadores lo requieren para CORS antes de un POST o DELETE
    const allowedMethods = ['GET', 'POST', 'DELETE', 'OPTIONS']; 
    if (!allowedMethods.includes(req.method)) {
        return res.status(405).json({ error: "Método no permitido. Solo se acepta GET, POST y DELETE." });
    }
    next();
});

// ==========================================
// 1a. GET: Obtener catálogo (non-blocking)
// ==========================================
app.get('/api/catalogo', async (req, res) => {
    const { tipo } = req.query; 

    if (!tipo || (tipo !== 'peliculas' && tipo !== 'series')) {
        return res.status(400).json({ error: "Debes especificar un tipo válido: ?tipo=peliculas o ?tipo=series" });
    }

    const archivo = tipo === 'peliculas' ? 'data/peliculas.txt' : 'data/series.txt';

    try {
        const data = await fs.readFile(archivo, 'utf-8');
        const lineas = data.split('\n').filter(linea => linea.trim() !== '');
        
        const resultado = lineas.map(linea => {
            const partes = linea.split(',').map(item => item.trim());
            if (tipo === 'peliculas') {
                return { nombre: partes[0], director: partes[1], anio: partes[2] };
            } else {
                return { nombre: partes[0], anio: partes[1], temporadas: partes[2] };
            }
        });

        res.json(resultado);
    } catch (error) {
        console.error("Error al leer el archivo:", error);
        res.status(500).json({ error: "Error interno al leer los datos." });
    }
});

// ==========================================
// 1b. POST: Insertar nueva película o serie
// ==========================================
app.post('/api/catalogo', async (req, res) => {
    const { tipo, nombre, director, anio, temporadas } = req.body;

    if (!tipo || (tipo !== 'peliculas' && tipo !== 'series')) {
        return res.status(400).json({ error: "El JSON debe incluir el campo tipo: 'peliculas' o 'series'" });
    }
    if (!nombre) {
        return res.status(400).json({ error: "El campo 'nombre' es obligatorio." });
    }

    const archivo = tipo === 'peliculas' ? 'data/peliculas.txt' : 'data/series.txt';
    let nuevaLinea = '';

    if (tipo === 'peliculas') {
        nuevaLinea = `${nombre}, ${director || 'Desconocido'}, ${anio || 'Desconocido'}`;
    } else {
        nuevaLinea = `${nombre}, ${anio || 'Desconocido'}, ${temporadas || 'Desconocido'}`;
    }

    try {
        // Agregamos un salto de línea antes de la nueva inserción
        await fs.appendFile(archivo, `\n${nuevaLinea}`);
        res.status(201).json({ mensaje: "Registro agregado exitosamente", data: nuevaLinea });
    } catch (error) {
        console.error("Error al guardar:", error);
        res.status(500).json({ error: "Error interno al guardar el registro." });
    }
});

// ==========================================
// 1c. DELETE: Eliminar por nombre 
// ==========================================
app.delete('/api/catalogo/:nombre', async (req, res) => {
    const { nombre } = req.params;
    const { tipo } = req.query; // Pasamos el tipo por query para saber qué archivo modificar

    if (!tipo || (tipo !== 'peliculas' && tipo !== 'series')) {
        return res.status(400).json({ error: "Debes especificar el tipo en la URL: ?tipo=peliculas o ?tipo=series" });
    }

    const archivo = tipo === 'peliculas' ? 'data/peliculas.txt' : 'data/series.txt';

    try {
        const data = await fs.readFile(archivo, 'utf-8');
        const lineas = data.split('\n').filter(linea => linea.trim() !== '');
        
        // Mantenemos todas las líneas cuyo nombre sea DIFERENTE al que queremos borrar
        const lineasRestantes = lineas.filter(linea => {
            const nombreItem = linea.split(',')[0].trim().toLowerCase();
            return nombreItem !== nombre.toLowerCase();
        });

        // Si el largo de los arreglos es igual, significa que no borró nada
        if (lineas.length === lineasRestantes.length) {
            return res.status(404).json({ error: `No se encontró '${nombre}' en el archivo.` });
        }

        // Reescribimos el archivo con las líneas que quedaron
        await fs.writeFile(archivo, lineasRestantes.join('\n'));
        res.json({ mensaje: `El registro '${nombre}' fue eliminado correctamente.` });

    } catch (error) {
        console.error("Error al eliminar:", error);
        res.status(500).json({ error: "Error interno al procesar la eliminación." });
    }
});

// Iniciar el servidor
app.listen(PORT, () => {
    console.log(`Servidor de catálogo corriendo en http://localhost:${PORT}`);
});
