# Casos de Prueba y Priorización

**SUT móvil:** SauceLabs My Demo App for Android — `com.saucelabs.mydemoapp.android` v2.3.0 (APK `mda-2.3.0-27.apk`)
**SUT API:** DummyJSON — `https://dummyjson.com`
**Alcance:** 10 casos (6 móvil, 4 API). Positivos y negativos.

---

## Tabla de casos

| ID | Título | Precondiciones | Pasos | Resultado esperado | Prioridad | ¿Automatizado? |
|---|---|---|---|---|---|---|
| **TC-01** | Login exitoso con usuario válido | App instalada. Estado limpio (`clearState`). | 1. Abrir la app.<br>2. Tocar el ícono de menú (`View menu`).<br>3. Tocar `Log In`.<br>4. Ingresar usuario `bod@example.com`.<br>5. Ingresar password `10203040`.<br>6. Tocar `Tap to login with given credentials`. | Se muestra la pantalla **Catalog** con el título `Products` y la lista de productos visible. | **Alta** | Sí |
| **TC-02** | Validación de formulario: login con campos incompletos | App instalada. Estado limpio. | **Variante A (ambos vacíos):**<br>1. Ir a `Log In`.<br>2. Tocar el botón de login sin escribir nada.<br>**Variante B (solo password vacío):**<br>3. Escribir usuario válido, dejar password vacío.<br>4. Tocar el botón de login. | **A:** se muestra únicamente `Username is required`.<br>**B:** se muestra únicamente `Enter Password`.<br>En ningún caso se navega al catálogo. | **Alta** | Sí |
| **TC-03** | Login con usuario bloqueado es rechazado | App instalada. Estado limpio. | 1. Abrir la app.<br>2. Ir a `Log In`.<br>3. Ingresar `alice@example.com` / `10203040`.<br>4. Tocar el botón de login. | Se muestra el mensaje `Sorry this user has been locked out.` No se navega al catálogo. | **Alta** | Sí |
| **TC-04** | Navegación de catálogo a detalle de producto | App en pantalla de catálogo con productos cargados. | 1. Estar en la pantalla `Catalog`.<br>2. Tocar la **imagen** del primer producto (el nodo clickeable de la fila).<br>3. Observar la pantalla de detalle. | Se abre el detalle con: imagen del producto, título `Sauce Labs Backpack`, precio `$ 29.99`, selector de color y botón `Add to cart`. | **Alta** | Sí |
| **TC-05** | Agregar producto al carrito actualiza el contador | App en pantalla de detalle de producto. Carrito vacío (badge no visible). | 1. En el detalle del producto, verificar que el contador de cantidad muestra `1`.<br>2. Desplazarse hacia abajo: el botón está bajo el pliegue.<br>3. Tocar `Tap to add product to cart`.<br>4. Observar el badge del carrito en la barra superior. | El badge del carrito deja de estar oculto y muestra `1`. | **Alta** | Sí |
| **TC-06** | El carrito contiene el producto agregado y permite removerlo | App en catálogo y carrito inicialmente vacío. El caso agrega su propio producto antes de comprobar el contenido y la eliminación. | 1. Tocar el ícono del carrito (`View cart`).<br>2. Verificar el contenido del carrito.<br>3. Tocar `Remove Item`. | El carrito lista el producto agregado con su precio. Tras removerlo se muestra `No Items` y el badge vuelve a vacío. | Media | Sí |
| **TC-07** | GET de un recurso: status, header, contrato y tiempo | API DummyJSON disponible. | 1. `GET /posts/1`.<br>2. Validar status.<br>3. Validar header `Content-Type`.<br>4. Validar cuerpo contra JSON Schema.<br>5. Medir tiempo de respuesta. | Status `200`. `Content-Type: application/json`. El cuerpo cumple el schema completo: `id`, `title`, `body`, `tags[]`, `reactions{likes, dislikes}`, `views` y `userId`, cada uno con su tipo. Tiempo **< 1500 ms**. | **Alta** | Sí |
| **TC-08** | POST crea un recurso con datos dinámicos | API disponible. | 1. Generar un `title` único en cada ejecución (timestamp).<br>2. `POST /posts/add` con `{title, body, userId}`.<br>3. Validar status y cuerpo de respuesta. | Status `201`. El cuerpo devuelve el `title` enviado y un `id` asignado. Cumple el schema de respuesta. | Media | Sí |
| **TC-09** | GET de un recurso inexistente devuelve error controlado | API disponible. | 1. `GET /posts/99999999`. | Status `404`. Cuerpo JSON con mensaje de error. **No** devuelve `200` con cuerpo vacío. | Media | Sí |
| **TC-10** | Login con credenciales inválidas es rechazado | API disponible. | 1. `POST /auth/login` con `{username: "usuario_invalido", password: "clave_invalida"}`. | Status `400`. Cuerpo con `message: "Invalid credentials"`. | Media | Sí |

