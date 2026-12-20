"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useParty } from "@/lib/store";
import { AddSongPanel } from "@/components/AddSongPanel";

/** Mở thẳng /add: vẫn dùng bảng Add song, đóng thì về Stage */
export default function AddSongPage() {
  const router = useRouter();
  const { ready, name } = useParty();

  useEffect(() => {
    if (ready && !name) router.replace("/");
  }, [ready, name, router]);

  return (
    <div className="page--light">
      <AddSongPanel onClose={() => router.push("/stage")} />
    </div>
  );
}
