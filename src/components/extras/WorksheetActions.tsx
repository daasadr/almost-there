"use client";

import { useState } from "react";

/**
 * Stáhnout a vytisknout pracovní list.
 *
 * Tisk jde jedním klikem: PDF se načte do neviditelného rámu a zavolá
 * se na něm tisk, takže se rovnou otevře dialog tiskárny. Rám povoluje
 * výjimka v `next.config.ts`, jen pro naše soubory a jen na stránce
 * s listem.
 *
 * Na telefonu to nejde — iOS tisk z rámu ignoruje a Android ho ani
 * nenabídne. Tam se PDF otevře v nové kartě, odkud se tiskne
 * i sdílí obvyklou cestou. Stejně se zachová i prohlížeč, kterému
 * tisk z rámu selže.
 */
export function WorksheetActions({
  file,
  name,
  labels,
}: {
  file: string;
  name: string;
  labels: { download: string; print: string; printing: string };
}) {
  const [printing, setPrinting] = useState(false);

  const openInTab = () => window.open(file, "_blank", "noopener");

  const print = () => {
    if (window.matchMedia("(pointer: coarse)").matches) {
      openInTab();
      return;
    }

    setPrinting(true);
    const frame = document.createElement("iframe");
    // Ne `display: none` — skrytému rámu Chrome PDF nevykreslí a tisk
    // pak vyjde prázdný.
    frame.style.cssText =
      "position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none";
    frame.src = file;
    frame.onload = () => {
      // Prohlížeč potřebuje chvilku, než PDF v rámu vykreslí. Bez ní
      // se dialog tisku otevře nad prázdnou stránkou.
      window.setTimeout(() => {
        try {
          frame.contentWindow?.focus();
          frame.contentWindow?.print();
        } catch {
          openInTab();
        } finally {
          setPrinting(false);
        }
      }, 400);
      // Rám zůstane, dokud je otevřený dialog tisku; pak ho uklidí.
      window.setTimeout(() => frame.remove(), 120_000);
    };
    document.body.appendChild(frame);
  };

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a
        href={file}
        download={name}
        className="btn-primary !px-7 !py-3.5 text-base"
      >
        <DownloadIcon />
        {labels.download}
      </a>
      <button
        type="button"
        onClick={print}
        disabled={printing}
        className="btn-secondary !px-6 !py-3.5 text-base"
      >
        <PrintIcon />
        {printing ? labels.printing : labels.print}
      </button>
    </div>
  );
}

function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2">
      <path d="M12 4v11" strokeLinecap="round" />
      <path d="m7 10 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 19h14" strokeLinecap="round" />
    </svg>
  );
}

function PrintIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5 fill-none stroke-current stroke-2">
      <path d="M7 9V4h10v5" strokeLinejoin="round" />
      <rect x="4" y="9" width="16" height="8" rx="2" />
      <path d="M7 14h10v6H7z" strokeLinejoin="round" />
    </svg>
  );
}
