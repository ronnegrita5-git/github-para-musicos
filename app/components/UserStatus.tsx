'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/app/context/AuthContext';
import { supabase } from '@/lib/supabase';
import { usePathname } from 'next/navigation';

// Jamses: el botón solo avisa si realmente tienes una sesión abierta (admin)
export default function UserStatus() {
  const { user, signOut } = useAuth();
  const pathname = usePathname();
  const [hasOwnSession, setHasOwnSession] = useState(false);

  useEffect(() => {
    const check = () => {
      try {
        const id = sessionStorage.getItem('jamRoomId');
        const admin = sessionStorage.getItem('jamIsAdmin') === 'true';
        setHasOwnSession(!!id && admin);
      } catch {
        setHasOwnSession(false);
      }
    };
    check();
    const t = setInterval(check, 1500);
    return () => clearInterval(t);
  }, [pathname]);

  const handleSignOut = async () => {
    if (hasOwnSession) {
      const ok = window.confirm('Tienes una sesión abierta. Si cierras tu cuenta, la sesión se eliminará. ¿Continuar?');
      if (!ok) return;
      try {
        const roomId = sessionStorage.getItem('jamRoomId');
        if (roomId) {
          await supabase.from('jam_sessions').delete().eq('id', roomId);
          await supabase.from('jam_requests').delete().eq('jam_id', roomId);
          await supabase.from('jam_members').delete().eq('jam_id', roomId);
          sessionStorage.removeItem('jamRoomId');
          sessionStorage.removeItem('jamIsAdmin');
        }
      } catch (error) {
        console.error('Error eliminando sesión:', error);
      }
    }
    await signOut();
  };

  if (!user) {
    return (
      <div style={{ display: 'flex', gap: '8px' }}>
        <a href="/login" style={{ color: '#10b981', textDecoration: 'none', border: '1px solid rgba(16,185,129,0.5)', borderRadius: 6, padding: '4px 12px', fontSize: 13 }}>👤 Entrar</a>
        <a href="/register" style={{ color: '#9ca3af', textDecoration: 'none', padding: '4px 8px', fontSize: 13 }}>Registrarse</a>
      </div>
    );
  }

  const displayName = user.email?.split('@')[0] || 'Usuario';

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <span style={{ color: '#9ca3af', fontSize: 14 }}>
        👤 {displayName}
        {hasOwnSession && <span style={{ marginLeft: 8, fontSize: 11, color: '#fbbf24' }}>🎵 Sesión abierta</span>}
      </span>
      <button
        onClick={handleSignOut}
        style={{
          background: 'transparent',
          border: '1px solid rgba(239,68,68,0.3)',
          color: '#ef4444',
          padding: '4px 12px',
          borderRadius: 4,
          cursor: 'pointer',
          fontSize: 13
        }}
      >
        Cerrar sesión
      </button>
    </div>
  );
}
