// Base de datos de palabras por categoría
const wordDatabase = {
    comida: [
        'Pizza', 'Hamburguesa', 'Sushi', 'Tacos', 'Pasta', 'Helado', 'Chocolate',
        'Café', 'Pan', 'Queso', 'Arroz', 'Pollo', 'Ensalada', 'Sopa', 'Galletas',
        'Banana', 'Manzana', 'Naranja', 'Fresa', 'Agua', 'Jugo', 'Refresco',
        'Lasaña', 'Ravioles', 'Huevo', 'Papas Fritas', 'Yogur', 'Miel', 'Torta',
        'Zanahoria', 'Tomate', 'Sandía'
    ],
    animales: [
        'Perro', 'Gato', 'León', 'Tigre', 'Elefante', 'Jirafa', 'Mono', 'Caballo',
        'Vaca', 'Cerdo', 'Oveja', 'Gallina', 'Pez', 'Tiburón', 'Ballena', 'Delfín',
        'Águila', 'Loro', 'Serpiente', 'Cocodrilo', 'Rana', 'Mariposa', 'Abeja',
        'Conejo', 'Oso', 'Lobo', 'Zorro', 'Pingüino', 'Tortuga', 'Murciélago',
        'Canguro', 'Hormiga', 'Pulpo'
    ],
    peliculas: [
        'Titanic', 'Avatar', 'Frozen', 'Toy Story', 'Matrix', 'Inception', 'Gladiador',
        'Avengers', 'Star Wars', 'Harry Potter', 'Jurassic Park', 'Batman', 'Spiderman',
        'Shrek', 'Coco', 'Up', 'Nemo', 'Cars', 'Ratatouille', 'Wall-E',
        'El Rey León', 'Rocky', 'Terminator', 'Volver al Futuro', 'El Padrino', 'Joker', 'Barbie',
        'Relatos Salvajes', 'Buscando a Dory', 'E.T.'
    ],
    deportes: [
        'Fútbol', 'Básquetbol', 'Tenis', 'Voleibol', 'Béisbol', 'Golf', 'Natación',
        'Ciclismo', 'Atletismo', 'Boxeo', 'Karate', 'Yoga', 'Surf', 'Esquí', 'Hockey',
        'Rugby', 'Ping Pong', 'Badminton', 'Escalada', 'Gimnasia',
        'Handball', 'Polo', 'Esgrima', 'Judo', 'Maratón', 'Skate', 'Remo',
        'Ajedrez', 'Paddle', 'Automovilismo'
    ],
    lugares: [
        'París', 'Nueva York', 'Tokio', 'Londres', 'Roma', 'Egipto', 'China', 'Brasil',
        'Australia', 'Playa', 'Montaña', 'Desierto', 'Selva', 'Ciudad', 'Pueblo',
        'Aeropuerto', 'Hospital', 'Escuela', 'Parque', 'Museo', 'Cine', 'Restaurante',
        'Supermercado', 'Biblioteca', 'Gimnasio', 'Estadio', 'Iglesia', 'Hotel', 'Zoológico',
        'Farmacia', 'Banco', 'Shopping'
    ],
    profesiones: [
        'Doctor', 'Maestro', 'Policía', 'Bombero', 'Chef', 'Piloto', 'Ingeniero',
        'Arquitecto', 'Dentista', 'Enfermero', 'Músico', 'Actor', 'Deportista', 'Pintor',
        'Escritor', 'Programador', 'Abogado', 'Científico', 'Veterinario', 'Fotógrafo',
        'Peluquero', 'Carpintero', 'Electricista', 'Plomero', 'Mozo', 'Periodista', 'Juez',
        'Panadero', 'Jardinero', 'Astronauta'
    ],
    objetos: [
        'Teléfono', 'Computadora', 'Reloj', 'Llave', 'Lápiz', 'Libro', 'Mesa', 'Silla',
        'Cama', 'Almohada', 'Espejo', 'Cepillo', 'Tijeras', 'Martillo', 'Linterna',
        'Paraguas', 'Mochila', 'Botella', 'Vaso', 'Plato', 'Cuchara', 'Tenedor',
        'Lámpara', 'Cuchillo', 'Escoba', 'Billetera', 'Anteojos', 'Encendedor', 'Candado',
        'Escalera', 'Ventilador', 'Heladera'
    ],
    vehiculos: [
        'Auto', 'Moto', 'Bicicleta', 'Camión', 'Autobús', 'Tren', 'Avión', 'Barco',
        'Submarino', 'Helicóptero', 'Cohete', 'Ambulancia', 'Taxi', 'Patrulla',
        'Camioneta', 'Scooter', 'Lancha', 'Yate', 'Tractor', 'Excavadora',
        'Subte', 'Monopatín', 'Globo Aerostático', 'Cuatriciclo', 'Velero', 'Crucero', 'Grúa',
        'Tranvía', 'Kayak', 'Carreta'
    ],
    festividades: [
        'Navidad', 'Año Nuevo', 'Pascua', 'Halloween', 'Cumpleaños', 'San Valentín',
        'Día del Padre', 'Día de la Madre', 'Independencia', 'Graduación', 'Boda',
        'Carnaval', 'Acción de Gracias', 'Día de Muertos',
        'Bautismo', 'Reyes Magos', 'Día del Niño', 'Día del Amigo', 'Aniversario', 'Despedida de Soltero', 'Baby Shower',
        'Oktoberfest', 'San Patricio', 'Día del Trabajador', 'Fiesta de Quince', 'Año Nuevo Chino', 'Día de la Primavera', 'Nochebuena'
    ],
    musica: [
        'Guitarra', 'Piano', 'Batería', 'Violín', 'Trompeta', 'Flauta', 'Saxofón',
        'Rock', 'Pop', 'Jazz', 'Reggae', 'Hip Hop', 'Salsa', 'Bachata', 'Tango',
        'Concierto', 'Disco', 'Canción', 'Banda', 'Cantante',
        'Tambor', 'Arpa', 'Acordeón', 'Bajo', 'Cumbia', 'Reggaetón', 'Ópera',
        'Karaoke', 'Micrófono', 'Orquesta'
    ],
    naturaleza: [
        'Árbol', 'Flor', 'Rosa', 'Sol', 'Luna', 'Estrella', 'Nube', 'Lluvia', 'Trueno',
        'Río', 'Lago', 'Mar', 'Océano', 'Montaña', 'Valle', 'Bosque', 'Pradera',
        'Volcán', 'Cascada', 'Arcoíris', 'Viento', 'Nieve',
        'Isla', 'Glaciar', 'Desierto', 'Terremoto', 'Tornado', 'Cueva', 'Arena',
        'Piedra', 'Hoja', 'Relámpago'
    ],
    tecnologia: [
        'Internet', 'WiFi', 'Email', 'Redes Sociales', 'Instagram', 'Facebook', 'YouTube',
        'Netflix', 'Spotify', 'Google', 'App', 'Software', 'Hardware', 'Mouse', 'Teclado',
        'Monitor', 'USB', 'Bluetooth', 'Tablet', 'Smartwatch', 'Videojuego', 'PlayStation',
        'WhatsApp', 'Impresora', 'Robot', 'Drone', 'Contraseña', 'Auriculares', 'Cámara',
        'Inteligencia Artificial', 'Batería', 'TikTok'
    ],
    argentina: [
        'Maradona', 'Messi', 'Gardel', 'Evita Perón', 'San Martín', 'Sarmiento', 'Borges',
        'Charly García', 'Soda Stereo', 'Fangio', 'Del Potro', 'Ginóbili', 'Batistuta',
        'Riquelme', 'Kempes', 'Mafalda', 'Les Luthiers', 'Mirtha Legrand', 'Susana Giménez',
        'Ricardo Darín', 'Fito Páez', 'Mercedes Sosa', 'Tango', 'Asado', 'Mate',
        'Obelisco', 'Iguazú', 'Glaciar Perito Moreno', 'Boca Juniors', 'River Plate',
        'Bandoneón', 'Gaucho', 'Colectivo', 'Truco', 'Dibu Martínez', 'Che Guevara', 'Lionel Scaloni',
        'Bariloche', 'La Bombonera', 'Casa Rosada'
    ],
    series: [
        'Los Simuladores', 'Casados con Hijos', 'Okupas', 'El Marginal', 'Stranger Things',
        'Breaking Bad', 'Game of Thrones', 'Friends', 'The Office', 'La Casa de Papel',
        'Narcos', 'Black Mirror', 'The Crown', 'Peaky Blinders', 'Squid Game',
        'The Mandalorian', 'Wednesday', 'The Last of Us', 'The Boys', 'Sex Education',
        'Los Simpson', 'Dr. House', 'Lost', 'Dark', 'El Chavo del 8', 'El Eternauta', 'Vikingos',
        'The Walking Dead', 'Merlina', 'División Palermo'
    ],
    videojuegos: [
        'FIFA', 'Fortnite', 'Minecraft', 'GTA', 'Call of Duty', 'League of Legends',
        'Counter Strike', 'Valorant', 'Among Us', 'Fall Guys', 'Rocket League', 'Overwatch',
        'The Last of Us', 'God of War', 'Zelda', 'Mario Bros', 'Pokemon', 'Roblox',
        'Free Fire', 'PUBG', 'Clash Royale', 'Candy Crush', 'Subway Surfers',
        'Tetris', 'Pac-Man', 'Sonic', 'Los Sims', 'Street Fighter', 'Mortal Kombat', 'Resident Evil',
        'Angry Birds', 'Gran Turismo', 'Age of Empires'
    ],
    marcasargentinas: [
        'Arcor', 'Quilmes', 'Fernet Branca', 'Havanna', 'Terma', 'Bagley', 'Milka Argentina',
        'La Serenísima', 'Marolio', 'Cindor', 'Sancor', 'Cachafaz', 'Tofi', 'Águila',
        'YPF', 'Aerolíneas Argentinas', 'Mercado Libre', 'Globant', 'Despegar', 'Farmacity',
        'Topper', 'Manaos', 'Paso de los Toros', 'Rapipago', 'Cunnington', 'Playadito', 'Taragüí',
        'Grido', 'Freddo', 'Musimundo'
    ],
    comidasargentinas: [
        'Asado', 'Empanadas', 'Milanesa', 'Choripán', 'Locro', 'Mate', 'Dulce de Leche',
        'Alfajor', 'Facturas', 'Pizza Argentina', 'Fugazzeta', 'Humita', 'Tamales', 'Provoleta',
        'Chimichurri', 'Bife de Chorizo', 'Medialunas', 'Panqueques', 'Pastelitos', 'Fernet con Cola',
        'Matambre', 'Morcilla', 'Carbonada', 'Vitel Toné', 'Chocotorta', 'Sorrentinos', 'Ñoquis',
        'Torta Frita', 'Rogel', 'Revuelto Gramajo'
    ],
    provincias: [
        'Buenos Aires', 'Córdoba', 'Santa Fe', 'Mendoza', 'Tucumán', 'Entre Ríos', 'Salta',
        'Chaco', 'Corrientes', 'Misiones', 'Santiago del Estero', 'San Juan', 'Jujuy',
        'Río Negro', 'Neuquén', 'Formosa', 'Chubut', 'San Luis', 'Catamarca', 'La Rioja',
        'La Pampa', 'Santa Cruz', 'Tierra del Fuego'
    ]
};
