import fs from "fs";
import path from "path";

export type VoiceNoteTranscript = {
  media_id: string;
  language: "en" | "ar";
  transcript: string;
};

export async function transcribeVoiceNote(mediaId: string): Promise<VoiceNoteTranscript | null> {
  const file = path.join(process.cwd(), "data", "transcripts", `${mediaId}.json`);
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf-8")) as VoiceNoteTranscript;
}
