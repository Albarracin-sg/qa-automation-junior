# Bitácora de Uso de IA

Documento de transparencia: qué herramientas de IA usé, para qué, qué prompts funcionaron y —lo más importante— **dónde la IA se equivocó y cómo lo detecté**.

---

## 1. Herramientas utilizadas

| Herramienta | Para qué |
|---|---|
| OpenCode (agente con modelo de lenguaje) | Diagnóstico de entorno, scaffolding del framework, redacción de page objects y JSON Schemas, troubleshooting de Appium |
| Búsqueda asistida en documentación oficial | Versiones reales de Appium, WebdriverIO, Maestro y Playwright |
| `gh` CLI (no IA) | Lectura del código fuente del SUT para verificar comportamiento |

**Criterio general:** la IA propuso, yo verifiqué contra el sistema real. Ninguna suposición sobre el SUT se aceptó sin ejecutarla en el emulador o leer el código fuente de la app.

---

## 2. Prompts que realmente ayudaron

### Prompt 1 — Diagnóstico de entorno sin sudo

> "Mi `ANDROID_HOME` apunta a `/opt/android-sdk` que no existe, `sudo` me pide password y tengo KVM disponible. Necesito instalar Android SDK + emulador + platform-tools + build-tools sin privilegios de root y de forma reproducible para que otra persona pueda repetirlo. Dame un script idempotente."

**Resultado:** un `scripts/bootstrap-android.sh` idempotente que instala el SDK en `~/Android/Sdk`, acepta licencias, instala `build-tools` (necesario para `aapt2`) y crea el AVD con RAM limitada a 2 GB. Fue la base del entorno y se convirtió en entregable del repo.

**Por qué funcionó:** el prompt incluía restricciones reales (sin sudo, KVM presente, reproducible) en lugar de pedir "instalá Android".

---

### Prompt 2 — JSON Schema a partir de una respuesta real

> "Esta es la respuesta real de `GET https://dummyjson.com/posts/1`. Generá un JSON Schema draft-07 que valide tipos y campos requeridos, pero **sin** `additionalProperties: false`, porque un campo nuevo del proveedor no debería romper el contrato: solo un tipo cambiado o un campo eliminado."

**Resultado:** `api-tests/schemas/post.schema.json`, usado con AJV. La decisión de no cerrar el schema fue deliberada y está explicada en el README.

**Por qué funcionó:** le pasé el payload real y le di la regla de negocio (qué debe fallar y qué no). Sin eso, la IA tiende a generar schemas demasiado estrictos que fallan por cambios no-breaking.

---

### Prompt 3 — Estructura de Page Object Model

> "Diseñá un POM para estas pantallas: Login, Catalog, ProductDetail, Cart. El header (menú + badge del carrito) se repite en todas, así que debería ser un componente reutilizable. Cada pantalla en su archivo, sin XPath absoluto, con esperas explícitas y sin `sleep`."

**Resultado:** `BasePage` + `HeaderComponent` + cuatro page objects. La separación del header evitó duplicar el acceso al badge del carrito en tres pantallas.

---

## 3. Errores de la IA y cómo los detecté

Estos son casos reales de esta sesión. Los documento con el síntoma exacto porque fueron los que más enseñaron.

### Error 1 — Inventó los accessibility labels a partir de las claves de `strings.xml`

**Qué propuso la IA:**
```ts
get menuButton() { return $('~Tap to view menu'); }
get cartButton() { return $('~Tap to view you cart'); }
```

**Por qué estaba mal:** la IA leyó los *nombres de las claves* (`tap_to_view_menu`, `tap_to_view_you_cart`) y asumió que el valor era el mismo texto. Los valores reales son **`View menu`** y **`View cart`**.

**Cómo lo detecté:** volqué la jerarquía real con `adb shell uiautomator dump` y leí el atributo `content-desc` de cada nodo. El dump mostró `desc=View menu`, no `desc=Tap to view menu`.

