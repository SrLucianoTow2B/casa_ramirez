-- ============================================================================
-- Casa Ramirez POS - Esquema Completo para MySQL 8.0 / MariaDB 10.11 (XAMPP)
-- Rubros: Limpieza, Ferretería y Librería
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `casa_ramirez`
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `casa_ramirez`;

SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `comprobantes`;
DROP TABLE IF EXISTS `cobros_fiado`;
DROP TABLE IF EXISTS `detalle_ventas`;
DROP TABLE IF EXISTS `pagos_venta`;
DROP TABLE IF EXISTS `ventas`;
DROP TABLE IF EXISTS `turnos_caja`;
DROP TABLE IF EXISTS `clientes`;
DROP TABLE IF EXISTS `movimientos_stock`;
DROP TABLE IF EXISTS `detalle_compras`;
DROP TABLE IF EXISTS `compras`;
DROP TABLE IF EXISTS `productos`;
DROP TABLE IF EXISTS `proveedores`;
DROP TABLE IF EXISTS `categorias`;
DROP TABLE IF EXISTS `auditoria_logs`;
DROP TABLE IF EXISTS `usuarios`;
DROP TABLE IF EXISTS `sucursales`;

SET FOREIGN_KEY_CHECKS = 1;

CREATE TABLE `sucursales` (
  `id_sucursal` INT NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(80) NOT NULL,
  `direccion` VARCHAR(150) DEFAULT NULL,
  `cuit` VARCHAR(20) DEFAULT NULL,
  `telefono` VARCHAR(30) DEFAULT NULL,
  PRIMARY KEY (`id_sucursal`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `usuarios` (
  `id_usuario` INT NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(80) NOT NULL,
  `username` VARCHAR(50) NOT NULL,
  `clave_hash` VARCHAR(255) NOT NULL,
  `rol` ENUM('ADMINISTRADOR','CAJERO','DUENO') NOT NULL DEFAULT 'CAJERO',
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `id_sucursal` INT NOT NULL DEFAULT 1,
  `creado_en` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id_usuario`),
  UNIQUE KEY `usuarios_username_key` (`username`),
  KEY `usuarios_id_sucursal_idx` (`id_sucursal`),
  CONSTRAINT `usuarios_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `sucursales` (`id_sucursal`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `auditoria_logs` (
  `id_log` INT NOT NULL AUTO_INCREMENT,
  `id_usuario` INT NOT NULL,
  `entidad` VARCHAR(50) NOT NULL,
  `entidad_id` INT NOT NULL,
  `accion` VARCHAR(50) NOT NULL,
  `detalle_json` TEXT DEFAULT NULL,
  `fecha` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id_log`),
  KEY `auditoria_logs_id_usuario_idx` (`id_usuario`),
  KEY `auditoria_logs_entidad_entidad_id_idx` (`entidad`, `entidad_id`),
  KEY `auditoria_logs_fecha_idx` (`fecha`),
  CONSTRAINT `auditoria_logs_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `categorias` (
  `id_categoria` INT NOT NULL AUTO_INCREMENT,
  `rubro` ENUM('LIMPIEZA','FERRETERIA','LIBRERIA') NOT NULL,
  `nombre` VARCHAR(80) NOT NULL,
  PRIMARY KEY (`id_categoria`),
  UNIQUE KEY `categorias_rubro_nombre_key` (`rubro`, `nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `proveedores` (
  `id_proveedor` INT NOT NULL AUTO_INCREMENT,
  `razon_social` VARCHAR(120) NOT NULL,
  `cuit` VARCHAR(15) DEFAULT NULL,
  `telefono` VARCHAR(30) DEFAULT NULL,
  `whatsapp` VARCHAR(30) DEFAULT NULL,
  `contacto` VARCHAR(80) DEFAULT NULL,
  `rubro_principal` ENUM('LIMPIEZA','FERRETERIA','LIBRERIA','MIXTO') NOT NULL DEFAULT 'MIXTO',
  `notas` TEXT DEFAULT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_proveedor`),
  UNIQUE KEY `proveedores_cuit_key` (`cuit`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `productos` (
  `id_producto` INT NOT NULL AUTO_INCREMENT,
  `codigo_barra` VARCHAR(50) DEFAULT NULL,
  `sku` VARCHAR(50) DEFAULT NULL,
  `nombre` VARCHAR(120) NOT NULL,
  `rubro` ENUM('LIMPIEZA','FERRETERIA','LIBRERIA') NOT NULL,
  `id_categoria` INT DEFAULT NULL,
  `id_proveedor` INT DEFAULT NULL,
  `unidad_base` ENUM('UN','KG','LT','MT') NOT NULL DEFAULT 'UN',
  `permite_fraccion` TINYINT(1) NOT NULL DEFAULT 0,
  `unidad_compra` ENUM('UN','KG','LT','MT','PACK','CAJA') NOT NULL DEFAULT 'UN',
  `unidades_por_bulto` DECIMAL(12,3) NOT NULL DEFAULT 1.000,
  `stock_bultos_cerrados` INT NOT NULL DEFAULT 0,
  `stock_suelto` DECIMAL(12,3) NOT NULL DEFAULT 0.000,
  `stock_actual` DECIMAL(12,3) NOT NULL DEFAULT 0.000,
  `stock_minimo` DECIMAL(12,3) NOT NULL DEFAULT 5.000,
  `precio_costo` DECIMAL(12,2) NOT NULL,
  `margen_ganancia` DECIMAL(6,2) DEFAULT NULL,
  `precio_venta` DECIMAL(12,2) NOT NULL,
  `precio_bulto` DECIMAL(12,2) DEFAULT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `actualizado_en` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id_producto`),
  UNIQUE KEY `productos_codigo_barra_key` (`codigo_barra`),
  UNIQUE KEY `productos_sku_key` (`sku`),
  KEY `productos_nombre_idx` (`nombre`),
  KEY `productos_rubro_idx` (`rubro`),
  KEY `productos_id_categoria_idx` (`id_categoria`),
  KEY `productos_id_proveedor_idx` (`id_proveedor`),
  CONSTRAINT `productos_id_categoria_fkey` FOREIGN KEY (`id_categoria`) REFERENCES `categorias` (`id_categoria`),
  CONSTRAINT `productos_id_proveedor_fkey` FOREIGN KEY (`id_proveedor`) REFERENCES `proveedores` (`id_proveedor`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `compras` (
  `id_compra` INT NOT NULL AUTO_INCREMENT,
  `id_proveedor` INT NOT NULL,
  `id_usuario` INT NOT NULL,
  `tipo_comprobante` ENUM('FACTURA','REMITO','NOTA_CREDITO') NOT NULL DEFAULT 'FACTURA',
  `numero_comprobante` VARCHAR(40) DEFAULT NULL,
  `fecha` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `total` DECIMAL(12,2) NOT NULL,
  `observaciones` TEXT DEFAULT NULL,
  PRIMARY KEY (`id_compra`),
  KEY `compras_id_proveedor_idx` (`id_proveedor`),
  KEY `compras_id_usuario_idx` (`id_usuario`),
  KEY `compras_fecha_idx` (`fecha`),
  CONSTRAINT `compras_id_proveedor_fkey` FOREIGN KEY (`id_proveedor`) REFERENCES `proveedores` (`id_proveedor`),
  CONSTRAINT `compras_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `detalle_compras` (
  `id_detalle_compra` INT NOT NULL AUTO_INCREMENT,
  `id_compra` INT NOT NULL,
  `id_producto` INT NOT NULL,
  `unidad_ingresada` ENUM('UN','KG','LT','MT','PACK','CAJA') NOT NULL,
  `cantidad` DECIMAL(12,3) NOT NULL,
  `factor_conversion` DECIMAL(12,3) NOT NULL DEFAULT 1.000,
  `costo_unitario_base` DECIMAL(12,2) NOT NULL,
  `recalculo_precio_venta` TINYINT(1) NOT NULL DEFAULT 0,
  `subtotal` DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (`id_detalle_compra`),
  KEY `detalle_compras_id_compra_idx` (`id_compra`),
  KEY `detalle_compras_id_producto_idx` (`id_producto`),
  CONSTRAINT `detalle_compras_id_compra_fkey` FOREIGN KEY (`id_compra`) REFERENCES `compras` (`id_compra`) ON DELETE CASCADE,
  CONSTRAINT `detalle_compras_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `productos` (`id_producto`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `movimientos_stock` (
  `id_movimiento` INT NOT NULL AUTO_INCREMENT,
  `id_producto` INT NOT NULL,
  `id_usuario` INT NOT NULL,
  `tipo` ENUM('COMPRA','VENTA','ANULACION_VENTA','AJUSTE_MERMA','AJUSTE_ROTURA','CONSUMO_INTERNO','AJUSTE_CONTEO','APERTURA_BULTO','INVENTARIO_INICIAL') NOT NULL,
  `cantidad_delta` DECIMAL(12,3) NOT NULL,
  `stock_anterior` DECIMAL(12,3) NOT NULL,
  `stock_nuevo` DECIMAL(12,3) NOT NULL,
  `motivo` VARCHAR(255) DEFAULT NULL,
  `referencia_tipo` VARCHAR(30) DEFAULT NULL,
  `referencia_id` INT DEFAULT NULL,
  `fecha` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id_movimiento`),
  KEY `movimientos_stock_id_producto_idx` (`id_producto`),
  KEY `movimientos_stock_id_usuario_idx` (`id_usuario`),
  KEY `movimientos_stock_tipo_idx` (`tipo`),
  KEY `movimientos_stock_fecha_idx` (`fecha`),
  CONSTRAINT `movimientos_stock_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `productos` (`id_producto`),
  CONSTRAINT `movimientos_stock_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `clientes` (
  `id_cliente` INT NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(100) NOT NULL,
  `telefono` VARCHAR(30) DEFAULT NULL,
  `cuit_cuil` VARCHAR(15) DEFAULT NULL,
  `condicion_iva` ENUM('CONSUMIDOR_FINAL','RESPONSABLE_INSCRIPTO','MONOTRIBUTO','EXENTO') NOT NULL DEFAULT 'CONSUMIDOR_FINAL',
  `saldo_fiado` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `limite_credito` DECIMAL(12,2) DEFAULT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id_cliente`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `turnos_caja` (
  `id_turno` INT NOT NULL AUTO_INCREMENT,
  `id_sucursal` INT NOT NULL DEFAULT 1,
  `id_usuario_apertura` INT NOT NULL,
  `id_usuario_cierre` INT DEFAULT NULL,
  `fecha_apertura` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `fecha_cierre` DATETIME(3) DEFAULT NULL,
  `monto_inicial` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `monto_esperado_efectivo` DECIMAL(12,2) DEFAULT NULL,
  `monto_real_efectivo` DECIMAL(12,2) DEFAULT NULL,
  `diferencia` DECIMAL(12,2) DEFAULT NULL,
  `estado` ENUM('ABIERTA','CERRADA') NOT NULL DEFAULT 'ABIERTA',
  `observaciones` TEXT DEFAULT NULL,
  PRIMARY KEY (`id_turno`),
  KEY `turnos_caja_id_sucursal_idx` (`id_sucursal`),
  KEY `turnos_caja_estado_idx` (`estado`),
  KEY `turnos_caja_fecha_apertura_idx` (`fecha_apertura`),
  CONSTRAINT `turnos_caja_id_sucursal_fkey` FOREIGN KEY (`id_sucursal`) REFERENCES `sucursales` (`id_sucursal`),
  CONSTRAINT `turnos_caja_id_usuario_apertura_fkey` FOREIGN KEY (`id_usuario_apertura`) REFERENCES `usuarios` (`id_usuario`),
  CONSTRAINT `turnos_caja_id_usuario_cierre_fkey` FOREIGN KEY (`id_usuario_cierre`) REFERENCES `usuarios` (`id_usuario`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `ventas` (
  `id_venta` INT NOT NULL AUTO_INCREMENT,
  `numero_ticket` VARCHAR(30) NOT NULL,
  `fecha` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `id_usuario` INT NOT NULL,
  `id_cliente` INT DEFAULT NULL,
  `id_turno` INT DEFAULT NULL,
  `subtotal` DECIMAL(12,2) NOT NULL,
  `descuento` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `total` DECIMAL(12,2) NOT NULL,
  `estado` ENUM('COMPLETADA','ANULADA') NOT NULL DEFAULT 'COMPLETADA',
  PRIMARY KEY (`id_venta`),
  UNIQUE KEY `ventas_numero_ticket_key` (`numero_ticket`),
  KEY `ventas_fecha_idx` (`fecha`),
  KEY `ventas_id_usuario_idx` (`id_usuario`),
  KEY `ventas_id_cliente_idx` (`id_cliente`),
  KEY `ventas_id_turno_idx` (`id_turno`),
  CONSTRAINT `ventas_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`),
  CONSTRAINT `ventas_id_cliente_fkey` FOREIGN KEY (`id_cliente`) REFERENCES `clientes` (`id_cliente`),
  CONSTRAINT `ventas_id_turno_fkey` FOREIGN KEY (`id_turno`) REFERENCES `turnos_caja` (`id_turno`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `pagos_venta` (
  `id_pago` INT NOT NULL AUTO_INCREMENT,
  `id_venta` INT NOT NULL,
  `metodo_pago` ENUM('EFECTIVO','TRANSFERENCIA','DEBITO','CREDITO','CUENTA_CORRIENTE') NOT NULL,
  `monto` DECIMAL(12,2) NOT NULL,
  `referencia` VARCHAR(80) DEFAULT NULL,
  PRIMARY KEY (`id_pago`),
  KEY `pagos_venta_id_venta_idx` (`id_venta`),
  KEY `pagos_venta_metodo_pago_idx` (`metodo_pago`),
  CONSTRAINT `pagos_venta_id_venta_fkey` FOREIGN KEY (`id_venta`) REFERENCES `ventas` (`id_venta`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `detalle_ventas` (
  `id_detalle` INT NOT NULL AUTO_INCREMENT,
  `id_venta` INT NOT NULL,
  `id_producto` INT NOT NULL,
  `unidad_vendida` ENUM('UN','KG','GR','LT','ML','MT','CM','PACK','CAJA') NOT NULL,
  `cantidad_ingresada` DECIMAL(12,3) NOT NULL,
  `cantidad_base` DECIMAL(12,3) NOT NULL,
  `precio_unitario_venta` DECIMAL(12,2) NOT NULL,
  `costo_unitario_historico` DECIMAL(12,2) NOT NULL,
  `subtotal` DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (`id_detalle`),
  KEY `detalle_ventas_id_venta_idx` (`id_venta`),
  KEY `detalle_ventas_id_producto_idx` (`id_producto`),
  CONSTRAINT `detalle_ventas_id_venta_fkey` FOREIGN KEY (`id_venta`) REFERENCES `ventas` (`id_venta`) ON DELETE CASCADE,
  CONSTRAINT `detalle_ventas_id_producto_fkey` FOREIGN KEY (`id_producto`) REFERENCES `productos` (`id_producto`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `cobros_fiado` (
  `id_cobro` INT NOT NULL AUTO_INCREMENT,
  `id_cliente` INT NOT NULL,
  `id_usuario` INT NOT NULL,
  `id_turno` INT DEFAULT NULL,
  `fecha` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `monto` DECIMAL(12,2) NOT NULL,
  `metodo_pago` ENUM('EFECTIVO','TRANSFERENCIA','DEBITO','CREDITO','CUENTA_CORRIENTE') NOT NULL,
  PRIMARY KEY (`id_cobro`),
  KEY `cobros_fiado_id_cliente_idx` (`id_cliente`),
  KEY `cobros_fiado_id_usuario_idx` (`id_usuario`),
  KEY `cobros_fiado_id_turno_idx` (`id_turno`),
  CONSTRAINT `cobros_fiado_id_cliente_fkey` FOREIGN KEY (`id_cliente`) REFERENCES `clientes` (`id_cliente`),
  CONSTRAINT `cobros_fiado_id_usuario_fkey` FOREIGN KEY (`id_usuario`) REFERENCES `usuarios` (`id_usuario`),
  CONSTRAINT `cobros_fiado_id_turno_fkey` FOREIGN KEY (`id_turno`) REFERENCES `turnos_caja` (`id_turno`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `comprobantes` (
  `id_comprobante` INT NOT NULL AUTO_INCREMENT,
  `id_venta` INT NOT NULL,
  `tipo_comprobante` ENUM('TICKET','FACTURA_A','FACTURA_B','FACTURA_C') NOT NULL DEFAULT 'TICKET',
  `numero_comprobante` VARCHAR(30) NOT NULL,
  `cae` VARCHAR(50) DEFAULT NULL,
  `vencimiento_cae` DATE DEFAULT NULL,
  PRIMARY KEY (`id_comprobante`),
  UNIQUE KEY `comprobantes_numero_comprobante_key` (`numero_comprobante`),
  KEY `comprobantes_id_venta_idx` (`id_venta`),
  CONSTRAINT `comprobantes_id_venta_fkey` FOREIGN KEY (`id_venta`) REFERENCES `ventas` (`id_venta`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Sucursal inicial (tomada de casa_ramirez)
INSERT INTO `sucursales` (`id_sucursal`, `nombre`, `direccion`, `cuit`, `telefono`)
VALUES (1, 'Casa Ramirez', 'Direccion Principal', '20-30405060-7', '11-4567-8900');
