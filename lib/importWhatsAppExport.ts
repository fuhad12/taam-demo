import path from "path";
import JSZip from "jszip";
import { parseWhatsAppExport, type ParsedWhatsAppMessage } from "./parseWhatsAppExport.ts";
import { transcribeVoiceNote } from "./transcribe.ts";

type ImportedMessage = ParsedWhatsAppMessage & { media_status?: string };

function mediaKey(value: string) {
  return path.basename(value).replace(/^PTT-/i, "").replace(/\.(?:opus|ogg|mp3|m4a)$/i, "").toLowerCase();
}

export async function importWhatsAppExport(fileName: string, content: string | ArrayBuffer | Uint8Array) {
  let text = typeof content === "string" ? content : "";
  let audioFiles: string[] = [];
  const audioByKey = new Map<string, string>();

  if (fileName.toLowerCase().endsWith(".zip")) {
    const zip = await JSZip.loadAsync(content as ArrayBuffer | Uint8Array);
    const chat = Object.values(zip.files).find((entry) => !entry.dir && path.posix.basename(entry.name).toLowerCase() === "_chat.txt");
    if (!chat) throw new Error("No _chat.txt WhatsApp export was found inside the ZIP.");
    text = await chat.async("text");

    const audioEntries = Object.values(zip.files).filter((entry) => !entry.dir && (/^PTT-.+\.opus$/i.test(path.posix.basename(entry.name)) || /.+\.m4a$/i.test(path.posix.basename(entry.name))));
    audioFiles = audioEntries.map((entry) => entry.name).sort((a, b) => a.localeCompare(b));
    for (const entry of audioEntries) audioByKey.set(mediaKey(entry.name), entry.name);
  }

  const parsed = parseWhatsAppExport(text);
  const messages: ImportedMessage[] = await Promise.all(parsed.map(async (message) => {
    if (message.media_type !== "voice_note") return message;
    const matchingAudio = message.media_id ? audioByKey.get(mediaKey(message.media_id)) : undefined;
    if (!matchingAudio || !message.media_id) {
      return { ...message, text: "Voice note not included in export", media_status: "missing_audio" };
    }

    const transcript = await transcribeVoiceNote(message.media_id);
    if (!transcript) {
      return { ...message, text: "Audio included; no demo transcript is available for this voice note.", media_status: "audio_included_transcript_unavailable" };
    }
    return { ...message, text: transcript.transcript, language: transcript.language, media_status: "audio_included_transcribed" };
  }));

  const voiceNotes = messages.filter((message) => message.media_type === "voice_note");
  const transcribed = voiceNotes.filter((message) => message.media_status === "audio_included_transcribed");
  const missing = voiceNotes.filter((message) => message.media_status === "missing_audio");
  const includedWithoutTranscript = voiceNotes.filter((message) => message.media_status === "audio_included_transcript_unavailable");

  return {
    messages,
    audioFiles,
    voiceNotes: {
      total: voiceNotes.length,
      transcribed: transcribed.length,
      missingAudio: missing.length,
      includedWithoutTranscript: includedWithoutTranscript.length,
      missing: missing.map(({ id, sender, timestamp }) => ({ id, sender, timestamp })),
    },
  };
}
