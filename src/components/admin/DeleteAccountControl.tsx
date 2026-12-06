"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

/**
 * Smazání účtu ze správy, na žádost uživatele.
 *
 * Nevratné, takže to nejde jedním kliknutím: nejdřív se otevře panel,
 * který řekne, co přesně zmizí, a potvrdit jde až po ručním opsání
 * e-mailu účtu. Zkopírovat ho z řádku nad tím by šlo, ale už to je
 * vědomý krok, ne překlik. Stejnou kontrolu dělá i server — rozhraní
 * se dá obejít, endpoint ne.
 *
 * Česky napevno, stejně jako zbytek správy.
 */
export function DeleteAccountControl({
  userId,
  email,
  goalCount,
}: {
  userId: string;
  email: string;
  goalCount: number;
}) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const matches = confirm.trim().toLowerCase() === email.trim().toLowerCase();

  const close = () => {
    setOpen(false);
    setConfirm("");
    setError(null);
  };

  const remove = async () => {
    if (!matches) return;
    setPending(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(MESSAGES[data.error as string] ?? "Nepovedlo se to.");
        setPending(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Nepovedlo se to.");
      setPending(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 block text-xs text-[var(--color-paper-faint)] underline-offset-4 hover:text-[var(--color-danger)] hover:underline"
      >
        Smazat účet…
      </button>
    );
  }

  return (
    <div className="mt-3 min-w-64 max-w-80 rounded-xl border border-[color-mix(in_oklab,var(--color-danger)_50%,transparent)] p-3 text-xs">
      <p className="font-semibold text-[var(--color-danger)]">
        Smazat účet natrvalo
      </p>
      <p className="mt-1.5 leading-relaxed text-[var(--color-paper-dim)]">
        Zmizí účet, {goalCount === 1 ? "1 cíl" : `cíle (${goalCount})`} se
        všemi plány, úkoly a obrázky, profil, přihlášení, oznámení
        i licence Vision Boardu. Běžící předplatné ve Stripu se hned zruší.
        Záznamy o útratě za AI zůstanou bez vazby na člověka. Vrátit to
        nejde.
      </p>

      <label className="mt-3 block text-[var(--color-paper-faint)]">
        Pro potvrzení opiš e-mail účtu
        <span className="mt-0.5 block select-all font-mono text-[var(--color-paper-dim)]">
          {email}
        </span>
        <input
          type="text"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          autoComplete="off"
          spellCheck={false}
          className="mt-1.5 w-full rounded-lg border border-edge bg-scrim px-2.5 py-1.5 text-sm text-[var(--color-paper)]"
        />
      </label>

      {error && <p className="mt-2 text-[var(--color-danger)]">{error}</p>}

      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={remove}
          disabled={pending || !matches}
          className="rounded-full border border-[var(--color-danger)] px-3 py-1 font-medium text-[var(--color-danger)] disabled:opacity-30"
        >
          {pending ? "Mažu…" : "Smazat natrvalo"}
        </button>
        <button
          type="button"
          onClick={close}
          disabled={pending}
          className="rounded-full border border-edge-strong px-3 py-1 text-[var(--color-paper-dim)]"
        >
          Zpět
        </button>
      </div>
    </div>
  );
}

const MESSAGES: Record<string, string> = {
  confirmMismatch: "E-mail nesedí.",
  isAdmin: "Správcovský účet se odsud smazat nedá.",
  notFound: "Účet už neexistuje.",
  generic: "Smazání se nepovedlo — nejspíš selhalo zrušení předplatného ve Stripu. Podrobnosti jsou v logu.",
};
