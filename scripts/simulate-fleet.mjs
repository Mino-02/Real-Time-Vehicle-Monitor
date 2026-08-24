const {
  TRACCAR_API_URL = "https://demo4.traccar.org/api/",
  TRACCAR_TRACKER_URL = "http://demo4.traccar.org:5055/",
  TRACCAR_EMAIL,
  TRACCAR_PASSWORD,
  SIMULATOR_PREFIX = "simon-fleet-demo",
  SIMULATOR_INTERVAL_MS = "8000",
} = process.env;

if (!TRACCAR_EMAIL || !TRACCAR_PASSWORD) {
  console.error(
    "Faltan TRACCAR_EMAIL o TRACCAR_PASSWORD en el archivo de entorno.",
  );

  process.exit(1);
}

if (!/^[a-zA-Z0-9_-]+$/.test(SIMULATOR_PREFIX)) {
  console.error(
    "SIMULATOR_PREFIX solo puede contener letras, números, guiones y guiones bajos.",
  );

  process.exit(1);
}

const intervalMs = Number(SIMULATOR_INTERVAL_MS);

if (!Number.isFinite(intervalMs) || intervalMs < 3000) {
  console.error(
    "SIMULATOR_INTERVAL_MS debe ser un número igual o superior a 3000.",
  );

  process.exit(1);
}

function normalizeBaseUrl(value) {
  const url = new URL(value);

  if (!url.pathname.endsWith("/")) {
    url.pathname += "/";
  }

  return url;
}

const apiBaseUrl = normalizeBaseUrl(TRACCAR_API_URL);

const trackerBaseUrl = normalizeBaseUrl(TRACCAR_TRACKER_URL);

const authorizationHeader = `Basic ${Buffer.from(
  `${TRACCAR_EMAIL}:${TRACCAR_PASSWORD}`,
).toString("base64")}`;

/*
 * Ruta de ejemplo en Bogotá.
 *
 * Puedes reemplazar estas coordenadas por una ruta
 * correspondiente a la ciudad donde quieras presentar
 * la demostración.
 */
const ROUTE = [
  {
    latitude: 4.64855,
    longitude: -74.10424,
  },
  {
    latitude: 4.64918,
    longitude: -74.10271,
  },
  {
    latitude: 4.65003,
    longitude: -74.10125,
  },
  {
    latitude: 4.65114,
    longitude: -74.09986,
  },
  {
    latitude: 4.65237,
    longitude: -74.09868,
  },
  {
    latitude: 4.65373,
    longitude: -74.09774,
  },
  {
    latitude: 4.65508,
    longitude: -74.09711,
  },
  {
    latitude: 4.65637,
    longitude: -74.09689,
  },
  {
    latitude: 4.65754,
    longitude: -74.09719,
  },
  {
    latitude: 4.65855,
    longitude: -74.09791,
  },
  {
    latitude: 4.65928,
    longitude: -74.09903,
  },
  {
    latitude: 4.65959,
    longitude: -74.10042,
  },
  {
    latitude: 4.65938,
    longitude: -74.10191,
  },
  {
    latitude: 4.65865,
    longitude: -74.10321,
  },
  {
    latitude: 4.65755,
    longitude: -74.10413,
  },
  {
    latitude: 4.65618,
    longitude: -74.10459,
  },
  {
    latitude: 4.65472,
    longitude: -74.10461,
  },
  {
    latitude: 4.65335,
    longitude: -74.10434,
  },
  {
    latitude: 4.65208,
    longitude: -74.10402,
  },
  {
    latitude: 4.65079,
    longitude: -74.10391,
  },
];

