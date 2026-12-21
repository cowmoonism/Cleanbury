"use client";
import { createContext, useContext } from "react";
const FinanceAvailability = createContext(false);
export function FinanceScope({
  value,
  children,
}: {
  value: boolean;
  children: React.ReactNode;
}) {
  return (
    <FinanceAvailability.Provider value={value}>
      {children}
    </FinanceAvailability.Provider>
  );
}
export function useFinance() {
  return useContext(FinanceAvailability);
}
