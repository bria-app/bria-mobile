# bria-mobile

La app de **bria.** para el celular: React Native con Expo. Usa la misma API que la web.

El dock es la carita de bria: un toque la abre en gotas, deslizarla cambia de página y mantenerla presionada la hace escuchar.

| Archivo | Qué hace |
|---|---|
| `src/dock/Dock.tsx` | Gestos, voz y accesibilidad |
| `src/dock/liquid.ts` | El dibujo: gotas y brisa |
| `src/dock/geometry.ts` | Dónde va cada cosa (con pruebas) |

```bash
npm ci
npm run web
npm run typecheck && npm test
```

El APK se compila en GitHub Actions (`.github/workflows/apk.yml`). La clave de firma nunca va en el repositorio.
