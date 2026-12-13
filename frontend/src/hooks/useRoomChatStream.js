import { useCallback, useEffect, useRef, useState } from 'react'
import { api, apiPath, apiUrl } from '../utils/api.js'
import { streamSsePost } from '../utils/sseClient.js'

const INITIAL_BOT_MESSAGE = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Halo! Ketik kriteria ruangan yang Anda cari — misalnya jumlah peserta, kategori (lab/kelas/rapat/aula), fakultas, lantai, fasilitas, atau jam pemakaian.',
  recommendations: [],
}

export function useRoomChatStream() {
  const [messages, setMessages] = useState([INITIAL_BOT_MESSAGE])
  const [sending, setSending] = useState(false)
  const messagesRef = useRef(messages)
  const sendingRef = useRef(sending)
  const abortControllerRef = useRef(null)

  useEffect(() => {
    messagesRef.current = messages
    sendingRef.current = sending
  }, [messages, sending])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const updateBotMessage = useCallback((botId, updater) => {
    setMessages((prev) => prev.map((msg) => (msg.id === botId ? updater(msg) : msg)))
  }, [])

  const stopStreaming = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    setMessages((prev) =>
      prev.map((msg) =>
        msg.isStreaming
          ? {
              ...msg,
              isStreaming: false,
              content: msg.content || 'Generasi jawaban dihentikan.',
            }
          : msg,
      ),
    )
    setSending(false)
  }, [])

  const resetMessages = useCallback(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    setSending(false)
    setMessages([INITIAL_BOT_MESSAGE])
  }, [])

  const sendMessage = useCallback(
    async (rawText) => {
      const text = rawText.trim()
      if (!text || sendingRef.current) return false

      const now = Date.now()
      const userMsg = {
        id: `user-${now}`,
        role: 'user',
        content: text,
      }
      const botId = `bot-${now + 1}`
      const placeholderBotMsg = {
        id: botId,
        role: 'assistant',
        content: '',
        recommendations: [],
        isStreaming: true,
      }

      const historyPayload = messagesRef.current
        .filter((m) => m.id !== 'welcome' && !m.isError)
        .slice(-6)
        .map((m) => ({ role: m.role, content: m.content }))

      const controller = new AbortController()
      abortControllerRef.current = controller

      setMessages((prev) => [...prev, userMsg, placeholderBotMsg])
      setSending(true)

      try {
        await streamSsePost(
          apiUrl('/ai/chat-stream'),
          { message: text, history: historyPayload },
          {
            signal: controller.signal,
            onDelta: (deltaText) => {
              if (!deltaText) return
              updateBotMessage(botId, (msg) => ({
                ...msg,
                content: `${msg.content}${deltaText}`,
              }))
            },
            onMeta: (meta) => {
              updateBotMessage(botId, (msg) => ({
                ...msg,
                content: msg.content || meta?.reply || 'Berikut hasil pencarian ruangan yang sesuai.',
                recommendations: Array.isArray(meta?.recommendations) ? meta.recommendations : [],
              }))
            },
            onDone: () => {
              updateBotMessage(botId, (msg) => ({
                ...msg,
                isStreaming: false,
              }))
            },
            onError: (errMsg) => {
              updateBotMessage(botId, (msg) => ({
                ...msg,
                isStreaming: false,
                isError: true,
                content: msg.content ? `${msg.content}\n\n(${errMsg})` : errMsg,
              }))
            },
          },
        )
      } catch (err) {
        if (err?.name === 'AbortError') {
          updateBotMessage(botId, (msg) => ({
            ...msg,
            isStreaming: false,
            content: msg.content || 'Generasi jawaban dihentikan.',
          }))
          return true
        }

        // Fallback ke endpoint non-stream jika environment/proxy memblokir SSE.
        try {
          const { data } = await api.post(apiPath('/ai/chat'), {
            message: text,
            history: historyPayload,
          })
          updateBotMessage(botId, () => ({
            id: botId,
            role: 'assistant',
            content: data?.reply || 'Berikut hasil pencarian ruangan yang sesuai.',
            recommendations: Array.isArray(data?.recommendations) ? data.recommendations : [],
            isStreaming: false,
          }))
        } catch (fallbackErr) {
          const fallbackText =
            fallbackErr?.response?.data?.message ||
            err?.message ||
            'Maaf, asisten AI belum dapat merespons. Pastikan server backend berjalan lalu coba lagi.'
          updateBotMessage(botId, () => ({
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: fallbackText,
            recommendations: [],
            isError: true,
            isStreaming: false,
          }))
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null
        }
        setSending(false)
      }

      return true
    },
    [updateBotMessage],
  )

  return {
    messages,
    sending,
    sendMessage,
    stopStreaming,
    resetMessages,
  }
}
