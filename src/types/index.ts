export type RolUsuarioType = "ADMINISTRADOR" | "CAJERO" | "DUENO";
export type RubroType = "LIMPIEZA" | "FERRETERIA" | "LIBRERIA";
export type UnidadBaseType = "UN" | "KG" | "LT" | "MT";
export type UnidadCompraType = "UN" | "KG" | "LT" | "MT" | "PACK" | "CAJA";
export type UnidadVentaType =
  | "UN"
  | "KG"
  | "GR"
  | "LT"
  | "ML"
  | "MT"
  | "CM"
  | "PACK"
  | "CAJA";

export type MetodoPagoType =
  | "EFECTIVO"
  | "TRANSFERENCIA"
  | "DEBITO"
  | "CREDITO"
  | "CUENTA_CORRIENTE";

export interface SessionUser {
  id_usuario: number;
  nombre: string;
  username: string;
  rol: RolUsuarioType;
  id_sucursal: number;
}

export interface ProductDTO {
  id_producto: number;
  codigo_barra: string | null;
  sku: string | null;
  nombre: string;
  rubro: RubroType;
  id_categoria: number | null;
  categoria_nombre?: string | null;
  id_proveedor: number | null;
  proveedor_nombre?: string | null;
  unidad_base: UnidadBaseType;
  permite_fraccion: boolean;
  unidad_compra: UnidadCompraType;
  unidades_por_bulto: number;
  stock_bultos_cerrados: number;
  stock_suelto: number;
  stock_actual: number;
  stock_minimo: number;
  precio_costo: number;
  margen_ganancia: number | null;
  precio_venta: number;
  precio_bulto: number | null;
  activo: boolean;
}
