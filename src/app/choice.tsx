"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

type Value = { room: string; setRoom: (r: string) => void; building: number; setBuilding: (b: number) => void };

/** Pilihan pengunjung yang dipakai bersama oleh gedung, denah lahan, dan form booking. */
const Choice = createContext<Value>({ room: "", setRoom: () => {}, building: 0, setBuilding: () => {} });

export function ChoiceProvider({ first, children }: { first: number; children: ReactNode }) {
  const [room, setRoom] = useState("");
  const [building, setBuilding] = useState(first);
  return <Choice value={{ room, setRoom, building, setBuilding }}>{children}</Choice>;
}

export const useChoice = () => useContext(Choice);