---

## Por qué este orden de prioridades

**Resumen (3 líneas):** priorizamos lo que bloquea la tarea del usuario o mueve dinero —login, catálogo y carrito— y el contrato de lectura de la API del que depende toda la app. Los negativos y el carrito quedan en Media porque degradan la confianza sin bloquear el flujo. Las pantallas de demostración (`WebView`, `Drawing`, `Geo Location`, `QR`, `Biometric`) quedaron fuera por no aportar señal sobre la calidad del producto.

**Detalle por prioridad:**

**Alta** = si el flujo falla, el usuario no puede completar la tarea principal o el negocio pierde dinero.

- **Login (TC-01, TC-02, TC-03)** es la puerta de entrada: si falla, **nada más es alcanzable**. Por eso va primero, y por eso probamos los tres caminos: éxito, validación de formulario y usuario bloqueado. El caso bloqueado es el que protege una regla de negocio real (una cuenta suspendida no debe entrar).
- **Catálogo → detalle (TC-04)** es la propuesta de valor: si el usuario no puede ver el producto ni su precio, la app no sirve. Es el paso previo obligatorio de cualquier compra.
- **Agregar al carrito (TC-05)** es la ruta del dinero. Un carrito que no actualiza el contador rompe la confianza del usuario y, si el contador miente, el checkout cobra distinto de lo que el usuario cree.
- **API GET (TC-07)** es el contrato de lectura del que depende toda la app: si el status, el header o el tipo de dato cambia, la app móvil se rompe en cascada. Validar schema acá detecta *breaking changes* antes de que lleguen a producción.

**Media** = flujos de soporte: importantes, pero su falla degrada la experiencia en vez de bloquearla.

- **Carrito y remoción (TC-06)**: el usuario puede corregirse; no bloquea la compra, pero afecta la confianza.
- **API POST (TC-08)**: valida la ruta de escritura. Es Alta funcionalmente, pero la degradamos a Media porque DummyJSON **no persiste** el recurso (ver *Supuestos*), así que la prueba valida contrato y status, no persistencia real.
- **Errores de API (TC-09, TC-10)**: los negativos no los ve el usuario feliz, pero un `200` donde debería haber un `404` es el bug que más tarda en detectarse. Prioridad Media, no Baja, porque un manejo de error incorrecto es un riesgo de seguridad y de contrato.

**No se priorizaron** flujos como `WebView`, `Drawing`, `Geo Location`, `QR` o `Biometric`: son pantallas de demostración de capacidades, sin impacto en la tarea principal del usuario. Automatizarlas habría consumido tiempo sin aportar señal sobre la calidad del producto.

---

## Bonus: casos de eventos (Kafka)

No forman parte de los 10 casos obligatorios. Cubren el reto opcional de Kafka: productor y consumidor sobre el tópico `gps-raw-events`.

