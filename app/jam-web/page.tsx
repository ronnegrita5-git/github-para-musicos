"use client"

import { useState, useRef, useEffect } from "react"
import { useAuth } from "../context/AuthContext"
import Link from "next/link"
import { supabase } from "@/lib/supabase"

const CATEGORIES = {
  'viento': {
    name: '🎷 Viento',
    emoji: '🎷',
    instruments: ['Trompeta', 'Saxofón', 'Trombón', 'Clarinete', 'Flauta', 'Tuba']
  },
  'cuerda': {
    name: '🎻 Cuerda',
    emoji: '🎻',
    instruments: ['Violín', 'Viola', 'Violonchelo', 'Contrabajo', 'Arpa', 'Piano']
  },
  'moderna': {
    name: '🎸 Rock',
    emoji: '🎸',
    instruments: ['Guitarra', 'Bajo', 'Batería', 'Teclado', 'Voz', 'Sintetizador']
  }
}

type CategoryKey = keyof typeof CATEGORIES

const getInstrumentEmoji = (instrument: string) => {
  const emojis: Record<string, string> = {
    'Trompeta': '🎺', 'Saxofón': '🎷', 'Trombón': '🎺',
    'Clarinete': '🎵', 'Flauta': '🎵', 'Tuba': '🎵',
    'Violín': '🎻', 'Viola': '🎻', 'Violonchelo': '🎻',
    'Contrabajo': '🎻', 'Arpa': '🎵', 'Piano': '🎹',
    'Guitarra': '🎸', 'Bajo': '🎸', 'Batería': '🥁',
    'Teclado': '🎹', 'Voz': '🎤', 'Sintetizador': '🎹'
  }
  return emojis[instrument] || '🎵'
}

// ============ VISUALIZADOR DE VOLUMEN ============
function VolumeIndicator({ stream, label }: { stream: MediaStream | null, label?: string }) {
  const [volume, setVolume] = useState(0)
  const analyserRef = useRef<AnalyserNode | null>(null)
  const animationRef = useRef<number>()
  const audioContextRef = useRef<AudioContext | null>(null)

  useEffect(() => {
    if (!stream) return

    const initAudio = async () => {
      try {
        const ctx = new AudioContext()
        audioContextRef.current = ctx
        const analyser = ctx.createAnalyser()
        const source = ctx.createMediaStreamSource(stream)
        source.connect(analyser)
        analyser.fftSize = 256
        analyserRef.current = analyser

        const dataArray = new Uint8Array(analyser.frequencyBinCount)

        const updateVolume = () => {
          if (!analyserRef.current) return
          analyserRef.current.getByteFrequencyData(dataArray)
          const average = dataArray.reduce((a, b) => a + b, 0) / dataArray.length
          setVolume(average / 255)
          animationRef.current = requestAnimationFrame(updateVolume)
        }
        updateVolume()
      } catch (e) {
        console.log('Error en visualizador:', e)
      }
    }

    initAudio()

    return () => {
      if (animationRef.current) cancelAnimationFrame(animationRef.current)
      if (audioContextRef.current) audioContextRef.current.close()
    }
  }, [stream])

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
      <div style={{ display: 'flex', gap: 2, alignItems: 'center', height: 20 }}>
        {[...Array(15)].map((_, i) => {
          const height = Math.max(2, volume * 25 * (i / 15 + 0.15))
          const isActive = volume > 0.05
          return (
            <div
              key={i}
              style={{
                width: 3,
                height: Math.min(height, 20),
                background: isActive ? '#10b981' : 'rgba(255,255,255,0.1)',
                borderRadius: 2,
                transition: 'height 0.08s ease'
              }}
            />
          )
        })}
      </div>
      {label && (
        <span style={{ fontSize: 10, color: volume > 0.05 ? '#10b981' : '#6b7280' }}>
          {volume > 0.05 ? '🔊' : '🔇'}
        </span>
      )}
    </div>
  )
}

// ============ EFECTOS DE AUDIO ============
function AudioEffects({ stream }: { stream: MediaStream | null }) {
  const [compressor, setCompressor] = useState({
    threshold: -24,
    ratio: 12,
    attack: 0.003,
    release: 0.25,
    gain: 6
  })
  
  const [eq, setEq] = useState({
    bass: 6,
    mid: 0,
    treble: 3
  })
  
  const audioContextRef = useRef<AudioContext | null>(null)
  const compressorRef = useRef<any>(null)
  const eqRefs = useRef<any[]>([])
  const isConnectedRef = useRef(false)

  useEffect(() => {
    if (!stream) return
    
    const setupAudio = async () => {
      try {
        if (audioContextRef.current) {
          await audioContextRef.current.close()
          audioContextRef.current = null
          isConnectedRef.current = false
        }
        
        const ctx = new AudioContext()
        audioContextRef.current = ctx
        
        const source = ctx.createMediaStreamSource(stream)
        
        const comp = ctx.createDynamicsCompressor()
        comp.threshold.value = compressor.threshold
        comp.ratio.value = compressor.ratio
        comp.attack.value = compressor.attack
        comp.release.value = compressor.release
        compressorRef.current = comp
        
        const bass = ctx.createBiquadFilter()
        bass.type = 'lowshelf'
        bass.frequency.value = 200
        bass.gain.value = eq.bass
        
        const mid = ctx.createBiquadFilter()
        mid.type = 'peaking'
        mid.frequency.value = 1000
        mid.Q.value = 1
        mid.gain.value = eq.mid
        
        const treble = ctx.createBiquadFilter()
        treble.type = 'highshelf'
        treble.frequency.value = 5000
        treble.gain.value = eq.treble
        
        eqRefs.current = [bass, mid, treble]
        
        source.connect(bass)
        bass.connect(mid)
        mid.connect(treble)
        treble.connect(comp)
        comp.connect(ctx.destination)
        
        isConnectedRef.current = true
        
        if (ctx.state === 'suspended') {
          await ctx.resume()
        }
        
        console.log('🎛️ Efectos de audio activados')
      } catch (error) {
        console.error('Error al configurar efectos:', error)
      }
    }
    
    setupAudio()
    
    return () => {
      if (audioContextRef.current) {
        audioContextRef.current.close()
        audioContextRef.current = null
        isConnectedRef.current = false
      }
    }
  }, [stream])

  useEffect(() => {
    if (compressorRef.current && isConnectedRef.current) {
      compressorRef.current.threshold.value = compressor.threshold
      compressorRef.current.ratio.value = compressor.ratio
      compressorRef.current.attack.value = compressor.attack
      compressorRef.current.release.value = compressor.release
    }
  }, [compressor])

  useEffect(() => {
    if (eqRefs.current.length === 3 && isConnectedRef.current) {
      eqRefs.current[0].gain.value = eq.bass
      eqRefs.current[1].gain.value = eq.mid
      eqRefs.current[2].gain.value = eq.treble
    }
  }, [eq])

  if (!stream) return null

  return (
    <div style={{
      padding: '12px',
      background: 'rgba(255,255,255,0.03)',
      borderRadius: 8,
      border: '1px solid rgba(255,255,255,0.05)',
      marginTop: '8px'
    }}>
      <h4 style={{ margin: '0 0 8px 0', color: '#10b981', fontSize: 13 }}>
        🎛️ Efectos de Audio
      </h4>
      
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '8px' }}>
        <div style={{ flex: 1, minWidth: '80px' }}>
          <label style={{ fontSize: 11, color: '#6b7280' }}>🔊 Bass</label>
          <input type="range" min="-12" max="12" step="1" value={eq.bass} onChange={(e) => setEq(prev => ({ ...prev, bass: Number(e.target.value) }))} style={{ width: '100%', accentColor: '#10b981' }} />
          <span style={{ fontSize: 10, color: '#6b7280' }}>{eq.bass}dB</span>
        </div>
        <div style={{ flex: 1, minWidth: '80px' }}>
          <label style={{ fontSize: 11, color: '#6b7280' }}>🎵 Mid</label>
          <input type="range" min="-12" max="12" step="1" value={eq.mid} onChange={(e) => setEq(prev => ({ ...prev, mid: Number(e.target.value) }))} style={{ width: '100%', accentColor: '#10b981' }} />
          <span style={{ fontSize: 10, color: '#6b7280' }}>{eq.mid}dB</span>
        </div>
        <div style={{ flex: 1, minWidth: '80px' }}>
          <label style={{ fontSize: 11, color: '#6b7280' }}>🔊 Treble</label>
          <input type="range" min="-12" max="12" step="1" value={eq.treble} onChange={(e) => setEq(prev => ({ ...prev, treble: Number(e.target.value) }))} style={{ width: '100%', accentColor: '#10b981' }} />
          <span style={{ fontSize: 10, color: '#6b7280' }}>{eq.treble}dB</span>
        </div>
      </div>
      
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '60px' }}>
          <label style={{ fontSize: 10, color: '#6b7280' }}>Threshold</label>
          <input type="range" min="-40" max="0" step="1" value={compressor.threshold} onChange={(e) => setCompressor(prev => ({ ...prev, threshold: Number(e.target.value) }))} style={{ width: '100%', accentColor: '#10b981' }} />
          <span style={{ fontSize: 9, color: '#6b7280' }}>{compressor.threshold}dB</span>
        </div>
        <div style={{ flex: 1, minWidth: '60px' }}>
          <label style={{ fontSize: 10, color: '#6b7280' }}>Ratio</label>
          <input type="range" min="1" max="20" step="0.5" value={compressor.ratio} onChange={(e) => setCompressor(prev => ({ ...prev, ratio: Number(e.target.value) }))} style={{ width: '100%', accentColor: '#10b981' }} />
          <span style={{ fontSize: 9, color: '#6b7280' }}>{compressor.ratio}:1</span>
        </div>
        <div style={{ flex: 1, minWidth: '60px' }}>
          <label style={{ fontSize: 10, color: '#6b7280' }}>Gain</label>
          <input type="range" min="0" max="20" step="1" value={compressor.gain} onChange={(e) => setCompressor(prev => ({ ...prev, gain: Number(e.target.value) }))} style={{ width: '100%', accentColor: '#10b981' }} />
          <span style={{ fontSize: 9, color: '#6b7280' }}>{compressor.gain}dB</span>
        </div>
      </div>
    </div>
  )
}

// Jamses: ajustes de baja latencia para Opus (mono, paquetes de 10 ms)
function optimizarSDP(sdp: string): string {
  const lineas = sdp.split('\r\n')
  let pt: string | null = null
  for (const l of lineas) {
    const m = l.match(/^a=rtpmap:(\d+) opus\/48000/i)
    if (m) { pt = m[1]; break }
  }
  if (!pt) return sdp
  const FMTP = `a=fmtp:${pt} minptime=10;useinbandfec=1;usedtx=0;stereo=0;sprop-stereo=0;maxaveragebitrate=64000;maxplaybackrate=24000`
  const salida: string[] = []
  let hayFmtp = false
  for (const l of lineas) {
    if (l.startsWith(`a=fmtp:${pt} `)) {
      hayFmtp = true
      salida.push(FMTP)
      salida.push('a=ptime:10')
      continue
    }
    if (l === 'a=ptime:20' || l.startsWith('a=ptime:')) continue
    salida.push(l)
    if (l.startsWith(`a=rtpmap:${pt} `) && !lineas.some(x => x.startsWith(`a=fmtp:${pt} `))) {
      salida.push(FMTP)
      salida.push('a=ptime:10')
    }
  }
  return salida.join('\r\n')
}

// ============ PISTAS (MEZCLADOR MULTIPISTA) ============
const TRACK_COLORS = ['#10b981', '#38bdf8', '#f59e0b', '#a78bfa', '#f472b6', '#34d399', '#fb7185', '#60a5fa']

