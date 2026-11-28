## Purpose
Presentar en una sola pantalla, en celular y en escritorio, el mapa de transitabilidad, el selector de escenario y las dos herramientas (ruta al acopio y flete de vuelta), con estados de carga claros mientras se calcula.

## Requirements

### Requirement: Mapa de transitabilidad
El mapa SHALL usar el estilo Positron de OpenFreeMap centrado en el departamento San Lorenzo, y dibujar los caminos pavimentados en un color neutro y los de tierra y ripio en verde, amarillo o rojo según su estado, con un grosor que crece con el zoom. MUST dibujar además la ruta normal, la alternativa (con borde), el recorrido del flete, los pins (con halo, rojo si es `cortado` y amarillo si es `barro`) y los marcadores de campo, acopio y A/O/D/B.

#### Scenario: Primer ingreso
- **WHEN** se abre la app
- **THEN** se descarga `public/caminos.geojson` y los caminos se pintan con los estados del escenario "Hoy"

### Requirement: Selector de escenario
La barra superior SHALL mostrar los tres escenarios (Hoy, en vivo; Tormenta de agosto, 20/08/2025; Lluvia de mayo, 19/05/2025) como un grupo de radio, con la descripción del escenario como tooltip. El panel MUST mostrar la lluvia de los tres días y el índice en el centro del departamento, o "Sin datos de lluvia de hoy: se muestra seco".

#### Scenario: Cambiar de escenario
- **WHEN** el usuario elige "Lluvia de mayo"
- **THEN** el mapa, el resumen de km y la ruta o el flete de la pestaña abierta se recalculan para ese escenario

### Requirement: Pestañas de herramientas
El panel SHALL tener dos pestañas, "Ruta al acopio" y "Flete de vuelta". Solo MUST calcularse lo de la pestaña abierta.

#### Scenario: Pestaña de ruta
- **WHEN** está abierta "Ruta al acopio"
- **THEN** no se pide `/api/flete`

### Requirement: Elegir campo y acopio
En "Ruta al acopio", el usuario SHALL poder cambiar el campo de origen con "Cambiar" y un toque en el mapa (que lo nombra "Campo elegido en el mapa"), y elegir el destino de una lista de acopios y terminales portuarias. Cada cambio MUST recalcular la ruta.

#### Scenario: Mover el campo
- **WHEN** el usuario toca "Cambiar" y después un punto del mapa
- **THEN** el campo se mueve ahí, la app vuelve al modo normal y se pide una ruta nueva

### Requirement: Recalcular sin bloquear
Al cambiar el campo, el acopio, el escenario o los pins, el navegador SHALL cancelar el pedido anterior y hacer uno nuevo. Los controles MUST seguir habilitados mientras se calcula.

#### Scenario: Cambios seguidos
- **WHEN** el usuario cambia de acopio dos veces seguidas
- **THEN** el primer pedido se cancela y solo se muestra el resultado del segundo

### Requirement: Estado de carga
Mientras se calcula, la tarjeta del resultado SHALL reemplazarse por una tarjeta de "calculando", con un indicador animado ("Buscando la ruta con menos barro…" o "Calculando los desvíos de cada carga…"), y el mapa MUST oscurecerse con un velo, sin oscurecer los paneles. Las rutas dibujadas se atenúan y una píldora dice "Calculando ruta…" o "Calculando desvíos…". Con `prefers-reduced-motion`, las animaciones se desactivan.

#### Scenario: Calculando una ruta
- **WHEN** hay un pedido de ruta en curso
- **THEN** se ve la tarjeta de "calculando", el velo sobre el mapa y la píldora, y la tarjeta anterior no se muestra

### Requirement: Errores con reintento
Si falla el pedido de ruta o de flete, la interfaz SHALL mostrar "No pudimos calcular la ruta" o "No pudimos calcular el flete" con el detalle y un botón "Reintentar". El error MUST tener prioridad sobre el estado "sin resultado", para que un primer pedido fallido no quede cargando para siempre.

#### Scenario: Primer pedido fallido
- **WHEN** el primer `POST /api/ruta` responde con error
- **THEN** se muestra el error con "Reintentar", no la tarjeta de "calculando"

### Requirement: Encuadre automático
Cuando llega una ruta nueva o se elige el recorrido de una carga, el mapa SHALL encuadrarla (con zoom máximo 13 y una animación de 700 ms), una sola vez por resultado.

#### Scenario: Aparece una alternativa
- **WHEN** el resultado incluye una alternativa
- **THEN** el mapa encuadra las dos rutas

### Requirement: Mostrar los cortes del ruteo
La casilla "Mostrar dónde se corta el ruteo" SHALL dibujar los cortes usados por la ruta o el flete como círculos blancos con borde rojo, desde el zoom 11.

#### Scenario: Activar la casilla
- **WHEN** el usuario activa la casilla con una alternativa en pantalla
- **THEN** aparecen en el mapa los puntos donde se cortó el ruteo

### Requirement: Panel adaptable
En celular, el panel SHALL poder subirse y bajarse con un asa, para dejar más mapa a la vista.

#### Scenario: Bajar el panel
- **WHEN** el usuario toca el asa del panel abierto
- **THEN** el panel se baja y el mapa ocupa más pantalla

### Requirement: Formatos y créditos
Los números SHALL mostrarse en formato es-AR: km con un decimal, minutos como "N min" o "H h M min", desvíos con signo ("+12 min"), mm enteros y pesos ARS sin decimales. El pie MUST decir que los umbrales son hipótesis, que los datos son de ejemplo, y dar crédito a OpenStreetMap, OpenFreeMap, Valhalla (FOSSGIS) y Open-Meteo.

#### Scenario: Ruta de más de una hora
- **WHEN** una ruta dura 75 minutos
- **THEN** se muestra "1 h 15 min"

### Requirement: Hora de salida
El panel SHALL tener un selector "Salgo a las", de 0 a 23 h, que por defecto es la hora actual en Argentina. En los escenarios históricos, la hora se aplica al día del escenario. Cambiar la hora MUST actualizar al instante la alerta de viento de la ruta o del recorrido de la carga elegida, sin volver a calcular la ruta ni el flete.

#### Scenario: Cambiar la hora de salida
- **WHEN** el usuario cambia la hora de salida de 14 a 19 con una ruta en pantalla
- **THEN** la alerta de viento se actualiza sin que aparezca el estado de carga ni se pida una ruta nueva

### Requirement: Viento en el resumen del escenario
El resumen del escenario SHALL mostrar, junto a la lluvia, la ráfaga máxima del día en el departamento, con su hora y la dirección de donde viene, o "Sin datos de viento". El pie MUST aclarar que los umbrales de viento son hipótesis del modelo.

#### Scenario: Tormenta de agosto
- **WHEN** se elige "Tormenta de agosto"
- **THEN** el resumen muestra la ráfaga máxima del 20/08/2025 con su hora y su dirección
