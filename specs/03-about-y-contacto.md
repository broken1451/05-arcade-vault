# SPEC 03 — Página "Acerca de" y envío del formulario de contacto

> **Estado:** implementado
> **Depende de:** SPEC 02
> **Fecha:** 2026-12-14
> **Objetivo:** Portar a `/about` la pantalla de `references/templates/home-about/about.jsx` tal cual, con un formulario de contacto que envía el mensaje por correo mediante Resend.

## Por qué existe este spec

El SPEC 02 dejó `/about` como página "PRÓXIMAMENTE" y sacó `about.jsx` de su alcance. La plantilla solo simula el envío del formulario; aquí el envío es real.

## Alcance

**Dentro:**

- Página `/about` portada de `about.jsx`, con el mismo diseño y los mismos textos: hero con las tres tarjetas destacadas y sus iconos, separador de píxeles animado y sección de contacto.
- Estilos de "Acerca de" copiados de `references/templates/home-about/styles.css` a `app/globals.css`.
- Formulario con el comportamiento de la plantilla: validación de campos vacíos con sacudida, terminal de éxito y "ENVIAR OTRO MENSAJE".
- Envío real con Resend desde una Server Action.
- Estados que la plantilla no tiene: enviando y error.
- Validación en el servidor, honeypot y longitudes máximas.
- Variables de entorno documentadas en `.env.example`.

**Fuera de alcance (para otros specs):**

- Correo de confirmación al visitante.
- Dominio propio verificado en Resend.
- Límite de envíos por IP, captcha o servicios anti-spam externos.
- Guardar los mensajes en base de datos.
- Plantillas de correo en HTML o con React Email.
- Cambios en otras pantallas o en la navegación.
- Tests automatizados.

## Modelo de datos

No se persiste nada. El mensaje solo viaja al correo.

```ts
// lib/contact.ts — compartido por cliente y servidor
export interface ContactInput {
  name: string;     // obligatorio, máx. 50
  email: string;    // obligatorio, formato de correo, máx. 254
  msg: string;      // obligatorio, máx. 2000
  website: string;  // honeypot: una persona lo deja vacío
}

export type ContactResult = { ok: true } | { ok: false };
```

Variables de entorno (`.env.local`, sin prefijo `NEXT_PUBLIC_`):

| Variable | Contenido |
| -------- | --------- |
| `RESEND_API_KEY` | API key de Resend. |
| `CONTACT_TO_EMAIL` | Dirección que recibe los mensajes. Debe ser la de la cuenta de Resend. |

Correo que se envía:

- **De:** `Arcade Vault <onboarding@resend.dev>`
- **Para:** `CONTACT_TO_EMAIL`
- **Responder a:** el correo del visitante.
- **Asunto:** `Arcade Vault · Mensaje de {nombre}`, sin saltos de línea.
- **Cuerpo:** texto plano con nombre, correo y mensaje.

## Plan de implementación

Antes de escribir código Next.js, leer las guías de Server Actions y variables de entorno en `node_modules/next/dist/docs/`, según `AGENTS.md`. Para la interfaz, usar `/frontend-design`, según `CLAUDE.md`, respetando exactamente el diseño de la plantilla.

1. Copiar a `app/globals.css` las reglas de "Acerca de" (desde `/* ===== ABOUT PAGE ===== */`): `about-*`, `highlight*`, `hl-*`, `div-*`, `contact-*`, `tip*`, `terminal-success`, `term-*`, `.btn.press`, con sus animaciones y media queries. No duplicar selectores que ya existan. Verificación: `npm run build` compila.
2. Mover `useReveal` de `components/home.tsx` a `components/use-reveal.ts` y usarlo desde el Home. Verificación: `/home` se ve igual que antes.
3. Crear `components/about.tsx` (`"use client"`) con la pantalla completa, incluidos los iconos, la sacudida y la terminal de éxito simulada como en la plantilla. Renderizarlo en `app/about/page.tsx` en lugar del aviso "PRÓXIMAMENTE". Verificación: `/about` se ve igual que la plantilla.
4. Instalar `resend`. Crear `lib/contact.ts` y `app/about/actions.ts` (`"use server"`), con la acción `sendContactMessage(input)`: valida de nuevo en el servidor, responde `{ ok: true }` sin enviar nada si `website` trae texto, envía el correo y devuelve `{ ok: false }` si falta una variable, la entrada no es válida o Resend falla. Los fallos se registran con `console.error`, sin devolver detalles al cliente. Crear `.env.example` y añadir `!.env.example` a `.gitignore`.
5. Conectar el formulario a la acción:
   - Añadir el campo honeypot `website`, oculto a la vista y a los lectores de pantalla, con `tabIndex={-1}` y `autoComplete="off"`.
   - Añadir `maxLength` a nombre, correo y mensaje.
   - Mientras envía: botón deshabilitado con el texto "ENVIANDO…".
   - Éxito: la terminal de la plantilla.
   - Error (incluido un fallo de red al llamar la acción): la misma terminal con una línea `[ERROR] No se pudo transmitir el mensaje.` y el botón "REINTENTAR", que vuelve al formulario con lo escrito intacto.
