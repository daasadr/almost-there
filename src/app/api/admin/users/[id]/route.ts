import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/lib/db";
import { isAdminEmail, requireAdmin } from "@/lib/admin/guard";
import { recordAdminAction } from "@/lib/admin/audit";
import { deleteAccount } from "@/lib/account/delete";

export const runtime = "nodejs";

const bodySchema = z.object({
  /** E-mail mazaného účtu, opsaný ručně. */
  confirm: z.string().max(320),
});

/**
 * Smazání účtu ze správy — pro žádosti o výmaz, které přijdou e-mailem
 * nebo hlášením místo tlačítka v aplikaci.
 *
 * Je to nevratné, takže pojistky jsou na serveru, ne jen v rozhraní:
 *  - v těle musí přijít e-mail mazaného účtu; překlik v tabulce
 *    o řádek vedle tak neprojde, protože e-mail nebude sedět,
 *  - správcovský účet se smazat nedá — tudy by se dal zamknout přístup
 *    do správy,
 *  - zásah se zapíše do auditu. Bez e-mailu: výmaz má smazat i jeho
 *    a záznam „kdy a kdo" na doložení stačí.
 *
 * Maže se stejnou cestou jako z účtu uživatele (`deleteAccount`), aby
 * výmaz ze správy nemohl být méně důkladný než ten vlastní.
 */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const guard = await requireAdmin();
  if (!guard.ok) return guard.response;

  const { id } = await params;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "generic" }, { status: 400 });
  }
  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "generic" }, { status: 400 });
  }

  const user = await db.user.findUnique({
    where: { id },
    select: { id: true, email: true },
  });
  if (!user) {
    return NextResponse.json({ ok: false, error: "notFound" }, { status: 404 });
  }

  if (isAdminEmail(user.email) || user.id === guard.admin.id) {
    return NextResponse.json({ ok: false, error: "isAdmin" }, { status: 409 });
  }

  if (
    parsed.data.confirm.trim().toLowerCase() !== user.email.trim().toLowerCase()
  ) {
    return NextResponse.json(
      { ok: false, error: "confirmMismatch" },
      { status: 400 },
    );
  }

  try {
    await deleteAccount(user.id);
  } catch (error) {
    console.error("[admin] smazání účtu selhalo", user.id, error);
    return NextResponse.json({ ok: false, error: "generic" }, { status: 502 });
  }

  await recordAdminAction({
    adminEmail: guard.admin.email,
    action: "DELETE_ACCOUNT",
    targetUserId: user.id,
  });

  return NextResponse.json({ ok: true });
}
