import { NextResponse } from "next/server";
import { getUserById } from "@/lib/users";
import { clearSession, getSession } from "@/lib/session";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }

  const user = await getUserById(session.userId);
  if (!user) {
    await clearSession();
    return NextResponse.json({ error: "Session expired" }, { status: 401 });
  }

  return NextResponse.json({
    userId: user.id,
    email: user.email,
    name: user.name,
  });
}