6. Ejecutar `npm run lint` y `npm run build`, probar un envío real y revisar `/about` en escritorio y a 375 px.

## Criterios de aceptación

- [ ] `npm run lint` y `npm run build` terminan sin errores.
- [ ] `/about` muestra, en este orden: hero con misión, tres tarjetas destacadas, separador de píxeles y sección de contacto, con los textos de `about.jsx` sin cambios.
- [ ] El separador y la sección de contacto aparecen al hacer scroll.
- [ ] Enviar con un campo vacío o solo con espacios sacude el formulario y no envía nada.
- [ ] Un correo con formato inválido no se envía.
- [ ] Mientras se envía, el botón está deshabilitado, muestra "ENVIANDO…" y no se puede enviar dos veces.
- [ ] Un envío válido llega a `CONTACT_TO_EMAIL` con nombre, correo y mensaje, y al responder el destinatario es el visitante.
- [ ] Tras el envío aparece la terminal de éxito con el nombre en mayúsculas.
- [ ] "ENVIAR OTRO MENSAJE" muestra el formulario vacío.
- [ ] Sin `RESEND_API_KEY`, enviar muestra la terminal de error y la página no se rompe.
- [ ] "REINTENTAR" vuelve al formulario con los tres campos como estaban.
- [ ] Con el honeypot relleno se muestra éxito y no llega ningún correo.
- [ ] La Server Action rechaza un mensaje de más de 2000 caracteres aunque se salte la validación del navegador.
- [ ] La API key no aparece en el código del cliente ni en el repositorio.
- [ ] A 375 px `/about` no tiene scroll horizontal.
- [ ] La consola no muestra errores ni avisos de hidratación en `/about` y `/home`.

## Decisiones tomadas y descartadas

- **Sí:** Resend, con remitente `onboarding@resend.dev`, porque no requiere dominio. **No:** dominio propio por ahora.
- **Sí:** un solo correo al equipo, con reply-to del visitante. **No:** confirmación al visitante, porque pide dominio verificado y permite usar el formulario para escribir a terceros.
- **Sí:** Server Action, porque el único consumidor es este formulario. **No:** Route Handler `/api/contact`.
- **Sí:** terminal de error con el mismo estilo retro. **No:** una línea de error bajo el botón.
- **Sí:** honeypot, validación en servidor y longitudes máximas. **No:** límite por IP, que en memoria no es fiable en serverless.
- **Sí:** correo en texto plano, para no tener que escapar HTML.
- **Sí:** responder éxito al bot que cae en el honeypot, para no darle pistas.

## Riesgos identificados

| Riesgo | Mitigación |
| ------ | ---------- |
| `onboarding@resend.dev` solo entrega al correo de la cuenta de Resend | `CONTACT_TO_EMAIL` usa esa dirección; anotado en `.env.example`. |
| Alguien envía en masa y agota la cuota de Resend | El honeypot frena bots simples. Si ocurre, el límite por IP va en otro spec. |
| Faltan las variables de entorno en otro equipo o despliegue | `.env.example` y terminal de error en lugar de un fallo de la página. |
| Las clases nuevas chocan con las existentes (`tip`, `kicker`, `field`) | Comparar cada regla antes de copiarla y no duplicar selectores. |
