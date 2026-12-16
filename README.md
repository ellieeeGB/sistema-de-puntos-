<p align="center">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/portada/banner-oscuro.svg">
<img src="docs/portada/banner-claro.svg" width="100%" alt="Banco del Bolo">
</picture>
</p>

La cartera de puntos de Nochebuena, con estilo de cena de gala: terciopelo verde, filos dorados y un monito navideño con la cara de cada familiar bailando en su cartera. Hay una **mesa de honor secreta** (se ve el orden, nunca los puntos), **subasta en vivo** de regalos, pantalla para la **TV**, **recibo de nómina navideña** y un **resumen de la noche** al final.

**Costo: $0.** Cloudflare Pages (gratis) + Supabase Free. Sin tarjeta.

---

## Pruébala ya (sin configurar nada)

```bash
npm run dev        # abre http://localhost:5173
```
Sin `SUPABASE_URL`, la app arranca en **modo demo**: 8 familiares de mentira, datos en tu navegador, cualquier PIN funciona, y unos "bots" pujan solos para que la subasta se sienta viva. Entra como **Elliot** para ver el panel admin y abre otra pestaña en `/#/tv`.

---

## Qué hace que digan "guau"

| | |
|---|---|
| 🧝 **Tu monito** | Un monito navideño con tu cara baila en tu cartera (quien no tenga, sale en una esfera con sus iniciales). Tus puntos están tapados hasta que los tocas, para que nadie se asome. |
| 🏆 **La mesa de honor** | La base de datos devuelve solo posiciones (en números romanos). Los tres primeros cuelgan de una guirnalda; cuando alguien te rebasa, las filas se reacomodan animadas. A ti te da una pista discreta: *"Estás muy cerca del lugar de arriba"*. |
| 🔨 **Subasta en vivo** | Tiempo real en todos los celulares. Cuenta regresiva con **anti-francotirador** (si alguien puja en los últimos 10 s, el reloj se extiende). Te vibra el celular si te superan. |
| 📺 **Modo TV** | Ranking, subasta, cintillo de noticias y anuncios gigantes con sonido cuando alguien gana. |
| 🧾 **Recibo de nómina** | "Banco del Bolo S. de R.L. de C.V.", sucursal única: la casa de la abue, percepciones, deducciones, ISR (Impuesto Sobre Regalos) exento y sello digital del *Santa Administración Tributaria*. Se puede imprimir. |
| 🎬 **Resumen de la noche** | Al final revelas: MVP, gran remontada, el más espléndido, el más ahorrador, el regalo más disputado y la tabla con números. |
| 😈 **Eventos sorpresa** | Lluvia de puntos para todos, o "llegó el SAT": cobra un % a cada quien. |
| 📱 **QR / NFC** | El panel genera una hoja imprimible de QR: uno por familiar (login), uno por juego (para el árbitro) y uno por regalo (pista misteriosa). Los mismos links sirven para etiquetas NFC. |

## Cómo está hecho (lo que puedes presumir)

- **Libro contable inmutable.** El saldo nunca se guarda: se calcula sumando `movimientos`. Nada se borra; el admin solo *anula*, y queda quién y cuándo.
- **La seguridad vive en Postgres, no en el front.** Con Row Level Security cada quien lee solo sus movimientos. Nadie puede escribir directo en el libro ni en las pujas: todo pasa por funciones que validan.
- **A prueba de condiciones de carrera.** `pujar()` bloquea el regalo y tu perfil (`SELECT … FOR UPDATE`), así no puedes gastar el mismo saldo en dos regalos desde dos celulares a la vez. Está probado con pujas simultáneas (`tests/`).
- **Puntos apartados.** Si vas ganando una subasta, esos puntos se apartan y no puedes usarlos en otra.
- **"Árbitro" es un permiso por juego**, no un rol fijo: tu tía puede arbitrar un juego y jugar todo lo demás. Nunca puede premiarse a sí misma.
- **PWA**: se instala como app en iPhone y Android.

---