**Corrección:** los selectores quedaron en `$('~View menu')` y `$('~View cart')`.

**Aprendizaje:** una clave semántica en `strings.xml` **no** es el texto que ve el usuario. El `uiautomator dump` es la fuente de verdad, no el código fuente.

---

### Error 2 — Asumió que un login inválido devuelve un error

**Qué propuso la IA:** un caso de prueba "login con usuario y contraseña incorrectos → mensaje de error", que es lo que dicta la intuición.

**Por qué estaba mal:** el login de My Demo App está **mockeado**. Leí `LoginFragment.loginWithEmail()`:

```java
if (username.isEmpty())            → "Username is required"
else if (password.isEmpty())       → "Enter Password"
else if (username.contains("alice@example.com"))
                                   → "Sorry this user has been locked out."
else                               → ST.isLogin = true;   // entra siempre
```

Cualquier usuario no vacío que no sea `alice@example.com` **inicia sesión**. El caso "credenciales inválidas" no existe en este SUT: el test habría fallado y el motivo no sería obvio.

**Cómo lo detecté:** leyendo el código fuente del SUT en GitHub antes de escribir el spec, y después confirmándolo a mano en el emulador (usuario inventado → entra al catálogo).

**Corrección:** los casos negativos se rediseñaron a **campos vacíos** y **usuario bloqueado**, que son los únicos caminos de rechazo reales. El enunciado lo habilita explícitamente (*"credenciales inválidas **o** campos vacíos"*).

---

### Error 3 — Asumió que ambos campos vacíos muestran los dos mensajes a la vez

**Qué propuso la IA:**
```
Resultado esperado: Se muestran "Username is required" y "Enter Password".
```

**Por qué estaba mal:** el código usa `else if`. Con ambos campos vacíos se muestra **solo** `Username is required`; `Enter Password` aparece únicamente cuando el usuario está completo y la contraseña vacía.

**Cómo lo detecté:** ejecuté el flujo en el emulador (`tap` en Login sin datos) y volqué la jerarquía. El dump mostró únicamente `nameErrorTV`.

**Corrección:** el caso se dividió en dos escenarios (TC-02 y TC-02b) y `TEST_CASES.md` se reescribió con el comportamiento real.

---

### Error 4 — Asumió que el título del producto es clickeable

**Qué propuso la IA:** `tapProduct(title)` haciendo click sobre el texto del título.

**Por qué estaba mal:** en el catálogo el nodo clickeable es la **imagen** (`productIV`), no el título. El tap sobre el texto se registra y no navega.

**Cómo lo detecté:** el test no navegaba. Volqué los nodos con `clickable="true"` y vi que el único clickeable de la fila era `productIV`.

**Corrección:** `CatalogPage.openFirstProduct()` selecciona `#productIV` dentro de `#productRV`.

---

### Error 5 — Afirmó algo incorrecto sobre Maestro

**Qué propuso la IA:** "Maestro solo genera JUnit XML; el reporte HTML es más difícil que con Appium".

**Por qué estaba mal:** Maestro soporta `--format html` y `--format html-detailed` de forma nativa. La afirmación era una creencia sin verificar.

**Cómo lo detecté:** consultando la documentación oficial antes de tomar la decisión de framework.

**Corrección:** la comparación se rehizo con el dato correcto. La decisión final (Appium) no se apoyó en esa falsedad, sino en que el rubric premia POM y esperas explícitas.

---

### Error 6 — Aplicó la API de KafkaJS a un cliente que no la implementa igual

**Qué propuso la IA:**
```ts
await consumer.subscribe({ topics: [TOPIC], fromBeginning: true });
```

**Por qué estaba mal:** esa es la firma de **KafkaJS**. El cliente que usé es `@confluentinc/kafka-javascript`, que emula la API de KafkaJS pero con diferencias. Al ejecutarlo:

```
'fromBeginning' is not supported as a property to 'subscribe',
but must be passed to the consumer during creation.
```

