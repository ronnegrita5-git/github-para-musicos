"use client"

import { useAuth } from "./context/AuthContext"
import Link from "next/link"

export default function HomePage() {
  const { user, signOut } = useAuth()

  return (
    <div style={{ minHeight: "100vh", background: "radial-gradient(ellipse at top, rgba(16,185,129,0.18), #0a0a0a 55%)", color: "white", padding: "20px" }}>
      <div style={{ maxWidth: "800px", margin: "0 auto" }}>
        <h1 style={{ fontSize: 60, margin: "32px 0 4px", fontWeight: 800, letterSpacing: -2 }}>🎵 <span style={{ color: "white" }}>Jam</span><span style={{ color: "#10b981" }}>ses</span></h1>
        <p style={{ color: "#d1d5db", fontSize: 22, margin: "0 0 8px" }}>Sesiones de música en directo</p>
        <p style={{ color: "#6b7280", marginBottom: 32, maxWidth: 560 }}>Toca con otros músicos y con tu banda, estéis donde estéis.</p>

        {user ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: 8, padding: "16px" }}>
              <p>👋 Hola, {user.email}</p>
            </div>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <Link href="/discover" style={{ padding: "12px 24px", background: "#10b981", color: "white", borderRadius: 8, textDecoration: "none", fontWeight: "bold" }}>
                🎵 Descubrir sesiones
              </Link>
              <Link href="/jam-web" style={{ padding: "12px 24px", background: "#8b5cf6", color: "white", borderRadius: 8, textDecoration: "none", fontWeight: "bold" }}>
                🎸 Crear o unirse a una sesión
              </Link>
              <Link href="/midi" style={{ padding: "12px 24px", background: "rgba(251,191,36,0.1)", color: "#fbbf24", borderRadius: 8, textDecoration: "none", fontWeight: "bold", border: "1px solid rgba(251,191,36,0.2)" }}>
                🎹 MIDI Studio
              </Link>
              <Link href="/project" style={{ padding: "12px 24px", background: "rgba(139,92,246,0.1)", color: "#8b5cf6", borderRadius: 8, textDecoration: "none", fontWeight: "bold", border: "1px solid rgba(139,92,246,0.2)" }}>
                📁 Proyectos
              </Link>
              <button onClick={signOut} style={{ padding: "12px 24px", background: "rgba(239,68,68,0.15)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 8, cursor: "pointer" }}>
                Cerrar sesión
              </button>
            </div>
          </div>
        ) : (
          <div>
            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
              <Link href="/discover" style={{ padding: "14px 28px", background: "#10b981", color: "white", borderRadius: 8, textDecoration: "none", fontWeight: "bold", fontSize: 16 }}>
                🎧 Escuchar sesiones en vivo
              </Link>
              <Link href="/jam-web" style={{ padding: "14px 28px", background: "rgba(255,255,255,0.05)", color: "white", borderRadius: 8, textDecoration: "none", fontWeight: "bold", fontSize: 16, border: "1px solid rgba(255,255,255,0.1)" }}>
                🎸 Crear o unirse a una sesión
              </Link>
            </div>
            <p style={{ color: "#6b7280", fontSize: 13, marginTop: 16 }}>Escuchar es libre. Para tocar necesitas una cuenta: entra con el botón de arriba a la derecha.</p>
          </div>
        )}
      </div>
    </div>
  )
}
