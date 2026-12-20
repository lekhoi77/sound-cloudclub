"use client";
/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useParty } from "@/lib/store";

/** Màn 1: Login, hỏi tên một lần */
export default function LoginPage() {
  const router = useRouter();
  const { ready, name, setName } = useParty();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");

  // Đã nhập tên từ trước thì vào thẳng Homepage
  useEffect(() => {
    if (ready && name) router.replace("/home");
  }, [ready, name, router]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = draft.trim().replace(/\s+/g, " ").slice(0, 24);
    if (!n) {
      setError("Enter your name to get started.");
      return;
    }
    setName(n);
    router.push("/home");
  }

  // Chờ đọc tên trên máy; đã có tên thì đang chuyển sang Home nên không vẽ Login (khỏi nháy)
  if (!ready || name) return <main className="page page--light" />;

  return (
    <main className="page page--light">
      <div className="column login">
        <p className="login__credit">
          A product of{" "}
          <a href="https://www.linkedin.com/in/vxlkhoi/" target="_blank" rel="noopener noreferrer">
            lefactuer
          </a>
        </p>
        <img
          className="login__art"
          src="/illustrations/login.svg"
          alt=""
          width={393}
          height={229}
        />
        <h1 className="login__title">Hello, mah friend</h1>
        <form className="login__form" onSubmit={submit} noValidate>
          <div>
            <label htmlFor="name" className="login__label">
              Can I ask what your name is?
            </label>
            <p className="login__help">
              Don’t need to worry much about privacy, it’s just to send a greeting.
            </p>
          </div>
          <input
            id="name"
            className="login__input"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError("");
            }}
            autoComplete="nickname"
            maxLength={24}
            aria-invalid={!!error}
            aria-describedby={error ? "name-error" : undefined}
          />
          {error && (
            <p id="name-error" className="login__error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="btn btn--primary">
            Get Started!
          </button>
        </form>
      </div>
    </main>
  );
}