const vehicleDefinitions = [
  {
    suffix: "101",
    name: "Unidad 101",
    mode: "moving",
    routeOffset: 0,
  },
  {
    suffix: "102",
    name: "Unidad 102",
    mode: "moving",
    routeOffset: 3,
  },
  {
    suffix: "103",
    name: "Unidad 103",
    mode: "moving",
    routeOffset: 6,
  },
  {
    suffix: "104",
    name: "Unidad 104",
    mode: "moving",
    routeOffset: 9,
  },
  {
    suffix: "105",
    name: "Unidad 105",
    mode: "moving",
    routeOffset: 12,
  },
  {
    suffix: "106",
    name: "Unidad 106 · Detenida",
    mode: "stopped",
    routeOffset: 15,
  },
  {
    suffix: "107",
    name: "Unidad 107 · Señal interrumpida",
    mode: "stale",
    routeOffset: 17,
  },
  {
    suffix: "108",
    name: "Unidad 108 · Sin datos",
    mode: "silent",
    routeOffset: 19,
  },
].map((vehicle, index) => ({
  ...vehicle,

  uniqueId: `${SIMULATOR_PREFIX}-${vehicle.suffix}`,

  /*
   * Pequeña separación para que varios marcadores
   * no ocupen exactamente el mismo punto.
   */
  latitudeOffset: index * 0.000025,
  longitudeOffset: index * 0.000018,
}));

