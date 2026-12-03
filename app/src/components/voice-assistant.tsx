import { useRef, useState } from 'react'
import { processAssistantMessage, processVoiceMessage } from '../lib/api/voice.functions'

type Message = { role: 'user' | 'assistant'; content: string }

export function VoiceAssistant() {
  const [open, setOpen] = useState(false)
  const [recording, setRecording] = useState(false)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('Posez votre question par écrit ou par la voix.')
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [mode, setMode] = useState<'choice' | 'text' | 'voice'>('choice')
  const recorder = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])

  async function sendMessage() {
    const message = draft.trim()
    if (!message || busy) return
    setDraft(''); setMessages((items) => [...items, { role: 'user', content: message }])
    setBusy(true); setStatus('DAKAR SERVICES prépare une réponse…')
    try {
      const result = await processAssistantMessage({ data: { message, history: messages.slice(-8) } })
      if (!result.configured) { setStatus(result.message); return }
      setMessages((items) => [...items, { role: 'assistant', content: result.answer }])
      setStatus('Je suis là pour vous aider.')
    } catch (error) {
      const explanation = error instanceof Error ? error.message : 'Une erreur est survenue.'
      setStatus(explanation)
      setMessages((items) => [...items, { role: 'assistant', content: `Désolé, je n’ai pas pu répondre : ${explanation}` }])
    }
    finally { setBusy(false) }
  }

  async function startRecording() {
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
        setStatus('Votre navigateur ne prend pas en charge l’enregistrement vocal. Essayez Chrome à jour.'); return
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((type) => MediaRecorder.isTypeSupported(type))
      const mediaRecorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorder.current = mediaRecorder; chunks.current = []
      mediaRecorder.ondataavailable = (event) => { if (event.data.size) chunks.current.push(event.data) }
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((track) => track.stop())
        const blob = new Blob(chunks.current, { type: mediaRecorder.mimeType || 'audio/webm' })
        if (!blob.size) { setStatus('Aucun son enregistré. Réessayez.'); return }
        if (blob.size > 5 * 1024 * 1024) { setStatus('Message trop long. Faites un enregistrement plus court.'); return }
        setBusy(true); setStatus('Je comprends votre message…')
        try {
          const bytes = new Uint8Array(await blob.arrayBuffer())
          let binary = ''; for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
          const result = await processVoiceMessage({ data: { audioBase64: btoa(binary), mimeType: blob.type || 'audio/webm', history: messages.slice(-8) } })
          if (!result.configured) { setStatus(result.message); return }
          setMessages((items) => [...items, { role: 'user', content: result.transcript }, { role: 'assistant', content: result.answer }])
          setStatus('Réponse prête. Écoutez ci-dessous.')
          await new Audio(`data:${result.audioMimeType};base64,${result.audioBase64}`).play()
        } catch (error) {
          const explanation = error instanceof Error ? error.message : 'Une erreur est survenue. Réessayez.'
          setStatus(explanation)
          setMessages((items) => [...items, { role: 'assistant', content: `Je n’ai pas pu traiter votre message vocal : ${explanation}` }])
        }
        finally { setBusy(false) }
      }
      mediaRecorder.start(); setRecording(true); setStatus('Je vous écoute… Parlez maintenant.')
    } catch { setStatus('Autorisez le micro dans les réglages de votre navigateur, puis réessayez.') }
  }

  function stopRecording() {
    if (recorder.current?.state === 'recording') { recorder.current.stop(); setRecording(false) }
  }

  return <div className="ds-voice-widget">
    {open && <section className="ds-voice-panel" aria-label="Assistant DAKAR SERVICES">
      <header><div><strong>Assistant DAKAR SERVICES</strong><small>Français · Wolof · Pulaar · Anglais</small></div><button type="button" onClick={() => setOpen(false)} aria-label="Fermer">×</button></header>
      {mode === 'choice' && <div className="ds-assistant-mode-choice"><p>Comment souhaitez-vous communiquer ?</p><button type="button" onClick={() => setMode('voice')}>🎤 Parler</button><button type="button" onClick={() => setMode('text')}>💬 Écrire</button></div>}
      {mode !== 'choice' && <div className="ds-assistant-mode-switch"><button type="button" onClick={() => setMode('voice')} aria-pressed={mode === 'voice'}>🎤 Parler</button><button type="button" onClick={() => setMode('text')} aria-pressed={mode === 'text'}>💬 Écrire</button><button type="button" onClick={() => setMode('choice')}>Retour</button></div>}
      {mode !== 'choice' && <div className="ds-assistant-chat" aria-live="polite">
        {messages.length === 0 && <p className="ds-voice-status">Bonjour ! Je peux vous aider à trouver un service ou à proposer votre activité sur DAKAR SERVICES.</p>}
        {messages.map((message, index) => <div className={`ds-voice-message ${message.role === 'assistant' ? 'ds-voice-answer' : ''}`} key={`${index}-${message.role}`}><small>{message.role === 'user' ? 'Vous' : 'DAKAR SERVICES'}</small><p>{message.content}</p></div>)}
      </div>}
      {mode !== 'choice' && <p className="ds-voice-status" aria-live="polite">{status}</p>}
      {mode === 'text' && <form className="ds-assistant-compose" onSubmit={(event) => { event.preventDefault(); void sendMessage() }}>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Écrivez votre question…" maxLength={2000} aria-label="Votre question" />
        <button type="submit" disabled={busy || !draft.trim()} aria-label="Envoyer">➤</button>
      </form>}
      {mode === 'voice' && <button className="ds-voice-record" type="button" disabled={busy} onClick={recording ? stopRecording : startRecording}>{busy ? 'Patientez…' : recording ? '⏹ Terminer l’enregistrement' : '🎙 Appuyez pour parler'}</button>}
      {mode !== 'choice' && <small className="ds-voice-privacy">Le micro ne s’active qu’après votre clic. Ne partagez jamais vos mots de passe ni codes secrets.</small>}
    </section>}
    <button className="ds-voice-launch" type="button" onClick={() => setOpen((value) => !value)} aria-expanded={open}>✦ <span>Assistant DAKAR SERVICES</span></button>
  </div>
}
