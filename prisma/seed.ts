import { PrismaClient } from "@prisma/client";
import { scryptSync, randomBytes } from "crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

async function main() {
  const sucursal = await prisma.sucursal.upsert({
    where: { id_sucursal: 1 },
    update: {},
    create: {
      id_sucursal: 1,
      nombre: "Casa Ramirez",
      direccion: "Direccion Principal",
      cuit: "20-30405060-7",
      telefono: "11-4567-8900",
    },
  });

  const admin = await prisma.usuario.upsert({
    where: { username: "admin" },
    update: {},
    create: {
      nombre: "Administrador General",
      username: "admin",
      clave_hash: hashPassword("admin123"),
      rol: "ADMINISTRADOR",
      id_sucursal: sucursal.id_sucursal,
      activo: true,
    },
  });

  await prisma.usuario.upsert({
    where: { username: "cajero" },
    update: {},
    create: {
      nombre: "Cajero Mostrador",
      username: "cajero",
      clave_hash: hashPassword("cajero123"),
      rol: "CAJERO",
      id_sucursal: sucursal.id_sucursal,
      activo: true,
    },
  });

  const categoriasData = [
    { rubro: "LIMPIEZA" as const, nombre: "Químicos Sueltos" },
    { rubro: "LIMPIEZA" as const, nombre: "Escobas y Accesorios" },
    { rubro: "FERRETERIA" as const, nombre: "Tornillería y Fijaciones" },
    { rubro: "FERRETERIA" as const, nombre: "Cables y Mangueras" },
    { rubro: "FERRETERIA" as const, nombre: "Herramientas Manuales" },
    { rubro: "LIBRERIA" as const, nombre: "Papelería y Resmas" },
    { rubro: "LIBRERIA" as const, nombre: "Escritura y Escolar" },
  ];

  const categorias: Record<string, number> = {};
  for (const cat of categoriasData) {
    const row = await prisma.categoria.upsert({
      where: { rubro_nombre: { rubro: cat.rubro, nombre: cat.nombre } },
      update: {},
      create: cat,
    });
    categorias[`${cat.rubro}:${cat.nombre}`] = row.id_categoria;
  }

  const provLimpieza = await prisma.proveedor.upsert({
    where: { cuit: "30-71111111-9" },
    update: {},
    create: {
      razon_social: "Química del Sur S.R.L.",
      cuit: "30-71111111-9",
      telefono: "11-4222-1000",
      whatsapp: "5491142221000",
      contacto: "Martín Gómez",
      rubro_principal: "LIMPIEZA",
    },
  });

  const provFerreteria = await prisma.proveedor.upsert({
    where: { cuit: "30-72222222-5" },
    update: {},
    create: {
      razon_social: "Distribuidora Bulonera Central S.A.",
      cuit: "30-72222222-5",
      telefono: "11-4333-2000",
      whatsapp: "5491143332000",
      contacto: "Laura Fernández",
      rubro_principal: "FERRETERIA",
    },
  });

  const provLibreria = await prisma.proveedor.upsert({
    where: { cuit: "30-73333333-1" },
    update: {},
    create: {
      razon_social: "Papelera Mayorista Del Plata",
      cuit: "30-73333333-1",
      telefono: "11-4444-3000",
      whatsapp: "5491144443000",
      contacto: "Carlos Ruiz",
      rubro_principal: "LIBRERIA",
    },
  });

  const productosSeed = [
    // LIMPIEZA
    {
      codigo_barra: "7790001000011",
      sku: "LIMP-LAV-LT",
      nombre: "Lavandina Concentrada Suelta",
      rubro: "LIMPIEZA" as const,
      id_categoria: categorias["LIMPIEZA:Químicos Sueltos"],
      id_proveedor: provLimpieza.id_proveedor,
      unidad_base: "LT" as const,
      permite_fraccion: true,
      unidad_compra: "LT" as const,
      unidades_por_bulto: 1,
      stock_bultos_cerrados: 0,
      stock_suelto: 45.5,
      stock_actual: 45.5,
      stock_minimo: 15,
      precio_costo: 450,
      margen_ganancia: 60,
      precio_venta: 720,
    },
    {
      codigo_barra: "7790001000028",
      sku: "LIMP-JAB-KG",
      nombre: "Jabón en Polvo Baja Espuma Suelto",
      rubro: "LIMPIEZA" as const,
      id_categoria: categorias["LIMPIEZA:Químicos Sueltos"],
      id_proveedor: provLimpieza.id_proveedor,
      unidad_base: "KG" as const,
      permite_fraccion: true,
      unidad_compra: "KG" as const,
      unidades_por_bulto: 1,
      stock_bultos_cerrados: 0,
      stock_suelto: 18.75,
      stock_actual: 18.75,
      stock_minimo: 10,
      precio_costo: 1400,
      margen_ganancia: 50,
      precio_venta: 2100,
    },
    {
      codigo_barra: "7790001000035",
      sku: "LIMP-ESC-UN",
      nombre: "Escoba Plástica Reforzada 5 Hileras",
      rubro: "LIMPIEZA" as const,
      id_categoria: categorias["LIMPIEZA:Escobas y Accesorios"],
      id_proveedor: provLimpieza.id_proveedor,
      unidad_base: "UN" as const,
      permite_fraccion: false,
      unidad_compra: "PACK" as const,
      unidades_por_bulto: 6,
      stock_bultos_cerrados: 1,
      stock_suelto: 2,
      stock_actual: 8,
      stock_minimo: 10, // En alerta de reposición para probar el módulo
      precio_costo: 2200,
      margen_ganancia: 45,
      precio_venta: 3190,
      precio_bulto: 18000,
    },
    // FERRETERÍA
    {
      codigo_barra: "7790002000018",
      sku: "FERR-CLV-KG",
      nombre: "Clavos Punta París 2'' Sueltos",
      rubro: "FERRETERIA" as const,
      id_categoria: categorias["FERRETERIA:Tornillería y Fijaciones"],
      id_proveedor: provFerreteria.id_proveedor,
      unidad_base: "KG" as const,
      permite_fraccion: true,
      unidad_compra: "KG" as const,
      unidades_por_bulto: 1,
      stock_bultos_cerrados: 0,
      stock_suelto: 12.5,
      stock_actual: 12.5,
      stock_minimo: 5,
      precio_costo: 2800,
      margen_ganancia: 55,
      precio_venta: 4340,
    },
    {
      codigo_barra: "7790002000025",
      sku: "FERR-TOR-CJ100",
      nombre: "Tornillo Autoperforante T1 Punta Aguja (Caja x100)",
      rubro: "FERRETERIA" as const,
      id_categoria: categorias["FERRETERIA:Tornillería y Fijaciones"],
      id_proveedor: provFerreteria.id_proveedor,
      unidad_base: "UN" as const,
      permite_fraccion: false,
      unidad_compra: "CAJA" as const,
      unidades_por_bulto: 100,
      stock_bultos_cerrados: 3,
      stock_suelto: 25,
      stock_actual: 325,
      stock_minimo: 100,
      precio_costo: 35,
      margen_ganancia: 100,
      precio_venta: 70,
      precio_bulto: 6200,
    },
    {
      codigo_barra: "7790002000032",
      sku: "FERR-CAB-MT",
      nombre: "Cable Unipolar 2.5mm Normalizado",
      rubro: "FERRETERIA" as const,
      id_categoria: categorias["FERRETERIA:Cables y Mangueras"],
      id_proveedor: provFerreteria.id_proveedor,
      unidad_base: "MT" as const,
      permite_fraccion: true,
      unidad_compra: "MT" as const,
      unidades_por_bulto: 1,
      stock_bultos_cerrados: 0,
      stock_suelto: 85,
      stock_actual: 85,
      stock_minimo: 30,
      precio_costo: 680,
      margen_ganancia: 50,
      precio_venta: 1020,
    },
    {
      codigo_barra: "7790002000049",
      sku: "FERR-AGU-LT",
      nombre: "Aguarrás Mineral Suelto",
      rubro: "FERRETERIA" as const,
      id_categoria: categorias["FERRETERIA:Herramientas Manuales"],
      id_proveedor: provFerreteria.id_proveedor,
      unidad_base: "LT" as const,
      permite_fraccion: true,
      unidad_compra: "LT" as const,
      unidades_por_bulto: 1,
      stock_bultos_cerrados: 0,
      stock_suelto: 4,
      stock_actual: 4,
      stock_minimo: 8, // En alerta de reposición
      precio_costo: 2100,
      margen_ganancia: 50,
      precio_venta: 3150,
    },
    // LIBRERÍA
    {
      codigo_barra: "7790003000015",
      sku: "LIB-CUAD-UN",
      nombre: "Cuaderno Tapa Dura A4 84 Hojas Rayado",
      rubro: "LIBRERIA" as const,
      id_categoria: categorias["LIBRERIA:Papelería y Resmas"],
      id_proveedor: provLibreria.id_proveedor,
      unidad_base: "UN" as const,
      permite_fraccion: false,
      unidad_compra: "PACK" as const,
      unidades_por_bulto: 10,
      stock_bultos_cerrados: 2,
      stock_suelto: 4,
      stock_actual: 24,
      stock_minimo: 10,
      precio_costo: 2600,
      margen_ganancia: 50,
      precio_venta: 3900,
      precio_bulto: 36000,
    },
    {
      codigo_barra: "7790003000022",
      sku: "LIB-LAP-CJ12",
      nombre: "Lápiz Negro HB N°2 (Caja x12)",
      rubro: "LIBRERIA" as const,
      id_categoria: categorias["LIBRERIA:Escritura y Escolar"],
      id_proveedor: provLibreria.id_proveedor,
      unidad_base: "UN" as const,
      permite_fraccion: false,
      unidad_compra: "CAJA" as const,
      unidades_por_bulto: 12,
      stock_bultos_cerrados: 4,
      stock_suelto: 3,
      stock_actual: 51,
      stock_minimo: 24,
      precio_costo: 220,
      margen_ganancia: 80,
      precio_venta: 396,
      precio_bulto: 4400,
    },
    {
      codigo_barra: "7790003000039",
      sku: "LIB-CONT-MT",
      nombre: "Papel Contac Transparente x Metro",
      rubro: "LIBRERIA" as const,
      id_categoria: categorias["LIBRERIA:Papelería y Resmas"],
      id_proveedor: provLibreria.id_proveedor,
      unidad_base: "MT" as const,
      permite_fraccion: true,
      unidad_compra: "MT" as const,
      unidades_por_bulto: 1,
      stock_bultos_cerrados: 0,
      stock_suelto: 9.5,
      stock_actual: 9.5,
      stock_minimo: 10, // En alerta de reposición
      precio_costo: 900,
      margen_ganancia: 65,
      precio_venta: 1485,
    },
  ];

  for (const prod of productosSeed) {
    const existing = await prisma.producto.findUnique({
      where: { codigo_barra: prod.codigo_barra },
    });
    if (!existing) {
      const created = await prisma.producto.create({ data: prod });
      await prisma.movimientoStock.create({
        data: {
          id_producto: created.id_producto,
          id_usuario: admin.id_usuario,
          tipo: "INVENTARIO_INICIAL",
          cantidad_delta: prod.stock_actual,
          stock_anterior: 0,
          stock_nuevo: prod.stock_actual,
          motivo: "Carga inicial de inventario",
        },
      });
    }
  }

  const clienteCount = await prisma.cliente.count();
  if (clienteCount === 0) {
    await prisma.cliente.createMany({
      data: [
        {
          nombre: "Consumidor Final",
          condicion_iva: "CONSUMIDOR_FINAL",
          saldo_fiado: 0,
        },
        {
          nombre: "Constructora Norte S.R.L.",
          telefono: "11-5555-8899",
          cuit_cuil: "30-70987654-3",
          condicion_iva: "RESPONSABLE_INSCRIPTO",
          saldo_fiado: 15400,
          limite_credito: 150000,
        },
      ],
    });
  }

  console.log("Seed de Casa Ramirez completado.");
}

main()
  .catch((err) => {
    console.error("Error en seed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
