# Casa Ramirez — POS Polirrubro, Inventario y Administración

Aplicación web completa de Punto de Venta (POS), Control de Stock fraccionado/por bultos y Administración para polirrubro (**Limpieza, Ferretería y Librería**), construida con **Next.js 14 (App Router), TypeScript, Tailwind CSS, Prisma ORM y MySQL / MariaDB**.

## Requisitos previos
1. **MySQL / MariaDB** (por ejemplo, el módulo MySQL incluido en **XAMPP** `C:\xampp`).
2. **Node.js 18 LTS o 20 LTS** (con `npm`).

## Puesta en marcha

### 1. Iniciar MySQL (XAMPP) y crear la base de datos
1. Abrí el **Panel de Control de XAMPP** e iniciá **MySQL** (puerto `3306`).
2. Podés crear la base de datos e importar la estructura directamente desde phpMyAdmin (`http://localhost/phpmyadmin`) usando el archivo [`database/casa_ramirez_schema.sql`](./database/casa_ramirez_schema.sql), **o** dejar que Prisma la sincronice tras crear la base vacía `casa_ramirez`.

### 2. Configurar variables de entorno
Revisá [`.env`](./.env) (por defecto apunta a XAMPP local):
```env
DATABASE_URL="mysql://root:@localhost:3306/casa_ramirez"
AUTH_SECRET="casa-ramirez-pos-secreto-local-2026-cambiar-en-prod"
```

### 3. Instalar dependencias, generar Prisma y cargar datos iniciales
```bash
npm install
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

Abrí `http://localhost:3000` en el navegador.

### Usuarios iniciales (Seed)
- **Administrador:** `admin` / `admin123` (acceso total: costos, rentabilidad, ajustes, usuarios y auditoría)
- **Cajero / Vendedor:** `cajero` / `cajero123` (acceso a POS, consulta de precios, recepción de compras, reposición, clientes y caja)
