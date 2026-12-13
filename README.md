# HS Automotores — sitio web

Sitio responsive para HS Automotores (Paraná, Entre Ríos), con catálogo público, filtros, ficha individual de vehículo, consultas y panel de administración.

## Importante
Este proyecto es el código fuente del sitio. Para que el panel sea privado y los vehículos/consultas queden guardados entre dispositivos, hay que conectar un proyecto de Supabase. No publiques la web como sitio definitivo antes de completar esa configuración y probar las políticas de acceso.

## 1. Requisitos
- Node.js 20 o superior
- Una cuenta de Supabase
- Un hosting para publicar el sitio (por ejemplo, Vercel o Netlify)

## 2. Instalar y ejecutar
```bash
npm install
cp .env.example .env
npm run dev
```
Abrí la dirección local que indique Vite.

## 3. Configurar la base de datos
1. Creá un proyecto en Supabase.
2. Abrí **SQL Editor** y ejecutá todo el archivo `supabase/schema.sql`.
3. En **Authentication → Users**, creá manualmente el usuario administrador. No habilites el registro público.
4. Copiá la URL del proyecto y la clave `anon/public` desde Project Settings → API.
5. Pegalas en `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Confirmá que `VITE_WHATSAPP_NUMBER` tenga el número de WhatsApp en formato internacional, solo dígitos. El valor inicial es provisional y debe validarse antes de publicar.
7. Reiniciá `npm run dev`.

La clave `anon/public` está diseñada para usarse en el navegador con Row Level Security activado. **Nunca agregues la `service_role` key al frontend.**

## 4. Panel de administración
El enlace **Acceso administrador** está en el pie de página. Iniciá sesión con el usuario creado en Supabase Authentication. Desde ahí podés:
- Crear, editar y eliminar vehículos.
- Cargar varias fotos.
- Cambiar precio, kilometraje, combustible, transmisión, ubicación y estado.
- Marcar publicaciones destacadas.

Los vehículos con estado “Vendido” se ocultan del catálogo público. Las consultas enviadas desde el formulario quedan en la tabla `leads`, accesible a usuarios autenticados.

## 5. Publicar
1. Subí el proyecto a un repositorio Git privado.
2. Importalo en Vercel o Netlify.
3. Configurá las mismas variables de entorno en el panel del hosting.
4. Publicá y probá catálogo, inicio de sesión, carga de fotos, formulario y WhatsApp desde un celular.
5. Conectá `hsautomotores.com.ar` desde la configuración del hosting y seguí las instrucciones de DNS del registrador del dominio.

## Datos que faltan validar antes de publicarlo
- Confirmar que el número de WhatsApp provisional sea correcto para abrir chats.
- Cargar las fotos, precios y datos reales de cada vehículo.
- Definir la dirección o punto exacto donde se pueden ver los vehículos (por ahora solo se indica Paraná, Entre Ríos).
- Comprar/registrar el dominio `hsautomotores.com.ar` si todavía no está registrado.

## Diseño
Paleta gris claro / gris oscuro con acentos verde lima. El catálogo comienza vacío deliberadamente: no se inventaron publicaciones ni datos de vehículos.
