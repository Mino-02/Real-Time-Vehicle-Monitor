# Ejecución local

## Requisitos

Para ejecutar el proyecto necesitas:

- Node.js 20 o superior
- npm
- una cuenta válida en una instancia de Traccar
- conexión a Internet para consultar Traccar y cargar la cartografía del mapa

---

## 1. Clonar el repositorio

```bash
git clone https://github.com/Mino-02/Real-Time-Vehicle-Monitor
cd Real-Time-Vehicle-Monitor
```

---

## 2. Instalar dependencias

```bash
npm install
```

---

## 3. Configurar las variables de entorno

Crea un archivo:

```text
.env.local
```

en la raíz del proyecto.

Agrega:

```env
TRACCAR_BASE_URL=https://demo4.traccar.org
```

### `TRACCAR_BASE_URL`

Define la instancia de Traccar utilizada por la aplicación.

Ejemplo:

```env
TRACCAR_BASE_URL=https://demo4.traccar.org
```

También puede utilizarse otra instancia compatible:

```env
TRACCAR_BASE_URL=https://mi-servidor-traccar.example.com
```

---

## 4. Ejecutar en desarrollo

```bash
npm run dev
```

La aplicación estará disponible en:

```text
http://localhost:3000
```

Abre esa dirección en el navegador e inicia sesión utilizando una cuenta válida de la instancia de Traccar configurada.

---

## 5. Ejecutar como build de producción

Genera la aplicación:

```bash
npm run build
```

Después inicia el servidor:

```bash
npm run start
```

La aplicación estará disponible por defecto en:

```text
http://localhost:3000
```

---

# Conexión con Traccar

La aplicación utiliza Next.js como una pequeña capa **Backend for Frontend (BFF)** entre el navegador y Traccar.

```text
Browser
   │
   │ API interna de Next.js
   ▼
Next.js
   │
   │ API REST de Traccar
   ▼
Traccar
```

Esto permite mantener la sesión de Traccar en el servidor y normalizar las respuestas antes de enviarlas a la interfaz.

---

## Endpoints de Traccar utilizados

### Autenticación

```http
POST /api/session
```

Se utiliza para autenticar al usuario y obtener una sesión válida de Traccar.

Flujo:

```text
POST /api/auth/login
        ↓
Next.js
        ↓
POST {TRACCAR_BASE_URL}/api/session
        ↓
Traccar
```

El identificador de sesión devuelto por Traccar se almacena mediante una cookie `HttpOnly`.

---

### Validación de sesión

```http
GET /api/session
```

Se utiliza al acceder al monitor para comprobar que la sesión continúa siendo válida.

---

### Cierre de sesión

```http
DELETE /api/session
```

Se utiliza para finalizar la sesión remota de Traccar.

Desde el navegador la acción se realiza mediante:

```http
POST /api/auth/logout
```

Next.js se encarga posteriormente de ejecutar el `DELETE` correspondiente contra Traccar.

---

### Dispositivos

```http
GET /api/devices
```

Se utiliza para obtener los vehículos disponibles para el usuario autenticado.

Desde el navegador:

```http
GET /api/devices
```

La coincidencia de rutas es intencional: el navegador consulta el Route Handler de Next.js y este realiza la petición correspondiente a la instancia de Traccar configurada.

La respuesta se normaliza antes de llegar al cliente y contiene únicamente la información necesaria para el monitor.

---

### Posiciones

```http
GET /api/positions
```

Se utiliza para obtener la posición más reciente del vehículo seleccionado.

El navegador consulta:

```http
GET /api/positions?deviceId=<DEVICE_ID>
```

Next.js realiza la consulta correspondiente contra Traccar y devuelve una representación normalizada de la posición.

La posición incluye información utilizada por la interfaz como:

- latitud;
- longitud;
- velocidad;
- rumbo (`course`);
- fecha de actualización;
- batería;
- movimiento;
- encendido;
- precisión GPS.

---

## Resumen del flujo

```text
1. Login
   Browser
      ↓
   POST /api/auth/login
      ↓
   POST Traccar /api/session


2. Dispositivos
   Browser
      ↓
   GET /api/devices
      ↓
   GET Traccar /api/devices


3. Posición seleccionada
   Browser
      ↓
   GET /api/positions?deviceId=123
      ↓
   GET Traccar /api/positions


4. Logout
   Browser
      ↓
   POST /api/auth/logout
      ↓
   DELETE Traccar /api/session
```

---

# Datos de demostración opcionales

Traccar no necesariamente tendrá vehículos asociados a una cuenta nueva.

Para facilitar las pruebas, el repositorio incluye un simulador opcional que puede crear varios dispositivos y enviar telemetría mediante el protocolo OsmAnd.

El simulador **no es necesario para ejecutar la aplicación**. Solo sirve para generar datos durante desarrollo y demostración.

Crea:

```text
.env.simulator
```

con:

```env
TRACCAR_API_URL=https://demo4.traccar.org/api/
TRACCAR_TRACKER_URL=http://demo4.traccar.org:5055/

TRACCAR_EMAIL=
TRACCAR_PASSWORD=

SIMULATOR_PREFIX=simon-demo
SIMULATOR_INTERVAL_MS=8000
```

Ejecuta:

```bash
npm run simulate:fleet
```

## Variables del simulador

| Variable                | Descripción                                                   |
| ----------------------- | ------------------------------------------------------------- |
| `TRACCAR_API_URL`       | URL de la API utilizada para crear los dispositivos de prueba |
| `TRACCAR_TRACKER_URL`   | Endpoint OsmAnd utilizado para enviar telemetría              |
| `TRACCAR_EMAIL`         | Usuario de Traccar utilizado exclusivamente por el script     |
| `TRACCAR_PASSWORD`      | Contraseña utilizada exclusivamente por el script             |
| `SIMULATOR_PREFIX`      | Prefijo para generar identificadores únicos                   |
| `SIMULATOR_INTERVAL_MS` | Intervalo entre posiciones simuladas                          |