| ID | Título | Precondiciones | Pasos | Resultado esperado | Prioridad | ¿Automatizado? |
|---|---|---|---|---|---|---|
| **TC-11** | Evento de telemetría llega completo | Broker Kafka arriba (`npm run kafka:up`). Tópico `gps-raw-events` disponible. | 1. Generar un `vehicleId` único.<br>2. Publicar `{vehicleId, lat, lng, speed, timestamp}`.<br>3. Consumir filtrando por ese `vehicleId`. | El evento recibido es **idéntico** al enviado (deep equal) y cumple el JSON Schema: `lat` entre -90 y 90, `lng` entre -180 y 180, `speed` >= 0, `timestamp` ISO-8601. | Alta | Sí |
| **TC-12** | Orden preservado por vehículo | Broker arriba. | 1. Publicar tres eventos del mismo `vehicleId` con `speed` 10, 20 y 30.<br>2. Consumirlos. | Llegan los tres, en el orden publicado, y cada uno es válido contra el schema. | Media | Sí |
| **TC-13** | El contrato rechaza telemetría inválida | — | 1. Validar contra el schema un evento con `lat = 120`.<br>2. Validar uno sin `vehicleId`. | Ambas validaciones fallan. Un evento correcto pasa. | Media | Sí |

---

## Supuestos y hallazgos sobre el SUT

Documentados porque **condicionan el diseño de los casos** y porque un evaluador debe poder reproducirlos.

1. **El login está mockeado — no hay autenticación real.**
   La validación vive en `LoginFragment.loginWithEmail()` y es puramente local:
   - usuario vacío → `Username is required`
   - password vacío → `Enter Password`
   - usuario que contiene `alice@example.com` → `Sorry this user has been locked out.`
   - **cualquier otra combinación no vacía inicia sesión**, sin consultar ningún backend.

   **Importante:** la validación usa `else if`, así que los mensajes son **mutuamente excluyentes**. Con ambos campos vacíos se muestra *solo* `Username is required`; `Enter Password` aparece únicamente cuando el usuario está completo. Verificado en el emulador, no inferido.

   **Consecuencia directa:** el caso "usuario y contraseña incorrectos → mensaje de error" **no existe en esta aplicación**. Un test que lo asuma falla. Por eso el caso negativo se modela como **campos vacíos** (TC-02) y **usuario bloqueado** (TC-03), que son los únicos caminos de rechazo reales. El enunciado habilita esta decisión: *"credenciales inválidas **o** campos vacíos"*.

2. **Usuarios disponibles en pantalla:** `bod@example.com`, `alice@example.com (locked out)`, `visual@example.com`. Password común: `10203040`.

3. **`visual@example.com` inicia sesión pero activa defectos visuales intencionales** (`ST.hasVisualChanges = true`). Se excluye de los flujos funcionales para no introducir falsos negativos.

4. **DummyJSON no persiste escrituras.** `POST /posts/add` devuelve `201` con el objeto y un `id` generado, pero un `GET` posterior no lo recupera. Los casos de API validan **contrato y status**, no persistencia. Se documenta para no prometer una garantía que el SUT no ofrece.

5. **Estado limpio entre casos.** Cada prueba móvil arranca con `browser.reloadSession()` sobre capabilities con `noReset: false`: se recrea la sesión y se limpian los datos de la app. Ningún caso depende del resultado de otro.

6. **Selectores.** Se usan `accessibilityId` (derivados de `contentDescription`) y `resource-id` (`nameET`, `passwordET`, `cartTV`, `cartBt`, `productRV`). Sin XPath absoluto, para sobrevivir a cambios de layout.

7. **El nodo clickeable del catálogo es la imagen, no el título.** En cada fila del grid, `productIV` es el único nodo con `clickable="true"`; tocar el texto no navega. Detectado con `uiautomator dump`, no asumido.

8. **El botón `Add to cart` está bajo el pliegue.** Hasta que se hace scroll, UiAutomator2 lo reporta con bounds `[0,0][0,0]` y un `tap` sobre él es un no-op silencioso. El page object verifica visibilidad y hace scroll antes de tocar.

9. **El badge del carrito usa `View.GONE`, no `View.INVISIBLE`.** Con el carrito vacío el nodo `cartTV` no existe en la jerarquía, por lo que "badge vacío" se representa como ausencia del elemento, no como texto `0`.