async function apiRequest(path, options = {}) {
  const requestUrl = new URL(path.replace(/^\/+/, ""), apiBaseUrl);

  const headers = new Headers(options.headers);

  headers.set("Authorization", authorizationHeader);

  headers.set("Accept", "application/json");

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(requestUrl, {
    ...options,
    headers,
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const responseText = await response.text();

    throw new Error(
      `${options.method ?? "GET"} ${requestUrl.pathname} respondió ${response.status}: ${responseText}`,
    );
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

async function createMissingDevices() {
  console.log("Consultando dispositivos existentes…");

  const existingDevices = await apiRequest("devices");

  const devicesByUniqueId = new Map(
    existingDevices.map((device) => [device.uniqueId, device]),
  );

  const resultingDevices = [];

  for (const definition of vehicleDefinitions) {
    const existingDevice = devicesByUniqueId.get(definition.uniqueId);

    if (existingDevice) {
      console.log(`Existe: ${definition.name} (${definition.uniqueId})`);

      resultingDevices.push({
        ...definition,
        traccarDevice: existingDevice,
      });

      continue;
    }

    console.log(`Creando: ${definition.name} (${definition.uniqueId})`);

    const createdDevice = await apiRequest("devices", {
      method: "POST",

      body: JSON.stringify({
        name: definition.name,
        uniqueId: definition.uniqueId,
        model: "Simulador OsmAnd",
        category: "car",
        disabled: false,

        attributes: {
          simulated: true,
          simulationMode: definition.mode,
        },
      }),
    });

    resultingDevices.push({
      ...definition,
      traccarDevice: createdDevice,
    });
  }

  return resultingDevices;
}

function degreesToRadians(degrees) {
  return (degrees * Math.PI) / 180;
}

function radiansToDegrees(radians) {
  return (radians * 180) / Math.PI;
}

function calculateBearing(origin, destination) {
  const originLatitude = degreesToRadians(origin.latitude);

  const destinationLatitude = degreesToRadians(destination.latitude);

  const longitudeDifference = degreesToRadians(
    destination.longitude - origin.longitude,
  );

  const y = Math.sin(longitudeDifference) * Math.cos(destinationLatitude);

  const x =
    Math.cos(originLatitude) * Math.sin(destinationLatitude) -
    Math.sin(originLatitude) *
      Math.cos(destinationLatitude) *
      Math.cos(longitudeDifference);

  return (radiansToDegrees(Math.atan2(y, x)) + 360) % 360;
}

function getVehiclePosition(vehicle, tick) {
  if (vehicle.mode === "stopped") {
    const point = ROUTE[vehicle.routeOffset];

    return {
      latitude: point.latitude + vehicle.latitudeOffset,

      longitude: point.longitude + vehicle.longitudeOffset,

      speed: 0,
      bearing: 0,
      motion: false,
    };
  }

  const currentIndex = (vehicle.routeOffset + tick) % ROUTE.length;

  const nextIndex = (currentIndex + 1) % ROUTE.length;

  const currentPoint = ROUTE[currentIndex];

  const nextPoint = ROUTE[nextIndex];

  const speed = 13 + ((tick + vehicle.routeOffset) % 10);

  return {
    latitude: currentPoint.latitude + vehicle.latitudeOffset,

    longitude: currentPoint.longitude + vehicle.longitudeOffset,

    /*
     * OsmAnd utiliza nudos por defecto.
     * El frontend podrá convertirlos
     * posteriormente a km/h.
     */
    speed,

    bearing: calculateBearing(currentPoint, nextPoint),

    motion: true,
  };
}

async function sendPosition(vehicle, tick) {
  const position = getVehiclePosition(vehicle, tick);

  const trackerUrl = new URL(trackerBaseUrl);

  const battery = Math.max(24, 96 - ((tick + vehicle.routeOffset) % 72));

  /*
   * Se utiliza Unix timestamp en segundos
   * para eliminar cualquier ambigüedad
   * en el procesamiento de la fecha por
   * parte del protocolo OsmAnd.
   */
  const timestampSeconds = Math.floor(Date.now() / 1000);

  const sentAt = new Date(timestampSeconds * 1000).toISOString();

  trackerUrl.searchParams.set("id", vehicle.uniqueId);

  trackerUrl.searchParams.set("valid", "true");

  trackerUrl.searchParams.set("timestamp", String(timestampSeconds));

  trackerUrl.searchParams.set("lat", String(position.latitude));

  trackerUrl.searchParams.set("lon", String(position.longitude));

  trackerUrl.searchParams.set("speed", String(position.speed));

  trackerUrl.searchParams.set("bearing", String(Math.round(position.bearing)));

  trackerUrl.searchParams.set("altitude", "2600");

  trackerUrl.searchParams.set("accuracy", "6");

  trackerUrl.searchParams.set("batt", String(battery));

  /*
   * Parámetros adicionales almacenados
   * como atributos de la posición.
   */
  trackerUrl.searchParams.set("motion", String(position.motion));

  trackerUrl.searchParams.set("ignition", "true");

  const response = await fetch(trackerUrl, {
    method: "GET",
    signal: AbortSignal.timeout(8_000),
  });

  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(
      `Posición rechazada para ${vehicle.name}: ${response.status} ${responseText}`,
    );
  }

  return {
    position,
    sentAt,
    trackerStatus: response.status,
    trackerResponse: responseText.trim(),
  };
}

/*
 * Comprueba que Traccar no solo haya respondido
 * HTTP 200 al envío, sino que realmente haya
 * almacenado una posición reciente para el vehículo.
 *
 * Se utiliza únicamente como diagnóstico mientras
 * se valida el simulador.
 */
async function verifyLatestPosition(vehicle, sentAt) {
  const positions = await apiRequest("positions");

  if (!Array.isArray(positions)) {
    console.warn(
      `[verificación] ${vehicle.name}: la API no devolvió una lista de posiciones`,
    );

    return false;
  }

  const latestPosition = positions.find(
    (position) => position.deviceId === vehicle.traccarDevice.id,
  );

  if (!latestPosition) {
    console.warn(
      `[verificación] ${vehicle.name}: Traccar no devuelve una posición`,
    );

    return false;
  }

  const fixTime =
    latestPosition.fixTime ??
    latestPosition.deviceTime ??
    latestPosition.serverTime ??
    null;

  const fixTimestamp = fixTime ? new Date(fixTime).getTime() : Number.NaN;

  const ageMs = Date.now() - fixTimestamp;

  /*
   * Consideramos reciente una posición
   * almacenada hace menos de 60 segundos.
   */
  const isFresh = Number.isFinite(fixTimestamp) && ageMs >= 0 && ageMs < 60_000;

  console.log(
    [
      `[verificación] ${vehicle.name}`,
      `deviceId=${vehicle.traccarDevice.id}`,
      `positionId=${latestPosition.id}`,
      `fixTime=${fixTime ?? "sin fecha"}`,
      `enviado=${sentAt}`,
      isFresh ? "OK" : "NO ACTUALIZADA",
    ].join(" · "),
  );

  return isFresh;
}

async function runSimulationTick(vehicles, tick) {
  const activeVehicles = vehicles.filter(
    (vehicle) => vehicle.mode === "moving" || vehicle.mode === "stopped",
  );

  const results = await Promise.allSettled(
    activeVehicles.map(async (vehicle) => {
      const result = await sendPosition(vehicle, tick);

      return {
        vehicle,
        ...result,
      };
    }),
  );

  const successfulResults = results.filter(
    (result) => result.status === "fulfilled",
  );

  const failedResults = results.filter(
    (result) => result.status === "rejected",
  );

  const timestamp = new Intl.DateTimeFormat("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date());

  console.log(
    `[${timestamp}] ${successfulResults.length}/${activeVehicles.length} posiciones enviadas`,
  );

  for (const failedResult of failedResults) {
    console.error(failedResult.reason);
  }

  /*
   * Cada cinco ciclos verificamos un vehículo
   * activo contra la API REST de Traccar.
   *
   * Con un intervalo de 8 segundos esto ocurre
   * aproximadamente cada 40 segundos.
   */
  if (tick % 5 === 0 && successfulResults.length > 0) {
    const firstSuccessful = successfulResults[0];

    if (firstSuccessful.status === "fulfilled") {
      const { vehicle, sentAt } = firstSuccessful.value;

      try {
        /*
         * Pequeña espera para evitar consultar
         * inmediatamente después del envío.
         */
        await new Promise((resolve) => setTimeout(resolve, 500));

        await verifyLatestPosition(vehicle, sentAt);
      } catch (error) {
        console.error(
          `[verificación] No se pudo comprobar ${vehicle.name}:`,
          error,
        );
      }
    }
  }
}

async function main() {
  console.log(`API: ${apiBaseUrl.origin}${apiBaseUrl.pathname}`);

  console.log(`Telemetría: ${trackerBaseUrl.origin}${trackerBaseUrl.pathname}`);

  console.log(`Prefijo: ${SIMULATOR_PREFIX}`);

  const vehicles = await createMissingDevices();

  /*
   * La unidad stale recibe una posición
   * inicial, pero no vuelve a actualizarse.
   */
  const staleVehicles = vehicles.filter((vehicle) => vehicle.mode === "stale");

  for (const vehicle of staleVehicles) {
    console.log(`Enviando posición inicial a ${vehicle.name}…`);

    await sendPosition(vehicle, 0);
  }

  /*
   * La unidad silent se crea, pero no recibe
   * ninguna posición.
   */
  const silentVehicles = vehicles.filter(
    (vehicle) => vehicle.mode === "silent",
  );

  for (const vehicle of silentVehicles) {
    console.log(`${vehicle.name} permanecerá sin telemetría.`);
  }

  let tick = 0;

  await runSimulationTick(vehicles, tick);

  const interval = setInterval(async () => {
    tick += 1;

    try {
      await runSimulationTick(vehicles, tick);
    } catch (error) {
      console.error("Falló un ciclo de simulación:", error);
    }
  }, intervalMs);

  function stopSimulation() {
    clearInterval(interval);

    console.log(
      "\nSimulación detenida. Los vehículos dejarán de reportar posiciones.",
    );

    process.exit(0);
  }

  process.on("SIGINT", stopSimulation);

  process.on("SIGTERM", stopSimulation);

  console.log(
    `Simulación activa cada ${intervalMs} ms. Presiona Ctrl + C para detenerla.`,
  );
}

main().catch((error) => {
  console.error("No fue posible iniciar la simulación:", error);

  process.exit(1);
});
