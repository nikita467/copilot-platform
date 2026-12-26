"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";

import { LOGIN_PATH } from "@/modules/auth/login-path";

type LogoutStatus = "idle" | "pending" | "error";

/** Выход: удаляет cookie и открывает страницу входа. */
export function useLogout() {
  const [status, setStatus] = useState<LogoutStatus>("idle");

  async function logout() {
    setStatus("pending");
    try {
      await signOut({ redirect: false });
      // Полная перезагрузка, а не router: в памяти страницы не останется данных прошлого человека.
      window.location.assign(LOGIN_PATH);
    } catch (error) {
      console.error(error);
      setStatus("error");
    }
  }

  return { status, logout };
}
