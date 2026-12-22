"use client";
import { createContext, useContext } from "react";
const FinanceAvailability = createContext(false);
const RemindersAvailability = createContext(false);
export function useReminders() {
  return useContext(RemindersAvailability);
}
export function FinanceScope({
  value,
  reminders = false,
  children,
}: {
  value: boolean;
  reminders?: boolean;
  children: React.ReactNode;
}) {
  return (
    <FinanceAvailability.Provider value={value}>
      <RemindersAvailability.Provider value={reminders}>
        {children}
      </RemindersAvailability.Provider>
    </FinanceAvailability.Provider>
  );
}
export function useFinance() {
  return useContext(FinanceAvailability);
}
