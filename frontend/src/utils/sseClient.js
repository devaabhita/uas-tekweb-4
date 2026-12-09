/**
 * Helper untuk mengonsumsi respons Server-Sent Events (SSE) berbasis fetch + ReadableStream
 * dengan dukungan pembatalan melalui AbortController.
 */
export async function streamSsePost(url, payload, { signal, onDelta, onMeta, onDone, onError }) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
    },
    body: JSON.stringify(payload),
    signal,
  })

  if (!response.ok) {
    let serverMessage = ''
    try {
      const errorJson = await response.json()
      serverMessage =
        errorJson?.errors?.message?.[0] ||
        errorJson?.message ||
        ''
    } catch {
      // Abaikan jika respons error bukan JSON.
    }

    if (response.status === 429) {
      throw new Error('Permintaan terlalu cepat. Tunggu sebentar lalu coba kirim ulang.')
    }
    if (response.status === 502) {
      throw new Error(serverMessage || 'Layanan AI eksternal sedang gangguan atau timeout.')
    }
    throw new Error(serverMessage || `Permintaan gagal (HTTP ${response.status}).`)
  }

  if (!response.body) {
    throw new Error('Browser tidak mendukung pembacaan streaming respons.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder('utf-8')
  let buffer = ''

  while (true) {
    const { done, value } = await reader.read()
    if (done) break

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n')
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() ?? ''

    for (const block of blocks) {
      dispatchSseBlock(block, { onDelta, onMeta, onDone, onError })
    }
  }

  buffer += decoder.decode().replace(/\r\n/g, '\n')
  if (buffer.trim()) {
    dispatchSseBlock(buffer, { onDelta, onMeta, onDone, onError })
  }
}

function dispatchSseBlock(block, { onDelta, onMeta, onDone, onError }) {
  const lines = block.split('\n')
  let eventName = 'message'
  const dataLines = []

  for (const line of lines) {
    if (line.startsWith('event:')) {
      eventName = line.slice(6).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice(5).trim())
    }
  }

  if (dataLines.length === 0) return

  let payload
  try {
    payload = JSON.parse(dataLines.join('\n'))
  } catch {
    return
  }

  if (eventName === 'delta') {
    onDelta?.(payload?.text ?? '')
  } else if (eventName === 'meta') {
    onMeta?.(payload)
  } else if (eventName === 'done') {
    onDone?.(payload)
  } else if (eventName === 'error') {
    onError?.(payload?.message || 'Gagal memperoleh respons dari layanan AI.')
  }
}