**Cómo lo detecté:** la prueba desechable falló con un mensaje explícito del cliente, antes de escribir el test real. Por eso hice un probe de 24 líneas antes de invertir en la suite.

**Corrección:** `kafka.consumer({ kafkaJS: { groupId, fromBeginning: true } })` y `subscribe({ topics })` sin opciones.

**Aprendizaje:** "API compatible" no significa "idéntica". Ante un cliente que emula a otro, la prueba mínima de humo cuesta dos minutos y ahorra una hora de depuración.

---

### Error 7 — Código que funciona en runtime pero no compila

**Qué propuso la IA:** `maxInstances: 1` dentro del objeto de capabilities de WebdriverIO.

**Por qué estaba mal:** en WebdriverIO 10 esa opción dejó de existir en la capability y pasó a ser una opción de configuración raíz. En runtime no rompía —las sesiones se serializaban igual—, pero `npx tsc --noEmit` fallaba:

```
error TS2353: Object literal may only specify known properties,
and 'maxInstances' does not exist in type 'RequestedStandaloneCapabilities'
```

**Cómo lo detecté:** typecheck de `tsc`, no ejecutando los tests. Los tests estaban en verde.

**Corrección:** la opción se movió a la raíz de la configuración, con un comentario que explica por qué vive ahí.

**Aprendizaje:** un test en verde no prueba que el código esté bien tipado. El typecheck es una prueba en sí misma, y es barata.

---

### Error 8 — Puso una variable que depende del shell dentro de un `.env`

**Qué propuso la IA:** incluir en `.env.example` estas líneas:
```
ANDROID_HOME=$HOME/Android/Sdk
ANDROID_SDK_ROOT=$HOME/Android/Sdk
```

**Por qué estaba mal:** `dotenv` **no expande variables**. Guarda el string literal. Lo verifiqué:

```
{"ANDROID_HOME":"$HOME/Android/Sdk"}
```

Si alguien copiaba `.env.example` a `.env`, `ANDROID_HOME` apuntaba a un directorio llamado literalmente `$HOME/Android/Sdk`, y el script `doctor` fallaba con "does not exist". El escenario más probable —el evaluador siguiendo el README— era justo el que rompía.

**Cómo lo detecté:** auditoría de cumplimiento del README, no un test. Los tests pasaban porque en mi sesión `ANDROID_HOME` venía exportado del shell y `dotenv` no sobreescribe variables ya definidas.

**Corrección:** `ANDROID_HOME` se fue del `.env.example`, con un comentario que explica por qué debe exportarse desde el shell.

**Aprendizaje:** un archivo de ejemplo que *parece* funcionar pero rompe el camino documentado es peor que no tenerlo. Y los tests en verde no cubren al que sigue el README desde cero.

---

## 4. Qué no delegué a la IA

| Decisión | Por qué la tomé yo |
|---|---|
| Priorización de los 10 casos | Requiere juicio sobre impacto de negocio, no generación de texto |
| Elección de la API (DummyJSON vs Restful-Booker) | El 200 en un caso negativo de Restful-Booker es una trampa que hay que entender, no copiar |
| Verificación de cada selector | Se validó contra el emulador real, nunca contra la salida del modelo |
| Contenido del video de sustentación | Es mi explicación, con mi rostro y mi criterio |

---

## 5. Regla de uso que seguí

> **La IA acelera la escritura; no reemplaza la verificación.**

Cada vez que la IA propuso un dato sobre el SUT (un label, un mensaje, un precio, un comportamiento), se verificó con una de estas tres fuentes, en este orden:

1. `adb shell uiautomator dump` sobre la app corriendo.
2. Código fuente del SUT en GitHub.
3. Documentación oficial de la herramienta.

Si la fuente contradecía al modelo, ganaba la fuente. Los cinco errores de esta bitácora son la prueba de que ese orden no fue decorativo.
