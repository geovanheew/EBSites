"use client";

import React from "react";
import type { ConsolidatedDay, ConsolidatedRole, ConsolidatedSlot } from "@/lib/roster";
import { formatMilitaryFullDate } from "@/lib/dates";

export interface AdtConfig {
  orgLine1: string;
  orgLine2: string;
  orgLine3: string;
  orgLine4: string;
  city: string;
  defaultPreamble: string;
  commanderName: string;
  commanderRank: string;
  commanderRole: string;
}

export interface AdtMeta {
  number: string;
  biNumber: string;
  customHeaderLine?: string | null;
  publicationDate: string;
  part2Instruction: string;
  part3General: string;
  part4Justice: string;
}

interface Props {
  config: AdtConfig;
  meta: AdtMeta;
  days: ConsolidatedDay[];
  highlightQuery?: string;
  onSlotClick?: (date: string, role: ConsolidatedRole, slot: ConsolidatedSlot) => void;
}

function CoatOfArmsSVG() {
  return (
    <svg
      viewBox="0 0 80 80"
      className="h-12 w-12 mx-auto mb-1 text-zinc-900"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Stylized Brazilian Armed Forces / Republic Crest */}
      <circle cx="40" cy="40" r="34" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
      <polygon
        points="40,10 47,30 68,30 51,42 57,62 40,50 23,62 29,42 12,30 33,30"
        stroke="currentColor"
        strokeWidth="2"
        fill="#f4f4f5"
      />
      <circle cx="40" cy="40" r="11" stroke="currentColor" strokeWidth="1.8" fill="#ffffff" />
      <circle cx="40" cy="40" r="3" fill="currentColor" />
      <path d="M22 68 Q40 75 58 68" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

function highlightMatch(text: string, query?: string) {
  if (!query || query.trim().length < 2) return text;
  const q = query.trim().toUpperCase();
  const upper = text.toUpperCase();
  const idx = upper.indexOf(q);
  if (idx === -1) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="bg-amber-300 text-black px-0.5 rounded-xs font-bold">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function RoleRow({
  date,
  role,
  highlightQuery,
  onSlotClick,
}: {
  date: string;
  role: ConsolidatedRole;
  highlightQuery?: string;
  onSlotClick?: (date: string, role: ConsolidatedRole, slot: ConsolidatedSlot) => void;
}) {
  const filled = role.slots.filter((s) => s.displayText);
  const interactiveCls = onSlotClick
    ? "cursor-pointer hover:bg-sky-50 hover:outline hover:outline-1 hover:outline-sky-500 transition-colors print:hover:bg-transparent print:hover:outline-none"
    : "";

  if (role.displayLayout === "THREE_COL") {
    const slot0 = role.slots[0] || { slotIndex: 0, military: null, customText: null, isDraft: false, displayText: "" };
    const slot1 = role.slots[1] || { slotIndex: 1, military: null, customText: null, isDraft: false, displayText: "" };
    const slot2 = role.slots[2] || { slotIndex: 2, military: null, customText: null, isDraft: false, displayText: "" };
    return (
      <tr>
        <td className="border border-black px-2 py-0.5 font-bold text-center uppercase w-[34%] bg-zinc-50/40">
          {role.name}
        </td>
        {[slot0, slot1, slot2].map((slot, idx) => (
          <td
            key={idx}
            onClick={onSlotClick ? () => onSlotClick(date, role, slot) : undefined}
            title={onSlotClick ? `Clique para editar ${role.name} (${idx + 1}º horário)` : undefined}
            className={`border border-black px-1.5 py-0.5 text-center uppercase w-[22%] ${interactiveCls}`}
          >
            {slot.displayText ? (
              highlightMatch(slot.displayText, highlightQuery)
            ) : onSlotClick ? (
              <span className="no-print text-[8.5px] text-zinc-400 italic">
                + {idx + 1}º horário
              </span>
            ) : (
              ""
            )}
          </td>
        ))}
      </tr>
    );
  }

  const joined =
    filled.length > 0
      ? filled.map((s) => s.displayText).join(" - ")
      : role.defaultFixedText || "";

  const firstSlot = role.slots[0] || {
    slotIndex: 0,
    military: null,
    customText: null,
    isDraft: false,
    displayText: "",
  };

  return (
    <tr>
      <td className="border border-black px-2 py-0.5 font-bold text-center uppercase w-[34%] bg-zinc-50/40">
        {role.name}
      </td>
      <td
        colSpan={3}
        onClick={onSlotClick ? () => onSlotClick(date, role, firstSlot) : undefined}
        title={onSlotClick ? `Clique para editar ${role.name}` : undefined}
        className={`border border-black px-2 py-0.5 text-center uppercase ${interactiveCls}`}
      >
        {joined ? (
          highlightMatch(joined, highlightQuery)
        ) : onSlotClick ? (
          <span className="no-print text-[8.5px] text-zinc-400 italic">+ Clique para escalar</span>
        ) : (
          ""
        )}
      </td>
    </tr>
  );
}

export function AditamentoDocument({
  config,
  meta,
  days,
  highlightQuery,
  onSlotClick,
}: Props) {
  return (
    <div className="adt-sheet bg-white text-black mx-auto max-w-[820px] rounded-xl border border-zinc-300 shadow-sm p-6 sm:p-10 font-[Arial,Helvetica,sans-serif] text-[10.5px] leading-snug">
      {/* Cabeçalho Oficial */}
      <div className="text-center mb-4">
        <CoatOfArmsSVG />
        <p className="font-bold text-[11px] tracking-wide">{config.orgLine1}</p>
        <p className="font-bold text-[11px] tracking-wide">{config.orgLine2}</p>
        <p className="font-bold text-[11px] tracking-wide">{config.orgLine3}</p>
        <p className="font-semibold text-[10px]">{config.orgLine4}</p>

        <div className="mt-3">
          <p className="font-bold text-[11px] underline underline-offset-2">
            {meta.customHeaderLine?.trim()
              ? meta.customHeaderLine.trim().toUpperCase()
              : `ADITAMENTO NR ${meta.number} AO BI NR ${meta.biNumber}`}
          </p>
          <p className="font-semibold text-[10.5px] mt-0.5">
            {config.city}, {formatMilitaryFullDate(meta.publicationDate)}
          </p>
          <p className="font-semibold text-[10px] mt-0.5">{config.defaultPreamble}</p>
        </div>
      </div>

      {/* 1ª PARTE */}
      <div className="text-center font-bold text-[11px] mb-2 mt-4">
        1ª PARTE - SERVIÇOS DIÁRIOS
      </div>

      {days.length === 0 ? (
        <div className="border border-dashed border-zinc-400 p-6 text-center text-zinc-500 my-4">
          Nenhuma data selecionada para a 1ª Parte.
        </div>
      ) : (
        <div className="space-y-4">
          {days.map((day) => (
            <div key={day.date} className="adt-day-block">
              <div className="text-center font-bold text-[10.5px] underline underline-offset-2 mb-1.5">
                {day.formattedHeader}
              </div>

              <table className="w-full border-collapse border border-black text-[9.5px]">
                <tbody>
                  {/* BLOCO 1: PARADA DIÁRIA */}
                  {day.blocks.PARADA_DIARIA.length > 0 && (
                    <>
                      <tr>
                        <td
                          colSpan={4}
                          className="border border-black bg-zinc-200 px-2 py-0.5 text-center font-bold uppercase tracking-wide"
                        >
                          PARADA DIÁRIA (PRESENÇA OBRIGATÓRIA)
                        </td>
                      </tr>
                      {day.blocks.PARADA_DIARIA.map((role) => (
                        <RoleRow
                          key={role.id}
                          date={day.date}
                          role={role}
                          highlightQuery={highlightQuery}
                          onSlotClick={onSlotClick}
                        />
                      ))}
                    </>
                  )}

                  {/* BLOCO 2: GUARDA HMASP */}
                  {day.blocks.GUARDA_HMASP.length > 0 && (
                    <>
                      <tr>
                        <td
                          colSpan={4}
                          className="border border-black bg-zinc-200 px-2 py-0.5 text-center font-bold uppercase tracking-wide"
                        >
                          GUARDA HMASP (PRESENÇA OBRIGATÓRIA)
                        </td>
                      </tr>
                      {day.blocks.GUARDA_HMASP.map((role) => (
                        <RoleRow
                          key={role.id}
                          date={day.date}
                          role={role}
                          highlightQuery={highlightQuery}
                          onSlotClick={onSlotClick}
                        />
                      ))}
                    </>
                  )}

                  {/* BLOCO 3: NÃO ENTRAM EM FORMA */}
                  {day.blocks.NAO_ENTRAM_EM_FORMA.length > 0 && (
                    <>
                      <tr>
                        <td
                          colSpan={4}
                          className="border border-black bg-zinc-200 px-2 py-0.5 text-center font-bold uppercase tracking-wide"
                        >
                          NÃO ENTRAM EM FORMA NA PARADA DIÁRIA
                        </td>
                      </tr>
                      {day.blocks.NAO_ENTRAM_EM_FORMA.map((role) => (
                        <RoleRow
                          key={role.id}
                          date={day.date}
                          role={role}
                          highlightQuery={highlightQuery}
                          onSlotClick={onSlotClick}
                        />
                      ))}
                    </>
                  )}

                  {/* BLOCO EXTRA: APOIO AO ESTACIONAMENTO */}
                  {day.blocks.APOIO_EXTRA.map((role) => {
                    const filled = role.slots
                      .filter((s) => s.displayText)
                      .map((s) => s.displayText)
                      .join(" - ");
                    if (!filled && !role.defaultFixedText) return null;
                    return (
                      <React.Fragment key={role.id}>
                        <tr>
                          <td
                            colSpan={4}
                            className="border border-black bg-zinc-200 px-2 py-0.5 text-center font-bold uppercase"
                          >
                            {role.name}
                          </td>
                        </tr>
                        <tr>
                          <td
                            colSpan={4}
                            className="border border-black px-2 py-0.5 text-center uppercase"
                          >
                            {highlightMatch(
                              filled || role.defaultFixedText || "",
                              highlightQuery
                            )}
                          </td>
                        </tr>
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {/* 2ª PARTE - INSTRUÇÃO */}
      <div className="mt-5 text-center">
        <p className="font-bold text-[10.5px]">2ª PARTE - INSTRUÇÃO</p>
        <div className="mt-1 whitespace-pre-wrap text-[10px]">
          {meta.part2Instruction || "S/A"}
        </div>
      </div>

      {/* 3ª PARTE - ASSUNTOS GERAIS E ADMINISTRATIVOS */}
      <div className="mt-5">
        <p className="font-bold text-[10.5px] text-center">
          3ª PARTE - ASSUNTOS GERAIS E ADMINISTRATIVOS
        </p>
        <div
          className={`mt-1.5 whitespace-pre-wrap text-[10px] font-semibold ${
            (meta.part3General || "S/A").trim() === "S/A"
              ? "text-center font-normal"
              : "text-center leading-relaxed"
          }`}
        >
          {meta.part3General || "S/A"}
        </div>
      </div>

      {/* 4ª PARTE - JUSTIÇA E DISCIPLINA */}
      <div className="mt-5">
        <p className="font-bold text-[10.5px] text-center">
          4ª PARTE - JUSTIÇA E DISCIPLINA
        </p>
        <div
          className={`mt-1.5 whitespace-pre-wrap text-[10px] ${
            (meta.part4Justice || "S/A").trim() === "S/A"
              ? "text-center"
              : "text-justify leading-relaxed"
          }`}
        >
          {meta.part4Justice || "S/A"}
        </div>
      </div>

      {/* Assinatura */}
      <div className="mt-10 pt-4 text-center">
        <div className="w-64 border-t border-black mx-auto mb-1" />
        <p className="font-bold text-[10.5px] uppercase">
          {config.commanderName} - {config.commanderRank}
        </p>
        <p className="text-[10px] font-semibold">{config.commanderRole}</p>
      </div>
    </div>
  );
}
