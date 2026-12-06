export type ParsedWhatsAppMessage = {
  id: number;
  timestamp: string;
  sender: string;
  text: string;
  language?: "en" | "ar" | "mixed";
  media_type?: "voice_note" | "image" | "video" | "document";
  media_id?: string;
};

function normalizeArabicDigits(value: string) {
  const map: Record<string,string> = { "٠":"0","١":"1","٢":"2","٣":"3","٤":"4","٥":"5","٦":"6","٧":"7","٨":"8","٩":"9","۰":"0","۱":"1","۲":"2","۳":"3","۴":"4","۵":"5","۶":"6","۷":"7","۸":"8","۹":"9" };
  return value.replace(/[٠-٩۰-۹]/g, (c) => map[c] ?? c);
}

export function parseWhatsAppExport(input: string): ParsedWhatsAppMessage[] {
  const text = normalizeArabicDigits(input.replace(/\r/g, ""));
  const lines = text.split("\n");
  const starts = [
    /^\[(\d{1,2}\/\d{1,2}\/(?:\d{2}|\d{4}))[,،]\s*(\d{1,2}:\d{2}:\d{2}(?:\s*(?:[APap][Mm]|[صم]))?)\]\s*(.*)$/,
    /^(\d{1,4}[./-]\d{1,2}[./-]\d{1,4})[,،]?\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*(?:[APap][Mm]|[صم]))?)\s*(?:-|–|—)\s*(.*)$/,
  ];
  const messages: ParsedWhatsAppMessage[] = [];
  let current: ParsedWhatsAppMessage | null = null;

  const push = () => {
    if (!current) return;
    const trimmed = current.text.trim();
    if (!trimmed) return;
    if (!current.sender && /^(?:Messages and calls are end-to-end encrypted|.+ left|.+ changed the subject|.+ added .+|تمت إضافة|غادر|تم تغيير)/i.test(trimmed)) return;
    const media = /(voice note|voice message|voice-note-|ptt-.*\.(?:opus|ogg|mp3|m4a)|<attached:.*\.(?:opus|ogg|mp3|m4a)>)/i.test(trimmed)
      ? "voice_note" : /(image omitted|<attached:.*\.(jpg|jpeg|png)>)/i.test(trimmed)
      ? "image" : /(video omitted|<attached:.*\.(mp4|mov)>)/i.test(trimmed)
      ? "video" : /(document omitted|<attached:.*\.(pdf|doc)>)/i.test(trimmed)
      ? "document" : undefined;
    if (media) {
      current.media_type = media;
      if (media === "voice_note") {
        const match = trimmed.match(/((?:PTT-)?[\w-]+\.(?:opus|ogg|mp3|m4a))/i) ?? trimmed.match(/(voice-note-[0-9-]+)/i);
        if (match) current.media_id = match[1].replace(/^PTT-/i, "").replace(/\.(?:opus|ogg|mp3|m4a)$/i, "");
      }
    }
    const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
    const hasLatin = /[A-Za-z]/.test(trimmed);
    current.language = hasArabic && hasLatin ? "mixed" : hasArabic ? "ar" : "en";
    current.text = trimmed;
    messages.push(current);
  };

  for (const line of lines) {
    const match = starts.map((start) => line.match(start)).find(Boolean);
    if (match) {
      push();
      const rest = match[3];
      const colon = rest.indexOf(":");
      const sender = colon >= 0 ? rest.slice(0, colon).trim() : "";
      const body = colon >= 0 ? rest.slice(colon + 1).trim() : rest;
      current = {
        id: messages.length + 1,
        timestamp: `${match[1]} ${match[2]}`,
        sender,
        text: body,
      };
    } else if (current && line.trim()) {
      current.text += `\n${line.trim()}`;
    }
  }
  push();

  return messages.map((m, i) => ({ ...m, id: i + 1 }));
}