let meterCtx: AudioContext | null = null
function getMeterCtx(): AudioContext | null {
  try {
    if (!meterCtx || meterCtx.state === 'closed') meterCtx = new AudioContext()
    if (meterCtx.state === 'suspended') meterCtx.resume().catch(() => {})
    return meterCtx
  } catch (e) {
    return null
  }
}

function TrackMeter({ getStream, color, alto = 16 }: { getStream: () => MediaStream | null, color: string, alto?: number }) {
  const [nivel, setNivel] = useState(0)
  const [pico, setPico] = useState(0)

  useEffect(() => {
    let activo = true
    let analyser: AnalyserNode | null = null
    let fuente: MediaStreamAudioSourceNode | null = null
    let streamActual: MediaStream | null = null
    let raf = 0
    let picoVal = 0
    const datos = new Uint8Array(512)

    const conectar = () => {
      const s = getStream()
      if (s === streamActual) return
      try { fuente?.disconnect() } catch (e) {}
      fuente = null
      analyser = null
      streamActual = s
      if (!s || s.getAudioTracks().length === 0) return
      const ctx = getMeterCtx()
      if (!ctx) return
      try {
        const a = ctx.createAnalyser()
        a.fftSize = 512
        const f = ctx.createMediaStreamSource(s)
        f.connect(a)
        analyser = a
        fuente = f
      } catch (e) {
        analyser = null
      }
    }

    const bucle = () => {
      if (!activo) return
      conectar()
      let v = 0
      const a = analyser as AnalyserNode | null
      if (a) {
        a.getByteTimeDomainData(datos)
        let suma = 0
        for (let i = 0; i < datos.length; i++) {
          const x = (datos[i] - 128) / 128
          suma += x * x
        }
        const rms = Math.sqrt(suma / datos.length)
        const db = 20 * Math.log10(Math.max(rms, 0.00001))
        v = Math.max(0, Math.min(1, (db + 60) / 60))
      }
      picoVal = Math.max(v, picoVal - 0.01)
      setNivel(v)
      setPico(picoVal)
      raf = requestAnimationFrame(bucle)
    }
    raf = requestAnimationFrame(bucle)

    return () => {
      activo = false
      cancelAnimationFrame(raf)
      try { fuente?.disconnect() } catch (e) {}
    }
  }, [])

  const SEG = 28
  const encendidos = Math.round(nivel * SEG)
  const segPico = Math.min(SEG - 1, Math.round(pico * SEG))
  return (
    <div style={{ display: 'flex', gap: 2, height: alto, alignItems: 'stretch', flex: 1, minWidth: 100 }}>
      {Array.from({ length: SEG }).map((_, i) => {
        const on = i < encendidos || (i === segPico && pico > 0.03)
        const c = i > SEG * 0.86 ? '#ef4444' : i > SEG * 0.68 ? '#fbbf24' : color
        return <div key={i} style={{ flex: 1, borderRadius: 1, background: on ? c : 'rgba(255,255,255,0.07)' }} />
      })}
    </div>
  )
}

type Diag = { id: string; conexion: string; tipo: string; rtt: number | null; buffer: number | null; jitter: number | null; perdidos: number }

async function recolectarDiagnostico(pcs: Map<string, RTCPeerConnection>, bajaLatencia: boolean): Promise<Diag[]> {
  const resultado: Diag[] = []
  for (const [id, pc] of Array.from(pcs.entries())) {
    try {
      if (bajaLatencia !== undefined) {
        pc.getReceivers().forEach((r: any) => {
          if (r.track?.kind === 'audio' && 'jitterBufferTarget' in r) {
            try { r.jitterBufferTarget = bajaLatencia ? 0 : null } catch (e) {}
          }
        })
      }
      const stats = await pc.getStats()
      const informes: any[] = []
      stats.forEach((s: any) => informes.push(s))
      const par = informes.find(s => s.type === 'candidate-pair' && s.nominated && s.state === 'succeeded')
        || informes.find(s => s.type === 'candidate-pair' && s.state === 'succeeded')
      const local = par ? informes.find(s => s.id === par.localCandidateId) : null
      const remoto = par ? informes.find(s => s.id === par.remoteCandidateId) : null
      const entrada = informes.find(s => s.type === 'inbound-rtp' && s.kind === 'audio')
      const tipos = [local?.candidateType, remoto?.candidateType]
      resultado.push({
        id,
        conexion: pc.connectionState,
        tipo: tipos.includes('relay') ? 'TURN (relevo)' : par ? 'directa' : '—',
        rtt: par?.currentRoundTripTime != null ? Math.round(par.currentRoundTripTime * 1000) : null,
        buffer: entrada && entrada.jitterBufferEmittedCount > 0
          ? Math.round((entrada.jitterBufferDelay / entrada.jitterBufferEmittedCount) * 1000) : null,
        jitter: entrada?.jitter != null ? Math.round(entrada.jitter * 1000) : null,
        perdidos: entrada?.packetsLost ?? 0
      })
    } catch (e) {}
  }
  return resultado
}

