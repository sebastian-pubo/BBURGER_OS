import { NextResponse } from "next/server";
import { clearServerOrders, createServerOrder, listOrdersState } from "@/lib/server/order-repository";
import type { CreateOrderInput } from "@/lib/orders";

export const runtime = "nodejs";

export async function GET() {
  try {
    const state = await listOrdersState();
    return NextResponse.json(state);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to read orders" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as CreateOrderInput;
    const order = await createServerOrder(input);
    return NextResponse.json(order, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to create order" }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    await clearServerOrders();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to clear orders" }, { status: 500 });
  }
}
