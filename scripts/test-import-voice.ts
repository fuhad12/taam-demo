import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import JSZip from "jszip";
import { importWhatsAppExport } from "../lib/importWhatsAppExport.ts";

const samplePath = path.join(process.cwd(), "data", "exports", "voice-note-demo-export.zip");
const imported = await importWhatsAppExport("voice-note-demo-export.zip", fs.readFileSync(samplePath));
const voiceNotes = imported.messages.filter((message) => message.media_type === "voice_note");

assert.equal(voiceNotes.length, 3);
assert.equal(imported.audioFiles.length, 2);
assert.equal(imported.voiceNotes.total, 3);
assert.equal(imported.voiceNotes.transcribed, 2);
assert.equal(imported.voiceNotes.missingAudio, 1);
assert.deepEqual(imported.voiceNotes.missing.map(({ sender, timestamp }) => [sender, timestamp]), [["Omar Khalifa", "12/6/2026 11:00 AM"]]);
assert.equal(voiceNotes[0].media_status, "audio_included_transcribed");
assert.match(voiceNotes[0].text, /ديرة/);
assert.equal(voiceNotes[1].media_status, "audio_included_transcribed");
assert.match(voiceNotes[1].text, /جافيا/);
assert.equal(voiceNotes[2].media_status, "missing_audio");
assert.equal(voiceNotes[2].text, "Voice note not included in export");

const noTranscriptZip = new JSZip();
noTranscriptZip.file("_chat.txt", "12/6/2026, 11:30 AM - Rami: <attached: PTT-voice-note-unmapped.opus>");
noTranscriptZip.file("PTT-voice-note-unmapped.opus", "demo attachment");
const noTranscript = await importWhatsAppExport("unmapped.zip", await noTranscriptZip.generateAsync({ type: "uint8array" }));
assert.equal(noTranscript.voiceNotes.total, 1);
assert.equal(noTranscript.voiceNotes.includedWithoutTranscript, 1);
assert.equal(noTranscript.messages[0].media_status, "audio_included_transcript_unavailable");

console.log("Voice ZIP import cases passed");
