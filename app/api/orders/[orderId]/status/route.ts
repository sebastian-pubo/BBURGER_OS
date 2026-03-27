import { NextResponse } from "next/server";
import type { OrderStatus } from "@/lib/domain";
import { updateServerOrderStatus } from "@/lib/server/order-repository";

export const runtime = "nodejs";

export async function PATCH(request: Request, context: { params: Promise<{ orderId: string }> }) {
  try {
    const { orderId } = await context.params;
    const payload = (await request.json()) as { status: OrderStatus };
    const order = await updateServerOrderStatus(orderId, payload.status);
    return NextResponse.json(order);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unable to update order" }, { status: 500 });
  }
}
