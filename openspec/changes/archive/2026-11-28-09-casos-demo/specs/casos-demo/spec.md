## Purpose
Tener datos de ejemplo y casos de demostración reproducibles para presentar la app (un caso realista y uno optimista), y que la demo funcione sin depender de servicios externos.

## ADDED Requirements

### Requirement: Caso de demo por URL
La página SHALL leer el parámetro `?demo=` y arrancar con el campo y el acopio del caso elegido: `realista` (por defecto) u `optimista`. Un valor desconocido MUST tratarse como `realista`. La app normal no usa el parámetro.

#### Scenario: Caso optimista
- **WHEN** se abre `/?demo=optimista`
- **THEN** el campo inicial es "Campo Los Aromos (ejemplo)" y el destino, la Terminal portuaria San Lorenzo

#### Scenario: Valor desconocido
- **WHEN** se abre `/?demo=otro`
- **THEN** la app arranca con el caso realista, "Campo La Esperanza (ejemplo)"

### Requirement: Resultados esperados de los casos
En el escenario "Tormenta de agosto", el caso realista SHALL mostrar que no se llega sin barro (5,8 km de barro en la normal y 2,8 km en la de menos barro), y el caso optimista, una alternativa sin barro (de 56 min con 5,2 km de barro a 61 min sin barro).

#### Scenario: Optimista en la tormenta
- **WHEN** se abre `/?demo=optimista` y se elige "Tormenta de agosto"
- **THEN** se ve "Se llega, con desvío", con una alternativa sin barro

### Requirement: Datos de ejemplo
Acopios, cargas y el viaje de vuelta SHALL estar en `data/demo.ts`: ocho destinos (tres terminales portuarias y cinco acopios), un viaje desde la Terminal portuaria San Lorenzo a una base en San Jerónimo Sud, y 14 cargas con productor, origen, destino, toneladas, tipo (insumo o grano), detalle, hora límite y tarifa. Todos los nombres MUST ser genéricos o llevar "(ejemplo)", y las tarifas no son de mercado.

#### Scenario: Cargas del flete
- **WHEN** se abre "Flete de vuelta"
- **THEN** se listan las 14 cargas de ejemplo

### Requirement: Respaldo grabado de la demo
`pnpm congelar` SHALL grabar en `data/valhalla-congelado.json` todas las respuestas de Valhalla de los dos casos de demo, para cada escenario y cada acopio, y del flete, para que la demo funcione aunque FOSSGIS esté lento o caído.

#### Scenario: Regrabar después de cambiar la red
- **WHEN** se regenera `public/caminos.geojson` y se corre `pnpm congelar`
- **THEN** el respaldo queda con las respuestas de las rutas nuevas
