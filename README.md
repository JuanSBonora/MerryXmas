# MerryXmas · Árbol ASCII

Árbol de Navidad en 3D dibujado con caracteres ASCII sobre un `<canvas>`. Crece, gira y se decora con guirnalda, esferas, luces, regalos y nieve, y termina con un mensaje.

## Estructura

```
index.html            página y controles
src/main.js           animación, render y controles
src/geometry.js       nube de puntos 3D del árbol y paletas
src/config.js         textos (mensaje, firma, saludo)  ← edita aquí
src/style.css         estilos
vite.config.js        configuración de compilación
.github/workflows/    publicación automática en GitHub Pages
```

## Correr en tu máquina

Necesitas [Node.js](https://nodejs.org) 18 o superior.

```bash
npm install
npm run dev        # abre http://localhost:5173
```

## Compilar

```bash
npm run build      # genera la carpeta dist/
npm run preview    # sirve dist/ para revisarla
```

## Publicar en GitHub Pages

1. Crea un repositorio en GitHub y sube este proyecto a la rama `main`:
   ```bash
   git init
   git add .
   git commit -m "Árbol ASCII"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
   git push -u origin main
   ```
2. En el repositorio, ve a **Settings → Pages** y en **Source** elige **GitHub Actions**.
3. El workflow `Publicar en GitHub Pages` compila y publica solo con cada push a `main`. Revisa la pestaña **Actions**.
4. La página queda en `https://<tu-usuario>.github.io/<tu-repo>/`.

## Controles

- Arrastrar: girar el árbol
- `Espacio`: pausa
- `L`: luces
- `N`: nieve
- `R`: reiniciar la animación
