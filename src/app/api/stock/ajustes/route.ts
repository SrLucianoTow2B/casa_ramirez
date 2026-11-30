import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { registrarAuditoria } from "@/lib/audit";
import { round3 } from "@/lib/units";

export async function GET() {
  const auth = await requireAuth();
  if ("error" in auth) return auth.error;

  const movimientos = await prisma.movimientoStock.findMany({
    include: {
      producto: { select: { nombre: true, unidad_base: true, rubro: true } },
      usuario: { select: { nombre: true, rol: true } },
    },
    orderBy: { fecha: "desc" },
    take: 100,
  });

  return NextResponse.json({ movimientos });
}

export async function POST(req: Request) {
  const auth = await requireAuth(["ADMINISTRADOR", "DUENO"]);
  if ("error" in auth) return auth.error;

  try {
    const body = await req.json();
    const idProducto = Number(body.id_producto);
    const tipo = String(body.tipo || "");
    const cantidad = round3(Number(body.cantidad));
    const motivo = String(body.motivo || "").trim();

    if (!motivo) {
      return NextResponse.json(
        { error: "El motivo es obligatorio para registrar un ajuste de stock." },
        { status: 400 }
      );
    }

    if (
      ![
        "AJUSTE_MERMA",
        "AJUSTE_ROTURA",
        "CONSUMO_INTERNO",
        "AJUSTE_CONTEO",
        "APERTURA_BULTO",
      ].includes(tipo)
    ) {
      return NextResponse.json(
        { error: "Tipo de ajuste inválido." },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const prod = await tx.producto.findUnique({
        where: { id_producto: idProducto },
      });
      if (!prod) throw new Error("Producto no encontrado.");

      const stockAnterior = Number(prod.stock_actual);
      let stockBultos = prod.stock_bultos_cerrados;
      let stockSuelto = Number(prod.stock_suelto);
      const unidadesPorBulto = Number(prod.unidades_por_bulto);

      if (tipo === "APERTURA_BULTO") {
        const bultosAbrir = Math.max(1, Math.floor(cantidad));
        if (unidadesPorBulto <= 1 || stockBultos < bultosAbrir) {
          throw new Error("No hay bultos cerrados suficientes para abrir.");
        }
        stockBultos -= bultosAbrir;
        stockSuelto = round3(stockSuelto + bultosAbrir * unidadesPorBulto);

        const mov = await tx.movimientoStock.create({
          data: {
            id_producto: idProducto,
            id_usuario: auth.user.id_usuario,
            tipo: "APERTURA_BULTO",
            cantidad_delta: 0,
            stock_anterior: stockAnterior,
            stock_nuevo: stockAnterior,
            motivo: `${motivo} (${bultosAbrir} bulto/s abierto/s)`,
          },
        });

        await tx.producto.update({
          where: { id_producto: idProducto },
          data: {
            stock_bultos_cerrados: stockBultos,
            stock_suelto: stockSuelto,
          },
        });

        return mov;
      }

      // Mermas, roturas y consumo interno siempre restan; AJUSTE_CONTEO fija o ajusta delta
      let delta = 0;
      let stockNuevo = stockAnterior;
      if (tipo === "AJUSTE_CONTEO") {
        if (cantidad < 0) throw new Error("El conteo físico no puede ser negativo.");
        stockNuevo = cantidad;
        delta = round3(stockNuevo - stockAnterior);
        stockBultos = 0;
        stockSuelto = stockNuevo;
      } else {
        if (cantidad <= 0) {
          throw new Error("La cantidad de baja debe ser mayor a cero.");
        }
        delta = round3(-cantidad);
        stockNuevo = round3(Math.max(0, stockAnterior - cantidad));
        stockSuelto = round3(stockSuelto - cantidad);
        if (stockSuelto < 0) {
          stockBultos = 0;
          stockSuelto = stockNuevo;
        }
      }

      await tx.producto.update({
        where: { id_producto: idProducto },
        data: {
          stock_bultos_cerrados: stockBultos,
          stock_suelto: stockSuelto,
          stock_actual: stockNuevo,
        },
      });

      return tx.movimientoStock.create({
        data: {
          id_producto: idProducto,
          id_usuario: auth.user.id_usuario,
          tipo: tipo as
            | "AJUSTE_MERMA"
            | "AJUSTE_ROTURA"
            | "CONSUMO_INTERNO"
            | "AJUSTE_CONTEO",
          cantidad_delta: delta,
          stock_anterior: stockAnterior,
          stock_nuevo: stockNuevo,
          motivo,
        },
      });
    });

    await registrarAuditoria({
      id_usuario: auth.user.id_usuario,
      entidad: "STOCK",
      entidad_id: idProducto,
      accion: tipo,
      detalle: { cantidad, motivo },
    });

    return NextResponse.json({ movimiento: result }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "No se pudo registrar el ajuste.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