## Desplegar en 4 pasos (≈20 min)

### 1. Supabase (base de datos)
1. Crea una cuenta en [supabase.com](https://supabase.com) → **New project** (plan Free).
2. **Authentication → Sign In / Providers → Email**: deja Email activado y **desactiva "Confirm email"**.
3. **SQL Editor → New query**: pega y ejecuta `supabase/01_esquema.sql`. Luego `supabase/02_juegos_y_regalos.sql` (juegos y regalos de ejemplo; edítalos antes o después desde el panel), `supabase/03_fotos.sql` (crea el espacio gratuito para las fotos; solo el admin puede subirlas) `supabase/04_registro.sql` (invitaciones: cada quien elige su emoji y su PIN) y `supabase/05_permisos.sql` (los proyectos nuevos de Supabase no dan permisos de tablas por defecto).
4. **Project Settings → API**: copia la **Project URL**, la **anon / publishable key** y la **service_role / secret key**. La service_role key solo se usa en tu compu, en el paso 2.

### 2. Crear a la familia
```bash
npm install
cp scripts/familia.ejemplo.json scripts/familia.json   # pon usuario y nombre de cada quien
read -p "Project URL: " SUPABASE_URL
read -s -p "service_role key: " SUPABASE_SERVICE_ROLE_KEY; echo
export SUPABASE_URL SUPABASE_SERVICE_ROLE_KEY
npm run familia
unset SUPABASE_SERVICE_ROLE_KEY SUPABASE_URL
```
En `familia.json` cada renglón es una persona: `usuario` (minúsculas, sin espacios; va en su link), `nombre` y, si quieres, `apodo`. **No pongas emoji ni PIN**: el script le crea a cada quien un código de invitación de un solo uso. La primera vez que escanee su QR, elige su emoji y escribe su propio PIN (dos veces); desde ahí el código ya no sirve y nadie más sabe su PIN. Después lo puede cambiar en *Más → Mi emoji y mi PIN*.

- La cuenta `tele` (rol `pantalla`) sí lleva `"pin"`, porque la TV no elige nada. Cámbialo por uno tuyo.
- Si alguien olvida su PIN, ponle `"pin": "1234"` (o el que sea) en su renglón y vuelve a correr el script: entra con ese y lo cambia en *Mi emoji y mi PIN*.
- Volver a correr el script no duplica a nadie ni cambia PINs ya elegidos.
- Si defines `SITIO_URL=https://tu-sitio.pages.dev` antes de correrlo, imprime los links completos de invitación. Si no, los QR del panel admin ya los traen.

`familia.json` está en `.gitignore`: **no lo subas**.

### 3. GitHub
Sube la carpeta a un repo (puede ser privado). Confirma que **no** van `familia.json` ni ninguna service key.

### 4. Cloudflare Pages
1. [dash.cloudflare.com](https://dash.cloudflare.com) → **Workers & Pages → Create → Pages → Connect to Git** → elige el repo.
2. Configuración de build:
   - **Build command:** `npm run build`
   - **Build output directory:** `public`
3. **Environment variables:** `SUPABASE_URL` y `SUPABASE_ANON_KEY` (la **anon**). Si por error pones la service key, el build se detiene a propósito.
4. Deploy → tendrás algo como `https://banco-navideno.pages.dev`.

---

## La noche del evento

1. **Unos días antes:** entra al panel de Supabase. El plan Free **pausa proyectos tras 7 días sin uso**; si está pausado, dale "Restore".
2. En la app, entra como admin → **Panel admin → QR y NFC → Imprimir hoja**. Los de la familia dicen *Su invitación* mientras esa persona no se registre: dáselos en la mano, porque quien lo escanee primero elige el PIN. Los de juegos y regalos se pegan en las mesas o en los regalos.
   - **Con etiquetas NFC (NTAG213/215):** instala *NFC Tools* (gratis) → *Escribir → Registro → URL* → pega el link de cada persona (botón *Copiar link*). Funciona en iPhone y Android.
3. **Monitos:** Panel admin → **Fotos** → *Subir monito* en cada quien. Si la imagen tiene fondo de un solo color (rojo, blanco…), la app lo quita sola, recorta al monito y lo guarda como PNG transparente. Donde sale el monito ya no se pone el nombre: la cara lo dice todo. También acepta fotos normales (se recortan en círculo), y quien no tenga nada aparece con sus iniciales en dorado.
4. **TV o laptop:** abre el link de `tele` (o `/#/tv`) y pon pantalla completa.
5. **Juegos:** cada árbitro escanea el QR de su juego → toca 1°, 2°, 3° → confirma. Llueven puntos y confeti.
6. **Subasta:** Panel admin → Subasta → *Mostrar* el regalo → *Con reloj* o *Abrir* y luego *Vendido*.
7. **Final:** Panel admin → Final → **Revelar el resumen**. La TV pasa sola al resumen.

### Qué probar en tu celular antes
- [ ] Registra a alguien de prueba con su invitación (emoji y PIN), y verifica que el mismo QR ya no deje entrar sin PIN.
- [ ] Entra con tu QR y PIN; toca *Tus puntos* para verlos; inclina el celular.
- [ ] Desde otro celular, regístrale un juego a alguien: en la TV aparece el anuncio, y en la mesa de honor las filas se mueven.
- [ ] Abre una subasta con reloj y puja desde dos celulares: el que pierde siente la vibración (Android).
- [ ] Pide a alguien que intente pujar más de lo que tiene: la base de datos lo rechaza.
- [ ] Instálala: Safari → Compartir → *Agregar a inicio*.

---

## Estructura
```
supabase/01_esquema.sql        tablas, RLS, funciones (registrar_resultado, pujar, ranking, wrapped…)
supabase/02_juegos_y_regalos.sql   datos de ejemplo
supabase/03_fotos.sql          espacio para fotos (Storage, solo el admin escribe)
supabase/04_registro.sql       invitaciones: cada quien elige su emoji y su PIN
supabase/05_permisos.sql       permisos de tablas explícitos (necesario en proyectos nuevos)
public/                        la app (HTML + JS sin build). vendor/ trae supabase-js y qrcode locales
  js/app.js                    pantallas y rutas
  js/api-supabase.js           backend real
  js/api-demo.js               backend de demo con las mismas reglas
  js/fx.js                     confeti, sonidos (WebAudio), vibración, movimiento de la esfera
  fonts/                       Bodoni Moda, Jost y Pinyon Script (licencia OFL), incluidas para que carguen sin internet
scripts/crear-familia.mjs      crea cuentas (email sintético + PIN)
scripts/generar-config.mjs     build de Cloudflare: escribe config.js desde variables de entorno
tests/                         pruebas de seguridad y de carrera contra Postgres local
```

## Notas honestas
- **El PIN es de 4 dígitos**: suficiente para una cena familiar, no para un banco de verdad. Supabase limita los intentos de login, y la app no acepta PINs obvios como 1111 o 1234.
- **La invitación vale hasta que se usa**: quien escanee primero un QR de invitación elige ese PIN. Entrégalos en mano y no los mandes a grupos.
- **La anon key es pública** (va en el navegador). Eso es normal en Supabase: la protección real son las políticas RLS y las funciones.
- La función `directorio()` deja ver los apodos y fotos en la pantalla de login sin sesión, para el "toca tu cara". Si no lo quieres, quita el `grant execute … to anon` del final del esquema: igual funcionará con los QR.
- **Las fotos son públicas por link** (cualquiera con la URL exacta de la imagen puede verla), para que salgan en el login y la TV sin sesión. Los nombres de archivo no se pueden adivinar, pero si prefieres, usa fotos que no te importe compartir.
- **Ideas para después:** el narrador con IA "Don Subastador" (se podría hacer con una Supabase Edge Function y un proveedor de IA con plan gratuito; revisa sus límites antes), un mercado de apuestas sobre quién gana cada juego, y gráficas de puntos por juego en el resumen.