// ============ COMPONENTE PRINCIPAL - PUBLISHER ============
export default function JamWebPage() {
  const { user } = useAuth()
  
  // Estado de usuario
  const [myName, setMyName] = useState("")
  const [isNameSet, setIsNameSet] = useState(false)
  
  // Estado de la sala
  const [roomId, setRoomId] = useState("")
  const [isInRoom, setIsInRoom] = useState(false)
  const [roomName, setRoomName] = useState("")
  const [confirmSalida, setConfirmSalida] = useState(false)
  const [menuAdmin, setMenuAdmin] = useState(false)
  const [chatAbierto, setChatAbierto] = useState(true)
  const [diagAbierto, setDiagAbierto] = useState(false)
  const [mezcla, setMezcla] = useState<{ vol: Record<string, number>, mute: Record<string, boolean>, solo: Record<string, boolean> }>({ vol: {}, mute: {}, solo: {} })
  const mezclaRef = useRef(mezcla)

  // Jamses: metrónomo compartido (tempo común, clic generado en local)
  const [metro, setMetro] = useState({ bpm: 100, beats: 4, running: false })
  const [metroVol, setMetroVol] = useState(0.6)
  const [metroMute, setMetroMute] = useState(false)
  const [metroBeat, setMetroBeat] = useState(-1)
  const metroRef = useRef({ bpm: 100, beats: 4, running: false })
  const metroVolRef = useRef(0.6)
  const metroMuteRef = useRef(false)
  const metroCtxRef = useRef<AudioContext | null>(null)

  // Volumen de cada pista = volumen propio x volumen master; mute y solo
  const aplicarVolumenes = (m = mezclaRef.current) => {
    const haySolo = Object.values(m.solo).some(Boolean)
    audioElementsRef.current.forEach((a, id) => {
      const suena = haySolo ? !!m.solo[id] : !m.mute[id]
      const v = suena ? (m.vol[id] ?? 1) * outputVolumeRef.current : 0
      a.volume = Math.min(1, Math.max(0, v))
    })
  }
  const cambiarMezcla = (f: (m: typeof mezcla) => typeof mezcla) => {
    const nueva = f(mezclaRef.current)
    mezclaRef.current = nueva
    setMezcla(nueva)
    aplicarVolumenes(nueva)
  }
  const [visibility, setVisibility] = useState<'public' | 'private'>('public')
  const [isAdmin, setIsAdmin] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<CategoryKey | null>(null)
  const [selectedInstrument, setSelectedInstrument] = useState<string>("")

  // Jamses: recordar nombre, categoría e instrumento en este dispositivo
  const [prefsListas, setPrefsListas] = useState(false)
  useEffect(() => {
    try {
      const n = localStorage.getItem('jamses_nombre')
      const c = localStorage.getItem('jamses_categoria')
      const i = localStorage.getItem('jamses_instrumento')
      if (n) setMyName(n)
      if (c && (c in CATEGORIES)) {
        setSelectedCategory(c as CategoryKey)
        if (i && CATEGORIES[c as CategoryKey].instruments.includes(i)) setSelectedInstrument(i)
      }
    } catch (e) {}
    setPrefsListas(true)
  }, [])
  useEffect(() => {
    if (!prefsListas) return
    if (myName) return
    const mail = user?.email?.split('@')[0]
    if (mail) setMyName(mail)
  }, [prefsListas, user?.email])
  useEffect(() => {
    if (!prefsListas) return
    try {
      if (myName.trim()) localStorage.setItem('jamses_nombre', myName.trim())
      if (selectedCategory) localStorage.setItem('jamses_categoria', selectedCategory)
      if (selectedInstrument) localStorage.setItem('jamses_instrumento', selectedInstrument)
    } catch (e) {}
  }, [prefsListas, myName, selectedCategory, selectedInstrument])
  const [roomCategory, setRoomCategory] = useState<string>("")
  
  // Estado de la Jam
  const [messages, setMessages] = useState<any[]>([])
  const [inputMessage, setInputMessage] = useState("")
  const [participants, setParticipants] = useState<any[]>([])
  const [isMuted, setIsMuted] = useState(false)
  const [audioTest, setAudioTest] = useState<string>("")
  const [isMonitoring, setIsMonitoring] = useState(false)
  const [echoCancel, setEchoCancel] = useState(false)
  const [inputVolume, setInputVolume] = useState(1.0)
  const [outputVolume, setOutputVolume] = useState(1.0)
  const [monitorVolume, setMonitorVolume] = useState(1.0)
  const [view, setView] = useState<'browse' | 'room'>('browse')
  const [publicSessions, setPublicSessions] = useState<any[]>([])
  const [requests, setRequests] = useState<any[]>([])
  const [showRequests, setShowRequests] = useState(false)
  const [inactivityWarning, setInactivityWarning] = useState(false)
  const [diag, setDiag] = useState<Diag[]>([])
  const [bajaLatencia, setBajaLatencia] = useState(true)
  
  // Refs
  const localStreamRef = useRef<MediaStream | null>(null)
  const rawStreamRef = useRef<MediaStream | null>(null)
  const sendContextRef = useRef<AudioContext | null>(null)
  const inputGainRef = useRef<GainNode | null>(null)
  const outputVolumeRef = useRef(1.0)
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map())
  const channelRef = useRef<any>(null)
  const userIdRef = useRef<string>("")
  const audioContextRef = useRef<AudioContext | null>(null)
  const monitorGainRef = useRef<GainNode | null>(null)
  const audioElementsRef = useRef<Map<string, HTMLAudioElement>>(new Map())
  const pendingCandidatesRef = useRef<Map<string, RTCIceCandidate[]>>(new Map())
  
  const heartbeatIntervalRef = useRef<NodeJS.Timeout | null>(null)
  const lastHeartbeatRef = useRef<number>(Date.now())
  const lastActivityRef = useRef<number>(Date.now())
  const inactivityCheckRef = useRef<NodeJS.Timeout | null>(null)
  
  const HEARTBEAT_INTERVAL = 15000
  const HEARTBEAT_TIMEOUT = 45000
  const INACTIVITY_LIMIT = 10 * 60 * 1000
  const INACTIVITY_WARNING = 9 * 60 * 1000

  // Jamses: servidor TURN opcional (variables de entorno en Vercel)
  const TURN_URL = process.env.NEXT_PUBLIC_TURN_URL
  const TURN_USER = process.env.NEXT_PUBLIC_TURN_USERNAME
  const TURN_PASS = process.env.NEXT_PUBLIC_TURN_CREDENTIAL
  const PEER_CONFIG = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      ...(TURN_URL && TURN_USER && TURN_PASS
        ? [{ urls: TURN_URL.split(',').map((u: string) => u.trim()).filter(Boolean), username: TURN_USER, credential: TURN_PASS }]
        : []),
    ]
  }

  const addMessage = (user: string, text: string) => {
    setMessages(prev => [...prev, { id: Date.now().toString(), user, text, timestamp: Date.now() }])
    registerActivity()
  }

  const registerActivity = () => {
    lastActivityRef.current = Date.now()
    setInactivityWarning(false)
  }

  const sendHeartbeat = async () => {
    if (!isAdmin || !roomId) return
    
    try {
      await supabase
        .from('jam_sessions')
        .update({ 
          updated_at: new Date().toISOString(),
          is_active: true
        })
        .eq('id', roomId)
        .eq('owner_id', user?.id)
      
      lastHeartbeatRef.current = Date.now()
      console.log('💓 Heartbeat enviado')
    } catch (error) {
      console.error('Error en heartbeat:', error)
    }
  }

  const checkHeartbeat = async () => {
    if (!isAdmin || !roomId) return
    
    const timeSinceLastHeartbeat = Date.now() - lastHeartbeatRef.current
    
    if (timeSinceLastHeartbeat > HEARTBEAT_TIMEOUT) {
      console.log('⏰ Heartbeat perdido - cerrando sala')
      addMessage("Sistema", "⏰ Sesión cerrada por ausencia del administrador")
      await deleteRoomSilent()
      leaveRoom()
    }
  }

  const checkInactivity = async () => {
    if (!isAdmin || !roomId) return
    
    const timeSinceLastActivity = Date.now() - lastActivityRef.current
    
    if (timeSinceLastActivity > INACTIVITY_WARNING && timeSinceLastActivity < INACTIVITY_LIMIT) {
      setInactivityWarning(true)
      addMessage("Sistema", "⚠️ La sesión se cerrará en 1 minuto por inactividad")
    }
    
    if (timeSinceLastActivity > INACTIVITY_LIMIT) {
      console.log('⏰ Sesión cerrada por inactividad (10 minutos)')
      addMessage("Sistema", "⏰ Sesión cerrada por inactividad (10 minutos)")
      await deleteRoomSilent()
      leaveRoom()
    }
  }

  const deleteRoomSilent = async (id: string = roomId): Promise<boolean> => {
    try {
      for (const tabla of ['jam_requests', 'jam_members']) {
        const { error } = await supabase.from(tabla).delete().eq('jam_id', id)
        if (error) console.warn(`No se pudo limpiar ${tabla}:`, error.message)
      }

      const { data, error } = await supabase
        .from('jam_sessions')
        .delete()
        .eq('id', id)
        .eq('owner_id', user?.id)
        .select('id')

      if (error) throw error
      if (!data || data.length === 0) {
        throw new Error('Supabase no ha borrado ninguna fila (revisa las politicas RLS)')
      }

      console.log('🗑️ Sala eliminada:', id)
      return true
    } catch (error: any) {
      console.error('Error eliminando sala:', error)
      alert(`❌ No se pudo eliminar la sesión: ${error.message}`)
      return false
    }
  }

  const deleteRoom = async () => {
    if (!isAdmin || !roomId) return
    if (confirm('⚠️ ¿Eliminar esta sesión permanentemente?')) {
      if (await deleteRoomSilent()) leaveRoom()
    }
  }

  const deleteFromList = async (id: string) => {
    if (!confirm('⚠️ ¿Eliminar esta sesión permanentemente?')) return
    if (await deleteRoomSilent(id)) loadPublicSessions()
  }

  const leaveRoom = async (mantenerAbierta: boolean = false) => {
    if (isAdmin && roomId && !mantenerAbierta) {
      await supabase
        .from('jam_sessions')
        .update({ is_active: false })
        .eq('id', roomId)
    }
    
    if (channelRef.current) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'user-left',
        payload: { id: userIdRef.current, name: myName || 'Anónimo' }
      })
      channelRef.current.unsubscribe()
      channelRef.current = null
    }
    
    peerConnectionsRef.current.forEach(pc => pc.close())
    peerConnectionsRef.current.clear()
    pendingCandidatesRef.current.clear()
    
    audioElementsRef.current.forEach(audio => {
      audio.pause()
      audio.srcObject = null
    })
    audioElementsRef.current.clear()
    
    await disableMonitoring()
    
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach(t => t.stop())
      localStreamRef.current = null
      rawStreamRef.current?.getTracks().forEach(t => t.stop())
      rawStreamRef.current = null
      inputGainRef.current = null
      if (sendContextRef.current) {
        sendContextRef.current.close().catch(() => {})
        sendContextRef.current = null
      }
    }
    
    if (heartbeatIntervalRef.current) {
      clearInterval(heartbeatIntervalRef.current)
      heartbeatIntervalRef.current = null
    }
    if (inactivityCheckRef.current) {
      clearInterval(inactivityCheckRef.current)
      inactivityCheckRef.current = null
    }
    
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('jamRoomId')
      sessionStorage.removeItem('jamIsAdmin')
    }
    
    setIsInRoom(false)
    setView('browse')
    setRoomId("")
    setParticipants([])
    setMessages([])
    setIsMuted(false)
    setIsAdmin(false)
    setRoomCategory("")
    setAudioTest("")
    setInactivityWarning(false)
    loadPublicSessions()
  }

  useEffect(() => {
    if (isInRoom && isAdmin) {
      lastHeartbeatRef.current = Date.now()
      lastActivityRef.current = Date.now()
      
      heartbeatIntervalRef.current = setInterval(() => {
        sendHeartbeat()
      }, HEARTBEAT_INTERVAL)
      
      const heartbeatCheck = setInterval(() => {
        checkHeartbeat()
      }, 10000)
      
      inactivityCheckRef.current = setInterval(() => {
        checkInactivity()
      }, 30000)
      
      return () => {
        if (heartbeatIntervalRef.current) {
          clearInterval(heartbeatIntervalRef.current)
          heartbeatIntervalRef.current = null
        }
        clearInterval(heartbeatCheck)
        if (inactivityCheckRef.current) {
          clearInterval(inactivityCheckRef.current)
          inactivityCheckRef.current = null
        }
      }
    }
  }, [isInRoom, isAdmin, roomId])

  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isAdmin && roomId) {
        navigator.sendBeacon(
          '/api/jam/close',
          JSON.stringify({ roomId, userId: user?.id })
        )
        console.log('🚪 beforeunload - cerrando sala')
      }
    }

    window.addEventListener('beforeunload', handleBeforeUnload)
    
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload)
    }
  }, [isAdmin, roomId, user?.id])

  const enviarMetro = (m: { bpm: number, beats: number, running: boolean }) => {
    try {
      channelRef.current?.send({ type: 'broadcast', event: 'metronome', payload: m })
    } catch (e) {}
  }
  const cambiarMetro = (cambio: Partial<{ bpm: number, beats: number, running: boolean }>) => {
    if (!isAdmin) return
    const nuevo = { ...metroRef.current, ...cambio }
    nuevo.bpm = Math.max(30, Math.min(300, Math.round(nuevo.bpm)))
    metroRef.current = nuevo
    setMetro(nuevo)
    enviarMetro(nuevo)
  }

  // Motor del metrónomo: planifica los clics con el reloj de audio
  useEffect(() => {
    if (!metro.running || !isInRoom) { setMetroBeat(-1); return }
    let ctx = metroCtxRef.current
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = new AudioContext({ latencyHint: 'interactive' })
        metroCtxRef.current = ctx
      }
      ctx.resume().catch(() => {})
    } catch (e) { return }
    const c = ctx as AudioContext
    let beat = 0
    let proximo = c.currentTime + 0.1
    const clic = (t: number, acento: boolean) => {
      const o = c.createOscillator()
      const g = c.createGain()
      o.frequency.value = acento ? 1600 : 1000
      const v = metroMuteRef.current ? 0 : metroVolRef.current
      g.gain.setValueAtTime(0.0001, t)
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + 0.002)
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
      o.connect(g); g.connect(c.destination)
      o.start(t); o.stop(t + 0.06)
    }
    const timer = setInterval(() => {
      while (proximo < c.currentTime + 0.12) {
        const m = metroRef.current
        const n = beat % Math.max(1, m.beats)
        clic(proximo, n === 0)
        const espera = Math.max(0, (proximo - c.currentTime) * 1000)
        const nn = n
        setTimeout(() => setMetroBeat(nn), espera)
        proximo += 60 / m.bpm
        beat++
      }
    }, 25)
    return () => clearInterval(timer)
  }, [metro.running, isInRoom])

  // El administrador reenvía el estado cada pocos segundos (para quien entra tarde)
  useEffect(() => {
    if (!isInRoom || !isAdmin) return
    const t = setInterval(() => enviarMetro(metroRef.current), 4000)
    return () => clearInterval(t)
  }, [isInRoom, isAdmin])

  // Al salir de la sesión, el metrónomo se para
  useEffect(() => {
    if (!isInRoom) {
      const parado = { ...metroRef.current, running: false }
      metroRef.current = parado
      setMetro(parado)
    }
  }, [isInRoom])

  // Jamses: mantener la pantalla encendida dentro de la sesión.
  // Si el móvil se bloquea, suspende el micrófono y dejas de enviar audio.
  const wakeLockRef = useRef<any>(null)
  useEffect(() => {
    if (!isInRoom) return
    let activo = true
    let avisado = false
    const pedir = async () => {
      try {
        const wl = (navigator as any).wakeLock
        if (wl && document.visibilityState === 'visible' && !wakeLockRef.current) {
          const s = await wl.request('screen')
          if (!activo) { try { await s.release() } catch (e) {} return }
          wakeLockRef.current = s
          s.addEventListener('release', () => { wakeLockRef.current = null })
        }
      } catch (e) {}
      try { sendContextRef.current?.resume() } catch (e) {}
      try { metroCtxRef.current?.resume() } catch (e) {}
    }
    pedir()
    const alVolver = () => { if (document.visibilityState === 'visible') pedir() }
    document.addEventListener('visibilitychange', alVolver)
    const vigila = setInterval(() => {
      const t = rawStreamRef.current?.getAudioTracks()[0]
      if (t && t.readyState === 'ended' && !avisado) {
        avisado = true
        addMessage("Sistema", "⚠️ El micrófono se ha detenido (el móvil suspendió la app). Sal de la sesión y vuelve a entrar.")
      }
    }, 3000)
    return () => {
      activo = false
      clearInterval(vigila)
      document.removeEventListener('visibilitychange', alVolver)
      try { wakeLockRef.current?.release() } catch (e) {}
      wakeLockRef.current = null
    }
  }, [isInRoom])

  const startLocalStream = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          sampleRate: 48000,
          channelCount: 1,
          latency: 0
        } as MediaTrackConstraints,
        video: false
      })
      
      rawStreamRef.current = stream
      let enviado: MediaStream = stream
      let ctxEnvio: AudioContext | null = null
      try {
        ctxEnvio = new AudioContext({ latencyHint: 'interactive' })
        await ctxEnvio.resume()
        if (ctxEnvio.state !== 'running') throw new Error('contexto de audio detenido')
        const fuente = ctxEnvio.createMediaStreamSource(stream)
        const ganancia = ctxEnvio.createGain()
        ganancia.gain.value = inputVolume
        const destino = ctxEnvio.createMediaStreamDestination()
        destino.channelCount = 1
        destino.channelCountMode = 'explicit'
        fuente.connect(ganancia)
        ganancia.connect(destino)
        sendContextRef.current = ctxEnvio
        inputGainRef.current = ganancia
        enviado = destino.stream
      } catch (e) {
        console.warn('Sin control de volumen de entrada, se envía el micrófono directo:', e)
        ctxEnvio?.close().catch(() => {})
        sendContextRef.current = null
        inputGainRef.current = null
      }
      localStreamRef.current = enviado
      
      const tracks = stream.getAudioTracks()
      if (tracks.length > 0) {
        const settings = tracks[0].getSettings()
        setAudioTest(`✅ ${settings.sampleRate || 48}kHz`)
      }
      
      addMessage("Sistema", "🎤 Micrófono conectado")
      return true
    } catch (error) {
      console.error('Error:', error)
      setAudioTest("❌ Error")
      addMessage("Sistema", "❌ No se pudo acceder al micrófono")
      return false
    }
  }

  const enableMonitoring = async (stream: MediaStream) => {
    try {
      if (audioContextRef.current) {
        await audioContextRef.current.close()
        audioContextRef.current = null
      }
      
      const ctx = new AudioContext()
      audioContextRef.current = ctx
      
      const source = ctx.createMediaStreamSource(stream)
      const gain = ctx.createGain()
      gain.gain.value = monitorVolume
      monitorGainRef.current = gain
      
      source.connect(gain)
      gain.connect(ctx.destination)
      
      setIsMonitoring(true)
      
      if (ctx.state === 'suspended') {
        await ctx.resume()
      }
      
      addMessage("Sistema", `🔊 Monitorización (${Math.round(monitorVolume * 100)}%)`)
    } catch (error) {
      console.error('Error en monitorización:', error)
    }
  }

  const disableMonitoring = async () => {
    try {
      if (audioContextRef.current) {
        audioContextRef.current.close()
        audioContextRef.current = null
        monitorGainRef.current = null
        setIsMonitoring(false)
      }
    } catch (error) {
      console.error('Error:', error)
    }
  }

  const updateMonitorVolume = (value: number) => {
    const newVolume = Math.max(0, Math.min(2, value))
    setMonitorVolume(newVolume)
    if (monitorGainRef.current) {
      monitorGainRef.current.gain.value = newVolume
    }
  }

  const updateInputVolume = (v: number) => {
    setInputVolume(v)
    if (inputGainRef.current) inputGainRef.current.gain.value = v
  }

  const updateOutputVolume = (v: number) => {
    setOutputVolume(v)
    outputVolumeRef.current = v
    aplicarVolumenes()
  }

  const toggleEchoCancel = async () => {
    const track = (rawStreamRef.current ?? localStreamRef.current)?.getAudioTracks()[0]
    if (!track) return
    const nuevo = !echoCancel
    try {
      await track.applyConstraints({
        echoCancellation: nuevo,
        noiseSuppression: nuevo,
        autoGainControl: nuevo
      })
      setEchoCancel(nuevo)
      addMessage("Sistema", nuevo ? "🎙️ Cancelación de eco activada" : "🎼 Cancelación de eco desactivada (modo instrumento)")
    } catch (error) {
      console.error('No se pudo cambiar la cancelación de eco:', error)
      addMessage("Sistema", "⚠️ Tu navegador no permite cambiarlo sin volver a entrar en la sesión")
    }
  }

  const toggleMonitoring = async () => {
    if (isMonitoring) {
      await disableMonitoring()
    } else {
      if (localStreamRef.current) {
        await enableMonitoring(localStreamRef.current)
      }
    }
  }

  // ============ WEBRTC - PUBLISHER ============
  const createPeerConnection = (targetId: string) => {
    console.log(`🔗 Creando conexión con: ${targetId}`)
    const pc = new RTCPeerConnection(PEER_CONFIG)
    peerConnectionsRef.current.set(targetId, pc)
    pendingCandidatesRef.current.set(targetId, [])

    // ✅ Añadir tracks locales (siempre, porque soy publisher)
    if (localStreamRef.current) {
      console.log('📤 Añadiendo tracks de audio a la conexión')
      localStreamRef.current.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current!)
        console.log(`📤 Track añadido: ${track.kind}`)
      })
    }

    pc.ontrack = (event) => {
      console.log(`📥 Audio remoto recibido de: ${targetId}`)
      let audioEl = audioElementsRef.current.get(targetId)
      if (!audioEl) {
        audioEl = new Audio()
        audioEl.autoplay = true
        audioEl.volume = outputVolumeRef.current
        audioElementsRef.current.set(targetId, audioEl)
        console.log('🔊 Nuevo elemento de audio creado para:', targetId)
      }
      audioEl.srcObject = event.streams[0]
      try { (event.receiver as any).playoutDelayHint = 0 } catch (e) {}
      aplicarVolumenes()
      audioEl.play().catch(e => console.log('Error playing audio:', e))
      addMessage("Sistema", `🔊 Audio recibido de ${targetId.slice(0, 6)}`)
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && channelRef.current) {
        console.log('🧊 ICE candidate enviado a:', targetId)
        channelRef.current.send({
          type: 'broadcast',
          event: 'ice-candidate',
          payload: {
            fromId: userIdRef.current,
            targetId: targetId,
            candidate: event.candidate
          }
        })
      }
    }

    pc.onconnectionstatechange = () => {
      const state = pc.connectionState
      console.log(`🔗 Estado de conexión con ${targetId.slice(0, 6)}:`, state)
      
      if (state === 'connected') {
        addMessage("Sistema", `✅ Conectado con ${targetId.slice(0, 6)}`)
        setAudioTest(`✅ Conectado`)
      }
      
      if (state === 'disconnected' || state === 'failed') {
        console.log(`⚠️ Conexión perdida con ${targetId.slice(0, 6)}`)
        cleanupPeerConnection(targetId)
      }
    }

    return pc
  }

  const cleanupPeerConnection = (targetId: string) => {
    const pc = peerConnectionsRef.current.get(targetId)
    if (pc) {
      pc.close()
      peerConnectionsRef.current.delete(targetId)
    }
    pendingCandidatesRef.current.delete(targetId)
    const audioEl = audioElementsRef.current.get(targetId)
    if (audioEl) {
      audioEl.pause()
      audioEl.srcObject = null
      audioElementsRef.current.delete(targetId)
    }
  }

  // ✅ PUBLISHER: Siempre crea ofertas (el oyente nunca crea ofertas)
  const createOffer = async (targetId: string) => {
    try {
      console.log(`📤 Creando oferta para: ${targetId}`)
      
      if (!localStreamRef.current) {
        console.error('❌ No hay stream local para enviar')
        return
      }
      
      if (peerConnectionsRef.current.has(targetId)) {
        console.log(`⚠️ Ya existe conexión con ${targetId}`)
        return
      }
      
      const pc = createPeerConnection(targetId)
      
      const ofertaBase = await pc.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: false
      })
      const offer = { type: ofertaBase.type, sdp: optimizarSDP(ofertaBase.sdp || '') }
      
      console.log('📤 Oferta creada, estableciendo local description...')
      await pc.setLocalDescription(offer)
      console.log('📤 Local description establecido')
      
      // ✅ Enviar candidatos pendientes
      const pending = pendingCandidatesRef.current.get(targetId) || []
      for (const candidate of pending) {
        try {
          await pc.addIceCandidate(candidate)
        } catch (e) {}
      }
      pendingCandidatesRef.current.set(targetId, [])
      
      if (channelRef.current) {
        channelRef.current.send({
          type: 'broadcast',
          event: 'offer',
          payload: {
            fromId: userIdRef.current,
            targetId: targetId,
            offer: offer
          }
        })
        console.log('📤 Oferta enviada a:', targetId)
      } else {
        console.error('❌ No hay canal para enviar la oferta')
      }
    } catch (error) {
      console.error('❌ Error creando oferta:', error)
    }
  }

  const handleOffer = async (fromId: string, offer: RTCSessionDescriptionInit) => {
    // ✅ PUBLISHER: No debería recibir ofertas, pero por si acaso
    console.warn('⚠️ Publisher recibió oferta de', fromId, '- ignorando')
  }

  const handleAnswer = async (fromId: string, answer: RTCSessionDescriptionInit) => {
    try {
      console.log('📥 Answer recibido de:', fromId)
      const pc = peerConnectionsRef.current.get(fromId)
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(answer))
        console.log('📥 Remote description establecido (answer)')
        
        // ✅ Aplicar candidatos pendientes
        const pending = pendingCandidatesRef.current.get(fromId) || []
        for (const candidate of pending) {
          try {
            await pc.addIceCandidate(candidate)
          } catch (e) {}
        }
        pendingCandidatesRef.current.set(fromId, [])
      } else {
        console.warn('⚠️ No se encontró peer connection para:', fromId)
      }
    } catch (error) {
      console.error('❌ Error manejando answer:', error)
    }
  }

  const handleIceCandidate = async (fromId: string, candidate: RTCIceCandidateInit) => {
    try {
      console.log('🧊 ICE candidate recibido de:', fromId)
      const pc = peerConnectionsRef.current.get(fromId)
      if (pc) {
        // ✅ Si ya tiene remote description, añadir directamente
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate))
          console.log('🧊 ICE candidate añadido')
        } else {
          // ✅ Guardar en cola para cuando llegue remote description
          console.log('🧊 ICE candidate guardado en cola (remote description no listo)')
          const pending = pendingCandidatesRef.current.get(fromId) || []
          pending.push(new RTCIceCandidate(candidate))
          pendingCandidatesRef.current.set(fromId, pending)
        }
      } else {
        console.warn('⚠️ No se encontró peer connection para:', fromId)
      }
    } catch (error) {
      console.error('❌ Error añadiendo ICE candidate:', error)
    }
  }

  const connectToAll = async () => {
    const others = participants.filter(p => p.id !== userIdRef.current)
    console.log(`🔗 Conectando con ${others.length} participantes (oyentes)`)
    for (const p of others) {
      if (!peerConnectionsRef.current.has(p.id)) {
        await createOffer(p.id)
      }
    }
  }

  // ============ GESTIÓN DE SALAS ============
  const createRoom = async (category: CategoryKey) => {
    if (!selectedInstrument) {
      addMessage("Sistema", "⚠️ Selecciona un instrumento")
      return
    }

    const newRoomId = crypto.randomUUID()
    setRoomId(newRoomId)
    setIsAdmin(true)
    setSelectedCategory(category)
    setRoomCategory(category)
    userIdRef.current = user?.id || `local-${Date.now()}`
    
    if (typeof window !== 'undefined') {
      sessionStorage.setItem('jamRoomId', newRoomId)
      sessionStorage.setItem('jamIsAdmin', 'true')
    }
    
    const ok = await startLocalStream()
    if (!ok) return
    
    try {
      const { error } = await supabase
        .from('jam_sessions')
        .insert({
          id: newRoomId,
          name: roomName || `Jam ${newRoomId.slice(0, 6)}`,
          visibility: visibility,
          owner_id: user?.id,
          category: category,
          instrument: selectedInstrument,
          description: `Sesión de ${category}`,
          max_participants: 10,
          is_active: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })

      if (error) {
        console.error('Error guardando sala:', error)
        addMessage("Sistema", `⚠️ Error: ${error.message}`)
        return
      }
      
      addMessage("Sistema", `✅ Sesión guardada`)
    } catch (error: any) {
      console.error('Error:', error)
      addMessage("Sistema", `⚠️ Error: ${error.message}`)
      return
    }
    
    setIsInRoom(true)
    setView('room')
    setParticipants([{ 
      id: userIdRef.current, 
      name: myName || user?.email || 'Anónimo',
      instrument: selectedInstrument,
      isAdmin: true,
      isListener: false
    }])
    
    addMessage("Sistema", `👑 ${myName} creó la sesión (${visibility})`)
    // ✅ Pasar el rol explícitamente
    subscribeToRoom(newRoomId, category, {
      isAdmin: true,
      isListener: false
    })
    
    if (isAdmin) {
      loadRequests(newRoomId)
    }
    
    registerActivity()
  }

  const joinRoom = async (sessionId: string) => {
    if (!selectedInstrument) {
      addMessage("Sistema", "⚠️ Selecciona un instrumento")
      return
    }

    const session = publicSessions.find(s => s.id === sessionId)
    if (session && session.visibility === 'private') {
      const confirmJoin = confirm('Esta sesión es privada. ¿Quieres solicitar unión al administrador?')
      if (confirmJoin) {
        await requestToJoin(sessionId)
      }
      return
    }

    setIsAdmin(false)
    userIdRef.current = user?.id || `local-${Date.now()}`
    
    const ok = await startLocalStream()
    if (!ok) return
    
    setIsInRoom(true)
    setView('room')
    setParticipants([{ 
      id: userIdRef.current, 
      name: myName || user?.email || 'Anónimo',
      instrument: selectedInstrument,
      isAdmin: false,
      isListener: false
    }])
    addMessage("Sistema", `🎵 ${myName} se unió`)
    // ✅ Pasar el rol explícitamente
    subscribeToRoom(sessionId, session?.category || 'moderna', {
      isAdmin: false,
      isListener: false
    })
    
    registerActivity()
  }

  const subscribeToRoom = (roomId: string, category: string, role: { isAdmin: boolean, isListener: boolean }) => {
    if (channelRef.current) {
      channelRef.current.unsubscribe()
    }

    console.log(`🔑 Suscribiéndose a sala: ${roomId} con rol:`, role)
    
    const userId = crypto.randomUUID()
    userIdRef.current = userId
    console.log(`👤 Usuario ID: ${userId}`)
    
    const channel = supabase.channel(`jam:${roomId}`)
    channelRef.current = channel

    // ✅ PRESENCE: Sincronizar participantes
    channel.on('presence', { event: 'sync' }, () => {
      const state = channel.presenceState()
      console.log('📡 PRESENCE SYNC:', state)
      
      const newParticipants: any[] = []
      Object.values(state).forEach((presence: any) => {
        presence.forEach((p: any) => {
          if (!newParticipants.some(existing => existing.id === p.id)) {
            newParticipants.push({
              id: p.id,
              name: p.name || 'Anónimo',
              instrument: p.instrument || 'Sin instrumento',
              isAdmin: p.isAdmin || false,
              isListener: p.isListener || false
            })
          }
        })
      })
      
      console.log('👥 Participantes únicos:', newParticipants)
      setParticipants(newParticipants)
      
      // ✅ SOLO EL PUBLISHER (admin o músico) CREA OFERTAS
      const isPublisher = !role.isListener
      if (isPublisher) {
        const others = newParticipants.filter(p => p.id !== userIdRef.current && (p.isListener || userIdRef.current < p.id))
        console.log(`🔗 Conectando con ${others.length} participantes`)
        
        others.forEach(p => {
          if (!peerConnectionsRef.current.has(p.id)) {
            console.log(`🔗 Creando oferta para: ${p.name} (${p.id.slice(0,6)})`)
            setTimeout(() => createOffer(p.id), 500)
          }
        })
      } else {
        console.log('🎧 Modo oyente - esperando ofertas del publisher')
      }
    })

    channel
      .on('broadcast', { event: 'user-joined' }, ({ payload }) => {
        console.log('👤 user-joined:', payload)
        addMessage("Sistema", `👤 ${payload.name} (${payload.instrument}) se unió`)
        setParticipants(prev => {
          if (!prev.find(p => p.id === payload.id)) {
            return [...prev, { 
              id: payload.id, 
              name: payload.name, 
              instrument: payload.instrument || 'Sin instrumento',
              isAdmin: payload.isAdmin || false,
              isListener: payload.isListener || false
            }]
          }
          return prev
        })
        
        // ✅ Si soy publisher y alguien se une, crear oferta
        const isPublisher = !role.isListener
        if (isPublisher && payload.id !== userIdRef.current) {
          setTimeout(() => {
            if (!peerConnectionsRef.current.has(payload.id)) {
              createOffer(payload.id)
            }
          }, 1000)
        }
        registerActivity()
      })
      .on('broadcast', { event: 'user-left' }, ({ payload }) => {
        console.log('👤 user-left:', payload)
        addMessage("Sistema", `👤 ${payload.name} salió`)
        setParticipants(prev => prev.filter(p => p.id !== payload.id))
        cleanupPeerConnection(payload.id)
        registerActivity()
      })
      .on('broadcast', { event: 'offer' }, ({ payload }) => {
        console.log('📥 Broadcast offer recibido:', payload)
        if (payload.targetId === userIdRef.current) {
          handleOfferFromPublisher(payload.fromId, payload.offer)
        }
        registerActivity()
      })
      .on('broadcast', { event: 'answer' }, ({ payload }) => {
        console.log('📥 Broadcast answer recibido:', payload)
        if (payload.targetId === userIdRef.current) {
          handleAnswer(payload.fromId, payload.answer)
        }
        registerActivity()
      })
      .on('broadcast', { event: 'ice-candidate' }, ({ payload }) => {
        console.log('📥 Broadcast ice-candidate recibido:', payload)
        if (payload.targetId === userIdRef.current) {
          handleIceCandidate(payload.fromId, payload.candidate)
        }
        registerActivity()
      })
      .on('broadcast', { event: 'message' }, ({ payload }) => {
        addMessage(payload.user, payload.text)
        registerActivity()
      })
      .on('broadcast', { event: 'metronome' }, ({ payload }) => {
        if (!payload || typeof payload.bpm !== 'number') return
        const m = {
          bpm: Math.max(30, Math.min(300, Math.round(payload.bpm))),
          beats: Math.max(1, Math.min(12, Math.round(payload.beats || 4))),
          running: !!payload.running
        }
        metroRef.current = m
        setMetro(m)
      })
      .subscribe(async (status) => {
        console.log('📡 Estado del canal:', status)
        
        if (status === 'SUBSCRIBED') {
          console.log('📡 Canal suscrito')
          
          const trackData = {
            id: userIdRef.current,
            name: role.isListener ? '🎧 Oyente' : myName || 'Anónimo',
            instrument: role.isListener ? '🎧 Escuchando' : selectedInstrument,
            isAdmin: role.isAdmin,
            isListener: role.isListener
          }
          
          console.log('📤 Trackeando presencia:', trackData)
          await channel.track(trackData)
          
          console.log('✅ Presencia trackeada')
          
          // ✅ Si soy publisher, conectar con participantes existentes
          const isPublisher = !role.isListener
          if (isPublisher) {
            setTimeout(() => {
              const state = channel.presenceState()
              console.log('📡 Estado de presencia después de track:', state)
              
              const participantsList = Object.values(state).flat() as any[]
              console.log('👥 Participantes en presencia:', participantsList.map((p: any) => p.name))
              
              const newParticipants = participantsList.map((p: any) => ({
                id: p.id,
                name: p.name || 'Anónimo',
                instrument: p.instrument || 'Sin instrumento',
                isAdmin: p.isAdmin || false,
                isListener: p.isListener || false
              }))
              
              setParticipants(newParticipants)
              
              const others = newParticipants.filter(p => p.id !== userIdRef.current && (p.isListener || userIdRef.current < p.id))
              console.log(`🔗 Conectando con ${others.length} participantes`)
              
              for (const p of others) {
                if (!peerConnectionsRef.current.has(p.id)) {
                  console.log(`🔗 Creando oferta para: ${p.name}`)
                  createOffer(p.id)
                }
              }
            }, 1000)
          }
        }
      })
  }

  // ✅ LISTENER: Manejar oferta del publisher
  const handleOfferFromPublisher = async (fromId: string, offer: RTCSessionDescriptionInit) => {
    try {
      console.log('🎧 Oyente - manejando oferta del publisher:', fromId)
      
      const pc = new RTCPeerConnection(PEER_CONFIG)
      peerConnectionsRef.current.set(fromId, pc)
      pendingCandidatesRef.current.set(fromId, [])

      // Enviar tambien mi microfono (audio en los dos sentidos)
      localStreamRef.current?.getTracks().forEach(track => {
        pc.addTrack(track, localStreamRef.current!)
      })

      pc.ontrack = (event) => {
        console.log(`📥 Audio remoto recibido de: ${fromId}`)
        let audioEl = audioElementsRef.current.get(fromId)
        if (!audioEl) {
          audioEl = new Audio()
          audioEl.autoplay = true
          audioEl.volume = outputVolumeRef.current
          audioElementsRef.current.set(fromId, audioEl)
          console.log('🔊 Nuevo elemento de audio creado para:', fromId)
        }
        audioEl.srcObject = event.streams[0]
        try { (event.receiver as any).playoutDelayHint = 0 } catch (e) {}
        aplicarVolumenes()
        audioEl.play().catch(e => console.log('Error playing audio:', e))
        addMessage("Sistema", `🔊 Audio recibido de ${fromId.slice(0, 6)}`)
        setAudioTest(`🔊 Escuchando`)
      }

      pc.onicecandidate = (event) => {
        if (event.candidate && channelRef.current) {
          console.log('🧊 ICE candidate enviado a:', fromId)
          channelRef.current.send({
            type: 'broadcast',
            event: 'ice-candidate',
            payload: {
              fromId: userIdRef.current,
              targetId: fromId,
              candidate: event.candidate
            }
          })
        }
      }

      pc.onconnectionstatechange = () => {
        const state = pc.connectionState
        console.log(`🔗 Estado de conexión con ${fromId.slice(0, 6)}:`, state)
        if (state === 'connected') {
          setAudioTest(`✅ Conectado`)
        }
        if (state === 'disconnected' || state === 'failed') {
          cleanupPeerConnection(fromId)
        }
      }

      console.log('📥 Estableciendo remote description...')
      await pc.setRemoteDescription(new RTCSessionDescription(offer))
      console.log('📥 Remote description establecido')
      
      // ✅ Aplicar candidatos pendientes
      const pending = pendingCandidatesRef.current.get(fromId) || []
      for (const candidate of pending) {
        try {
          await pc.addIceCandidate(candidate)
        } catch (e) {}
      }
      pendingCandidatesRef.current.set(fromId, [])
      
      const answerBase = await pc.createAnswer()
      const answer = { type: answerBase.type, sdp: optimizarSDP(answerBase.sdp || '') }
      console.log('📥 Answer creado')
      
      await pc.setLocalDescription(answer)
      console.log('📥 Local description establecido (answer)')
      
      if (channelRef.current) {
        channelRef.current.send({
          type: 'broadcast',
          event: 'answer',
          payload: {
            fromId: userIdRef.current,
            targetId: fromId,
            answer: answer
          }
        })
        console.log('📥 Answer enviado a:', fromId)
      }
    } catch (error) {
      console.error('❌ Error manejando oferta del publisher:', error)
    }
  }

  const toggleMute = () => {
    if (localStreamRef.current) {
      const track = localStreamRef.current.getAudioTracks()[0]
      if (track) {
        track.enabled = !track.enabled
        setIsMuted(!isMuted)
        addMessage("Sistema", isMuted ? "🎤 Micrófono activado" : "🔇 Micrófono desactivado")
      }
    }
    registerActivity()
  }

  const sendMessage = () => {
    if (!inputMessage.trim()) return
    
    if (channelRef.current) {
      channelRef.current.send({
        type: 'broadcast',
        event: 'message',
        payload: {
          user: myName || user?.email || 'Anónimo',
          text: inputMessage.trim()
        }
      })
    }
    
    addMessage(myName || user?.email || 'Anónimo', inputMessage)
    setInputMessage("")
    registerActivity()
  }

  const loadRequests = async (jamId: string) => {
    try {
      const { data, error } = await supabase
        .from('jam_requests')
        .select('*')
        .eq('jam_id', jamId)
        .eq('status', 'pending')

      if (error) throw error
      setRequests(data || [])
    } catch (error) {
      console.error('Error cargando solicitudes:', error)
    }
  }

  const requestToJoin = async (sessionId: string) => {
    if (!user) {
      alert('Debes iniciar sesión')
      return
    }

    try {
      const { error } = await supabase
        .from('jam_requests')
        .insert({
          jam_id: sessionId,
          user_id: user.id,
          user_name: myName || user.email,
          instrument: selectedInstrument || 'Sin instrumento',
          status: 'pending'
        })

      if (error) throw error
      alert('✅ Solicitud enviada al administrador')
    } catch (error) {
      console.error('Error:', error)
      alert('❌ Error al enviar solicitud')
    }
  }

  const approveRequest = async (requestId: string, jamId: string) => {
    try {
      await supabase
        .from('jam_requests')
        .update({ status: 'approved' })
        .eq('id', requestId)
      
      loadRequests(jamId)
      addMessage("Sistema", "✅ Solicitud aceptada")
    } catch (error) {
      console.error('Error:', error)
    }
  }

  const rejectRequest = async (requestId: string, jamId: string) => {
    try {
      await supabase
        .from('jam_requests')
        .update({ status: 'rejected' })
        .eq('id', requestId)
      
      loadRequests(jamId)
      addMessage("Sistema", "❌ Solicitud rechazada")
    } catch (error) {
      console.error('Error:', error)
    }
  }

  const loadPublicSessions = async () => {
    try {
      const publicas = 'and(visibility.eq.public,is_active.eq.true)'
      const { data, error } = await supabase
        .from('jam_sessions')
        .select('*')
        .or(user ? `${publicas},owner_id.eq.${user.id}` : publicas)
        .order('created_at', { ascending: false })

      if (error) throw error
      setPublicSessions(data || [])
    } catch (error) {
      console.error('Error cargando sesiones:', error)
    }
  }

  useEffect(() => {
    if (!isInRoom) { setDiag([]); return }
    let activo = true
    const medir = async () => {
      const d = await recolectarDiagnostico(peerConnectionsRef.current, bajaLatencia)
      if (activo) setDiag(d)
    }
    medir()
    const t = setInterval(medir, 2000)
    return () => { activo = false; clearInterval(t) }
  }, [isInRoom, bajaLatencia])

  useEffect(() => {
    if (view === 'browse') {
      loadPublicSessions()
    }
  }, [view, user?.id])

  if (!user) {
    const visibles = publicSessions.filter(s => s.is_active !== false && s.visibility !== 'private')
    return (
      <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "#0a0a0a", color: "white", padding: "20px", maxWidth: "800px", margin: "0 auto" }}>
        <h1 style={{ fontSize: 32, marginBottom: 8 }}>🎵 Sesiones de música</h1>
        <p style={{ color: "#6b7280", marginBottom: 20 }}>Escucha las sesiones públicas en directo, sin necesidad de cuenta.</p>

        <div style={{ background: "rgba(251,191,36,0.08)", border: "1px solid rgba(251,191,36,0.2)", borderRadius: 10, padding: "14px 16px", marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
          <span style={{ color: "#d1d5db", fontSize: 14 }}>🎸 Para tocar en una sesión o crear la tuya necesitas una cuenta.</span>
          <div style={{ display: "flex", gap: 8 }}>
            <Link href="/login" style={{ padding: "8px 18px", background: "#10b981", color: "white", borderRadius: 8, textDecoration: "none", fontWeight: "bold", fontSize: 14 }}>Iniciar sesión</Link>
            <Link href="/register" style={{ padding: "8px 18px", background: "rgba(255,255,255,0.05)", color: "white", borderRadius: 8, textDecoration: "none", border: "1px solid rgba(255,255,255,0.1)", fontSize: 14 }}>Registrarse</Link>
          </div>
        </div>

        <h3 style={{ margin: "0 0 12px 0", color: "#9ca3af", fontSize: 16 }}>🌍 Sesiones públicas en vivo</h3>
        {visibles.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No hay sesiones públicas activas ahora mismo.</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {visibles.map((session) => (
              <div key={session.id} style={{ background: "rgba(255,255,255,0.03)", borderRadius: 8, padding: "12px 16px", border: "1px solid rgba(255,255,255,0.05)", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <div style={{ fontWeight: "bold", color: "white" }}>{session.name || session.id.slice(0, 6)}</div>
                  <div style={{ fontSize: 12, color: "#6b7280" }}>🎵 {session.category || 'Sin categoría'}</div>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <Link href="/discover" style={{ padding: "6px 14px", background: "#8b5cf6", color: "white", borderRadius: 6, textDecoration: "none", fontSize: 12 }}>🎧 Escuchar</Link>
                  <Link href="/login" style={{ padding: "6px 14px", background: "rgba(16,185,129,0.15)", color: "#10b981", border: "1px solid rgba(16,185,129,0.3)", borderRadius: 6, textDecoration: "none", fontSize: 12 }}>Unirse (requiere cuenta)</Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  if (!isNameSet) {
    return (
      <div style={{ display: "flex", minHeight: "100vh", background: "#0a0a0a", color: "white", alignItems: "center", justifyContent: "center", padding: "20px" }}>
        <div style={{ maxWidth: 400, width: "100%", padding: 40, borderRadius: 16, background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", textAlign: "center" }}>
          <h1 style={{ fontSize: 48, marginBottom: 8 }}>🎵</h1>
          <h2 style={{ marginBottom: 24 }}>Jamses</h2>
          <p style={{ color: "#6b7280", marginBottom: 16 }}>Introduce tu nombre para la Jam</p>
          <input type="text" value={myName} onChange={(e) => setMyName(e.target.value)} placeholder="Tu nombre" style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid #333", background: "rgba(255,255,255,0.05)", color: "white", fontSize: 16, marginBottom: 16 }} onKeyPress={(e) => e.key === "Enter" && myName.trim() && setIsNameSet(true)} />
          <button onClick={() => { if (myName.trim()) setIsNameSet(true) }} disabled={!myName.trim()} style={{ width: "100%", padding: "14px", background: myName.trim() ? "#10b981" : "#444", color: "white", border: "none", borderRadius: 8, fontSize: 16, fontWeight: "bold", cursor: myName.trim() ? "pointer" : "not-allowed" }}>Entrar</button>
        </div>
      </div>
    )
  }

  if (view === 'browse') {
    return (
      <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "#0a0a0a", color: "white", padding: "20px", maxWidth: "800px", margin: "0 auto" }}>
        <h1 style={{ fontSize: 32, marginBottom: 8 }}>🎵 Sesiones de música</h1>
        <p style={{ color: "#6b7280", marginBottom: 20 }}>Encuentra sesiones públicas o crea la tuya</p>

        <div style={{ background: "rgba(255,255,255,0.03)", borderRadius: 8, padding: "16px", border: "1px solid rgba(255,255,255,0.05)", marginBottom: "20px" }}>
          <h3 style={{ margin: "0 0 12px 0", color: "#10b981", fontSize: 16 }}>🎸 Crear nueva sesión</h3>
          
          <div style={{ marginBottom: 8 }}>
            <input type="text" value={roomName} onChange={(e) => setRoomName(e.target.value)} placeholder="Nombre de la sesión" style={{ width: "100%", padding: "10px 14px", borderRadius: 8, border: "1px solid #333", background: "rgba(255,255,255,0.05)", color: "white", fontSize: 14, marginBottom: 8 }} />
            <div style={{ display: "flex", gap: "12px", marginBottom: 8 }}>
              <label style={{ display: "flex", alignItems: "center", gap: "6px", color: "#9ca3af", fontSize: 14 }}>
                <input type="radio" name="visibility" value="public" checked={visibility === 'public'} onChange={() => setVisibility('public')} />
                🌍 Pública
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "6px", color: "#9ca3af", fontSize: 14 }}>
                <input type="radio" name="visibility" value="private" checked={visibility === 'private'} onChange={() => setVisibility('private')} />
                🔒 Privada
              </label>
            </div>
          </div>
          
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <select value={selectedCategory || ''} onChange={(e) => setSelectedCategory(e.target.value as CategoryKey)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #333", background: "rgba(255,255,255,0.05)", color: "white", flex: 1 }}>
              <option value="">Selecciona categoría</option>
              {Object.entries(CATEGORIES).map(([key, cat]) => (
                <option key={key} value={key}>{cat.name}</option>
              ))}
            </select>
            <select value={selectedInstrument} onChange={(e) => setSelectedInstrument(e.target.value)} style={{ padding: "8px 12px", borderRadius: 8, border: "1px solid #333", background: "rgba(255,255,255,0.05)", color: "white", flex: 1 }}>
              <option value="">Selecciona instrumento</option>
              {selectedCategory && CATEGORIES[selectedCategory]?.instruments.map((inst) => (
                <option key={inst} value={inst}>{getInstrumentEmoji(inst)} {inst}</option>
              ))}
            </select>
          </div>
          
          <button onClick={() => { if (selectedCategory && selectedInstrument) createRoom(selectedCategory) }} disabled={!selectedCategory || !selectedInstrument} style={{ width: "100%", marginTop: 8, padding: "12px", background: (selectedCategory && selectedInstrument) ? "#10b981" : "#444", color: "white", border: "none", borderRadius: 8, fontWeight: "bold", cursor: (selectedCategory && selectedInstrument) ? "pointer" : "not-allowed" }}>
            🎸 Crear sesión {visibility === 'public' ? 'pública' : 'privada'}
          </button>
        </div>

        <h3 style={{ margin: "0 0 12px 0", color: "#9ca3af", fontSize: 16 }}>🌍 Sesiones públicas activas y mis sesiones</h3>
        
        {publicSessions.length === 0 ? (
          <p style={{ color: "#6b7280" }}>No hay sesiones públicas activas</p>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
            {publicSessions.map((session) => (
              <div key={session.id} style={{ background: "rgba(255,255,255,0.03)", borderRadius: 8, padding: "12px 16px", border: "1px solid rgba(255,255,255,0.05)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "8px" }}>
                  <div>
                    <div style={{ fontWeight: "bold", color: "white" }}>{session.name || session.id.slice(0, 6)}</div>
                    <div style={{ fontSize: 12, color: "#6b7280" }}>
                      {session.owner_id === user?.id ? '👤 Tú' : '👤 Músico'} · 🎵 {session.category || 'Sin categoría'}{session.is_active === false ? ' · ⏸ cerrada' : ''}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    {session.owner_id !== user?.id && (
                      <button 
                        onClick={() => {
                          // Redirigir a discover para escuchar
                          window.location.href = '/discover'
                        }} 
                        style={{ padding: "6px 14px", background: "#8b5cf6", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12 }}
                      >
                        🎧 Escuchar
                      </button>
                    )}
                    {session.is_active !== false && (
                    <button onClick={() => {
                      setRoomId(session.id)
                      setRoomCategory(session.category || 'moderna')
                      setSelectedCategory(session.category as CategoryKey || 'moderna')
                      joinRoom(session.id)
                    }} style={{ padding: "6px 14px", background: "#10b981", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12 }}>
                      Unirse
                    </button>
                    )}
                    {session.owner_id === user?.id && (
                      <button onClick={() => deleteFromList(session.id)} style={{ padding: "6px 14px", background: "#ef4444", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12 }}>
                        🗑️ Eliminar
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  const pistas = participants
    .filter(p => !p.isListener)
    .sort((a, b) => (a.id === userIdRef.current ? -1 : 0) - (b.id === userIdRef.current ? -1 : 0))
  const oyentes = participants.length - pistas.length
  const mensajesChat = messages.filter(m => m.user !== "Sistema")
  const ultimoAviso = messages.filter(m => m.user === "Sistema").slice(-1)[0]

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", background: "#0a0a0a", color: "white", padding: "16px", maxWidth: "1200px", margin: "0 auto" }}>
      <style>{`
        .jm-grid { display: grid; gap: 12px; grid-template-columns: minmax(0, 1fr); }
        @media (min-width: 980px) { .jm-grid { grid-template-columns: minmax(0, 1fr) 340px; align-items: start; } }
        .jm-fader { height: 26px; cursor: pointer; }
      `}</style>
      {/* Jamses: cabecera de la sesión */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12, padding: "10px 14px", background: "#0f0f10", borderRadius: 10, border: "1px solid rgba(255,255,255,0.08)", flexWrap: "wrap", gap: 8, position: "relative" }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: audioTest?.includes("✅") || audioTest?.includes("🔊") ? "#10b981" : "#fbbf24", boxShadow: "0 0 8px " + (audioTest?.includes("✅") || audioTest?.includes("🔊") ? "#10b981" : "#fbbf24") }} />
            <span style={{ fontSize: 16, fontWeight: "bold", color: "white", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 260 }}>{roomName || publicSessions.find(s => s.id === roomId)?.name || "Sesión"}</span>
            {isAdmin && <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 10, letterSpacing: 1, padding: "2px 6px", borderRadius: 4, background: "rgba(251,191,36,0.15)", color: "#fbbf24" }}>ADMIN</span>}
          </div>
          <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#6b7280", marginTop: 3 }}>
            {roomCategory ? (CATEGORIES[roomCategory as CategoryKey]?.name || roomCategory).replace(/^\S+\s/, "") : "Sin categoría"} · {pistas.length} {pistas.length === 1 ? "músico" : "músicos"}{oyentes > 0 ? ` · ${oyentes} ${oyentes === 1 ? "oyente" : "oyentes"}` : ""}{audioTest ? ` · ${audioTest.replace(/^\S+\s/, "")}` : ""}
          </div>
        </div>
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {inactivityWarning && isAdmin && (
            <span style={{ color: "#ef4444", fontSize: 12, fontWeight: "bold" }}>⚠️ Cierre por inactividad</span>
          )}
          {isAdmin && requests.length > 0 && (
            <button onClick={() => setShowRequests(!showRequests)} style={{ padding: "4px 10px", background: "#fbbf24", color: "black", border: "none", borderRadius: 12, cursor: "pointer", fontSize: 12, fontWeight: "bold" }}>
              📩 {requests.length}
            </button>
          )}
          {isAdmin && (
            <div style={{ position: "relative" }}>
              <button title="Opciones de la sesión" onClick={() => setMenuAdmin(v => !v)} style={{ width: 34, height: 32, borderRadius: 6, border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)", color: "white", cursor: "pointer", fontSize: 18, lineHeight: 1 }}>⋯</button>
              {menuAdmin && (
                <>
                  <div onClick={() => setMenuAdmin(false)} style={{ position: "fixed", inset: 0, zIndex: 900 }} />
                  <div style={{ position: "absolute", right: 0, top: 38, zIndex: 901, minWidth: 210, background: "#161616", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 10, padding: 6, boxShadow: "0 8px 24px rgba(0,0,0,0.5)" }}>
                    <button onClick={() => { setMenuAdmin(false); registerActivity(); addMessage("Sistema", "🔄 Actividad registrada") }} style={{ display: "block", width: "100%", textAlign: "left", padding: "9px 12px", background: "transparent", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13 }}>🔄 Mantener activa</button>
                    <button onClick={() => { setMenuAdmin(false); deleteRoom() }} style={{ display: "block", width: "100%", textAlign: "left", padding: "9px 12px", background: "transparent", color: "#ef4444", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 13 }}>🗑️ Eliminar sesión…</button>
                  </div>
                </>
              )}
            </div>
          )}
          <button onClick={() => (isAdmin ? setConfirmSalida(true) : leaveRoom())} style={{ padding: "6px 14px", height: 32, background: "rgba(239,68,68,0.15)", color: "#ef4444", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 6, cursor: "pointer", fontSize: 13, fontWeight: "bold" }}>Salir</button>
        </div>
        {confirmSalida && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 20 }}>
            <div style={{ maxWidth: 380, width: "100%", background: "#161616", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 14, padding: 24, textAlign: "center" }}>
              <h3 style={{ margin: "0 0 8px", color: "white" }}>¿Qué hacemos con la sesión?</h3>
              <p style={{ margin: "0 0 20px", color: "#9ca3af", fontSize: 14 }}>Eres el propietario. Si la dejas, sigue abierta para los demás sin ti, y podrás borrarla cuando quieras desde la lista de sesiones.</p>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <button onClick={async () => { setConfirmSalida(false); if (await deleteRoomSilent()) leaveRoom() }} style={{ padding: "10px", background: "#ef4444", color: "white", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: "bold" }}>🗑️ Borrar la sesión</button>
                <button onClick={() => { setConfirmSalida(false); leaveRoom(true) }} style={{ padding: "10px", background: "rgba(255,255,255,0.08)", color: "white", border: "1px solid rgba(255,255,255,0.15)", borderRadius: 8, cursor: "pointer" }}>🚪 Dejarla abierta (sigue sin mí)</button>
                <button onClick={() => setConfirmSalida(false)} style={{ padding: "10px", background: "transparent", color: "#9ca3af", border: "none", cursor: "pointer" }}>Cancelar, seguir en la sesión</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {isAdmin && showRequests && requests.length > 0 && (
        <div style={{ background: "rgba(251,191,36,0.1)", borderRadius: 8, padding: "12px", border: "1px solid rgba(251,191,36,0.2)", marginBottom: "12px" }}>
          <h4 style={{ margin: "0 0 8px 0", color: "#fbbf24", fontSize: 14 }}>📩 Solicitudes pendientes</h4>
          {requests.map((req) => (
            <div key={req.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0", borderBottom: "1px solid rgba(255,255,255,0.05)" }}>
              <span style={{ fontSize: 13 }}>{req.user_name} - {req.instrument}</span>
              <div style={{ display: "flex", gap: "6px" }}>
                <button onClick={() => approveRequest(req.id, req.jam_id)} style={{ padding: "2px 12px", background: "#10b981", color: "white", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 12 }}>✅</button>
                <button onClick={() => rejectRequest(req.id, req.jam_id)} style={{ padding: "2px 12px", background: "#ef4444", color: "white", border: "none", borderRadius: 4, cursor: "pointer", fontSize: 12 }}>❌</button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="jm-grid">
      <div style={{ minWidth: 0 }}>
      {/* Jamses: mezclador multipista (estilo estudio) */}
      <div style={{ background: "#0d0d0e", backgroundImage: "linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)", backgroundSize: "24px 24px", borderRadius: 12, border: "1px solid rgba(255,255,255,0.12)", overflow: "hidden" }}>

        {/* Transporte: tempo, compás y metrónomo */}
        <div style={{ display: "flex", alignItems: "center", gap: 18, flexWrap: "wrap", padding: "12px 16px", background: "rgba(0,0,0,0.45)", borderBottom: "1px solid rgba(255,255,255,0.1)", opacity: metroMute ? 0.8 : 1 }}>
          <div>
            <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 10, letterSpacing: 1.5, color: "#6b7280" }}>TEMPO</div>
            <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
              {isAdmin ? (
                <input type="number" min={30} max={300} value={metro.bpm} onChange={(e) => { const n = parseInt(e.target.value); if (!isNaN(n)) cambiarMetro({ bpm: n }) }} style={{ width: 84, padding: "0 4px", background: "transparent", border: "none", borderBottom: "1px solid rgba(251,191,36,0.4)", color: "#fbbf24", fontFamily: "ui-monospace, monospace", fontSize: 34, fontWeight: "bold" }} />
              ) : (
                <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 34, fontWeight: "bold", color: "#fbbf24" }}>{metro.bpm}</span>
              )}
              <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#6b7280" }}>BPM</span>
            </div>
          </div>
          {isAdmin && (
            <div style={{ display: "flex", gap: 4 }}>
              <button onClick={() => cambiarMetro({ bpm: metro.bpm - 1 })} style={{ width: 30, height: 30, borderRadius: 6, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.05)", color: "white", cursor: "pointer", fontSize: 16 }}>−</button>
              <button onClick={() => cambiarMetro({ bpm: metro.bpm + 1 })} style={{ width: 30, height: 30, borderRadius: 6, border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.05)", color: "white", cursor: "pointer", fontSize: 16 }}>+</button>
            </div>
          )}
          <div>
            <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 10, letterSpacing: 1.5, color: "#6b7280" }}>COMPÁS</div>
            {isAdmin ? (
              <select value={metro.beats} onChange={(e) => cambiarMetro({ beats: parseInt(e.target.value) })} style={{ padding: "4px 6px", borderRadius: 6, border: "1px solid #333", background: "#161616", color: "white", fontFamily: "ui-monospace, monospace", fontSize: 16 }}>
                {[2, 3, 4, 5, 6, 7, 8].map(n => <option key={n} value={n}>{n}/4</option>)}
              </select>
            ) : (
              <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 22, color: "white" }}>{metro.beats}/4</div>
            )}
          </div>
          <div style={{ flex: "1 1 150px", display: "flex", gap: 6, alignItems: "center" }}>
            {Array.from({ length: metro.beats }).map((_, i) => (
              <div key={i} style={{ flex: 1, height: 28, borderRadius: 4, background: metro.running && metroBeat === i ? (i === 0 ? "#ef4444" : "#fbbf24") : "rgba(255,255,255,0.07)", boxShadow: metro.running && metroBeat === i ? "0 0 12px " + (i === 0 ? "#ef4444" : "#fbbf24") : "none" }} />
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }} title="Volumen del metrónomo (solo lo oyes tú)">
            <span style={{ fontSize: 14 }}>🥁</span>
            <input className="jm-fader" type="range" min="0" max="1" step="0.01" value={metroVol} onChange={(e) => { const v = parseFloat(e.target.value); setMetroVol(v); metroVolRef.current = v }} style={{ width: 90, accentColor: "#fbbf24" }} />
            <button title="Silenciar el metrónomo (solo para ti)" onClick={() => { const v = !metroMute; setMetroMute(v); metroMuteRef.current = v }} style={{ width: 28, height: 26, borderRadius: 4, border: "1px solid " + (metroMute ? "#ef4444" : "rgba(255,255,255,0.12)"), background: metroMute ? "#ef4444" : "rgba(255,255,255,0.04)", color: metroMute ? "#000" : "#9ca3af", cursor: "pointer", fontSize: 12, fontWeight: "bold", fontFamily: "ui-monospace, monospace" }}>M</button>
          </div>
          {isAdmin ? (
            <button onClick={() => cambiarMetro({ running: !metro.running })} style={{ padding: "10px 22px", borderRadius: 8, border: "none", background: metro.running ? "#ef4444" : "#fbbf24", color: "#000", cursor: "pointer", fontWeight: "bold", fontSize: 14 }}>
              {metro.running ? "■ PARAR" : "▶ INICIAR"}
            </button>
          ) : (
            <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: metro.running ? "#fbbf24" : "#6b7280" }}>{metro.running ? "● EN MARCHA" : "○ PARADO"}</span>
          )}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 16px", background: "rgba(255,255,255,0.03)", borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, letterSpacing: 1.5, color: "#9ca3af" }}>PISTAS</span>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#6b7280" }}>{pistas.length} {pistas.length === 1 ? "pista" : "pistas"}{oyentes > 0 ? ` · 🎧 ${oyentes}` : ""}</span>
        </div>

        {pistas.map((p, idx) => {
          const isLocal = p.id === userIdRef.current
          const color = TRACK_COLORS[idx % TRACK_COLORS.length]
          const conectado = isLocal || peerConnectionsRef.current.has(p.id)
          const vol = isLocal ? inputVolume : (mezcla.vol[p.id] ?? 1)
          const silenciada = isLocal ? isMuted : !!mezcla.mute[p.id]
          const solo = !isLocal && !!mezcla.solo[p.id]
          const btn = (activo: boolean, col: string) => ({ width: 34, height: 32, borderRadius: 6, border: "1px solid " + (activo ? col : "rgba(255,255,255,0.15)"), background: activo ? col : "rgba(255,255,255,0.05)", color: activo ? "#000" : "#9ca3af", cursor: "pointer", fontSize: 13, fontWeight: "bold" as const, fontFamily: "ui-monospace, monospace" })
          return (
            <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", padding: "14px 16px 14px 0", borderBottom: "1px solid rgba(255,255,255,0.06)", opacity: silenciada ? 0.55 : 1 }}>
              <div style={{ width: 6, alignSelf: "stretch", background: color, borderRadius: "0 3px 3px 0", boxShadow: "0 0 10px " + color + "66" }} />
              <div style={{ flex: "1 1 150px", minWidth: 130 }}>
                <div style={{ fontSize: 15, fontWeight: "bold", color: "white" }}>
                  <span style={{ fontFamily: "ui-monospace, monospace", color, marginRight: 8 }}>{String(idx + 1).padStart(2, "0")}</span>
                  {p.name}{isLocal ? " (tú)" : ""}{p.isAdmin ? " 👑" : ""}
                </div>
                <div style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#9ca3af", marginTop: 3 }}>
                  {getInstrumentEmoji(p.instrument)} {String(p.instrument).toUpperCase()} · <span style={{ color: conectado ? "#10b981" : "#fbbf24" }}>{isLocal ? "ENTRADA" : conectado ? "CONECTADO" : "CONECTANDO…"}</span>
                </div>
              </div>
              <div style={{ flex: "2 1 180px", display: "flex", alignItems: "center", minWidth: 130 }}>
                <TrackMeter
                  key={p.id}
                  color={color}
                  alto={26}
                  getStream={isLocal ? () => localStreamRef.current : () => ((audioElementsRef.current.get(p.id)?.srcObject as MediaStream | null) ?? null)}
                />
              </div>
              <div style={{ flex: "1.4 1 150px", display: "flex", alignItems: "center", gap: 8, minWidth: 120 }} title={isLocal ? "Volumen de entrada: lo que envías" : "Volumen de esta pista en tu mezcla"}>
                <input
                  className="jm-fader"
                  type="range" min="0" max={isLocal ? 2 : 1} step="0.01" value={vol}
                  onChange={(e) => {
                    const v = parseFloat(e.target.value)
                    if (isLocal) updateInputVolume(v)
                    else cambiarMezcla(m => ({ ...m, vol: { ...m.vol, [p.id]: v } }))
                  }}
                  style={{ flex: 1, accentColor: color }}
                />
                <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, color: "#d1d5db", minWidth: 42, textAlign: "right" }}>{Math.round(vol * 100)}%</span>
              </div>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  title={isLocal ? "Silenciar mi micrófono" : "Silenciar esta pista"}
                  onClick={() => (isLocal ? toggleMute() : cambiarMezcla(m => ({ ...m, mute: { ...m.mute, [p.id]: !m.mute[p.id] } })))}
                  style={btn(silenciada, "#ef4444")}
                >M</button>
                {!isLocal && (
                  <button
                    title="Solo: oír solo esta pista"
                    onClick={() => cambiarMezcla(m => ({ ...m, solo: { ...m.solo, [p.id]: !m.solo[p.id] } }))}
                    style={btn(solo, "#fbbf24")}
                  >S</button>
                )}
              </div>
            </div>
          )
        })}

        {/* Master */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "12px 16px", background: "rgba(0,0,0,0.45)" }}>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, letterSpacing: 1.5, color: "#9ca3af", flex: "1 1 130px" }}>MASTER</span>
          <div style={{ flex: "3 1 260px", display: "flex", alignItems: "center", gap: 8 }} title="Volumen de salida: lo que oyes de los demás">
            <span style={{ fontSize: 14 }}>🔊</span>
            <input className="jm-fader" type="range" min="0" max="1" step="0.01" value={outputVolume} onChange={(e) => updateOutputVolume(parseFloat(e.target.value))} style={{ flex: 1, accentColor: "#10b981" }} />
            <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, color: "#d1d5db", minWidth: 42, textAlign: "right" }}>{Math.round(outputVolume * 100)}%</span>
          </div>
        </div>
      </div>
      </div>

      <div style={{ minWidth: 0 }}>
      {/* Chat: solo mensajes de personas */}
      <div style={{ display: "flex", flexDirection: "column", background: "#0f0f10", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", overflow: "hidden" }}>
        <button onClick={() => setChatAbierto(v => !v)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 14px", background: "rgba(255,255,255,0.03)", border: "none", color: "#9ca3af", cursor: "pointer" }}>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, letterSpacing: 1.5 }}>CHAT</span>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#6b7280" }}>{mensajesChat.length} {mensajesChat.length === 1 ? "mensaje" : "mensajes"} · {chatAbierto ? "▲" : "▼"}</span>
        </button>
        {chatAbierto && (
          <>
            <div style={{ height: 300, padding: "8px 12px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 }}>
              {mensajesChat.length === 0 && (
                <p style={{ margin: "auto", color: "#4b5563", fontSize: 13, textAlign: "center" }}>Aún no hay mensajes.<br />Escribe el primero.</p>
              )}
              {mensajesChat.slice(-50).map((msg) => (
                <div key={msg.id} style={{ padding: "5px 10px", background: "rgba(255,255,255,0.04)", borderRadius: 6, fontSize: 13 }}>
                  <span style={{ color: "#10b981", fontWeight: "bold" }}>{msg.user}:</span>
                  <span style={{ color: "white", marginLeft: 4 }}>{msg.text}</span>
                </div>
              ))}
            </div>
            {ultimoAviso && (
              <div style={{ padding: "4px 12px", borderTop: "1px solid rgba(255,255,255,0.05)", fontFamily: "ui-monospace, monospace", fontSize: 10, color: "#6b7280", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                ● {ultimoAviso.text}
              </div>
            )}
            <div style={{ display: "flex", padding: "8px 12px", borderTop: "1px solid rgba(255,255,255,0.05)", gap: 8 }}>
              <input type="text" value={inputMessage} onChange={(e) => setInputMessage(e.target.value)} onKeyPress={(e) => e.key === "Enter" && sendMessage()} placeholder="Mensaje..." style={{ flex: 1, minWidth: 0, padding: "8px 12px", borderRadius: 6, border: "1px solid #333", background: "rgba(255,255,255,0.05)", color: "white", fontSize: 14 }} />
              <button onClick={sendMessage} style={{ padding: "8px 14px", background: "#10b981", color: "white", border: "none", borderRadius: 6, cursor: "pointer", fontWeight: "bold" }}>Enviar</button>
            </div>
          </>
        )}
      </div>

      {diag.length > 0 && (
        <div style={{ background: "#0f0f10", borderRadius: 10, border: "1px solid rgba(255,255,255,0.08)", marginTop: 8, overflow: "hidden" }}>
          <button onClick={() => setDiagAbierto(v => !v)} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", padding: "8px 14px", background: "rgba(255,255,255,0.03)", border: "none", color: "#9ca3af", cursor: "pointer" }}>
            <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 12, letterSpacing: 1.5 }}>DIAGNÓSTICO</span>
            <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#6b7280" }}>
              {diag.length > 0 && diag[0].rtt != null ? `${diag[0].rtt} ms · ` : ""}{diagAbierto ? "▲" : "▼"}
            </span>
          </button>
          {diagAbierto && (
            <div style={{ padding: 12 }}>
              <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
                <button onClick={() => setBajaLatencia(v => !v)} style={{ padding: "4px 10px", background: bajaLatencia ? "rgba(16,185,129,0.2)" : "rgba(255,255,255,0.05)", color: bajaLatencia ? "#10b981" : "#9ca3af", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 4, cursor: "pointer", fontSize: 12 }}>
                  {bajaLatencia ? "⚡ Búfer mínimo: activado" : "⚡ Búfer mínimo: desactivado"}
                </button>
              </div>
              {diag.map(d => (
                <div key={d.id} style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#9ca3af", padding: "2px 0" }}>
                  {d.id.slice(0, 6)} · {d.conexion} · {d.tipo} · ida y vuelta: {d.rtt ?? "—"} ms · búfer: {d.buffer ?? "—"} ms · variación: {d.jitter ?? "—"} ms · perdidos: {d.perdidos}
                </div>
              ))}
              <div style={{ fontSize: 11, color: "#6b7280", marginTop: 4 }}>
                Retardo aproximado de la red = ida y vuelta ÷ 2 + búfer. No incluye el audio del móvil ni los auriculares.
              </div>
            </div>
          )}
        </div>
      )}

      </div>
      </div>

      {/* Barra de controles fija */}
      <div style={{ position: "sticky", bottom: 8, zIndex: 50, marginTop: 12, padding: "10px 14px", background: "rgba(15,15,16,0.96)", border: "1px solid rgba(255,255,255,0.12)", borderRadius: 14, boxShadow: "0 -4px 20px rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", gap: 14, flexWrap: "wrap" }}>
        <button onClick={toggleMute} title={isMuted ? "Activar micrófono" : "Silenciar micrófono"} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, width: 64, height: 58, borderRadius: 12, border: "1px solid " + (isMuted ? "#ef4444" : "#10b981"), background: isMuted ? "rgba(239,68,68,0.2)" : "rgba(16,185,129,0.2)", color: isMuted ? "#ef4444" : "#10b981", cursor: "pointer", justifyContent: "center" }}>
          <span style={{ fontSize: 22, lineHeight: 1 }}>{isMuted ? "🔇" : "🎤"}</span>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 10, letterSpacing: 1 }}>{isMuted ? "MUTE" : "MIC"}</span>
        </button>

        <button onClick={toggleMonitoring} title="Oírte a ti mismo en tus auriculares" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, width: 78, height: 58, borderRadius: 12, border: "1px solid " + (isMonitoring ? "#10b981" : "rgba(255,255,255,0.12)"), background: isMonitoring ? "rgba(16,185,129,0.2)" : "rgba(255,255,255,0.04)", color: isMonitoring ? "#10b981" : "#9ca3af", cursor: "pointer", justifyContent: "center" }}>
          <span style={{ fontSize: 20, lineHeight: 1 }}>🎧</span>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 10, letterSpacing: 1 }}>{isMonitoring ? "OYÉNDOME" : "ESCUCHARME"}</span>
        </button>

        <div style={{ display: "flex", flexDirection: "column", gap: 3 }} title="Instrumento: sin filtros. Voz: con cancelación de eco y ruido">
          <div style={{ display: "flex", borderRadius: 8, overflow: "hidden", border: "1px solid rgba(255,255,255,0.12)" }}>
            <button onClick={() => { if (echoCancel) toggleEchoCancel() }} style={{ padding: "8px 12px", border: "none", background: !echoCancel ? "#10b981" : "rgba(255,255,255,0.04)", color: !echoCancel ? "#000" : "#9ca3af", cursor: "pointer", fontSize: 12, fontWeight: "bold" }}>🎼 Instrumento</button>
            <button onClick={() => { if (!echoCancel) toggleEchoCancel() }} style={{ padding: "8px 12px", border: "none", background: echoCancel ? "#10b981" : "rgba(255,255,255,0.04)", color: echoCancel ? "#000" : "#9ca3af", cursor: "pointer", fontSize: 12, fontWeight: "bold" }}>🎙️ Voz</button>
          </div>
          <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 10, color: "#6b7280", textAlign: "center" }}>{echoCancel ? "anti-eco activado" : "sin filtros"}</span>
        </div>

        {isMonitoring && (
          <div style={{ display: "flex", alignItems: "center", gap: 6 }} title="Volumen de tu propio sonido">
            <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 10, color: "#9ca3af" }}>MONITOR</span>
            <input type="range" min="0" max="2" step="0.01" value={monitorVolume} onChange={(e) => updateMonitorVolume(parseFloat(e.target.value))} style={{ width: 90, accentColor: "#10b981" }} />
            <span style={{ fontFamily: "ui-monospace, monospace", fontSize: 11, color: "#9ca3af", minWidth: 34 }}>{Math.round(monitorVolume * 100)}%</span>
          </div>
        )}
      </div>

    </div>
  )
}
