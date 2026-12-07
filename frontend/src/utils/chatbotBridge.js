export const CHATBOT_OPEN_EVENT = 'ruang-kampus:open-chatbot'

export function openRoomChatbot(prompt = '') {
  window.dispatchEvent(
    new CustomEvent(CHATBOT_OPEN_EVENT, {
      detail: { prompt },
    }),
  )
}
