/** Input limits shared by the browser and the server. */
export const LIMITS = {
  chatMessageChars: 2000,
  chatHistoryMessages: 20,
  medicineNameChars: 60,
  minMedicines: 2,
  maxMedicines: 6,
  maxIngredientsPerMedicine: 5,
  maxPairs: 21,
  voiceNoteChars: 500,
  /** Recordings are 10 s plus the room-noise moment; analysis accepts up to 15 s. */
  maxAudioSeconds: 15,
  recordSeconds: 10,
  /** Photos are resized in the browser to at most 1280 px; this caps the base64 size (~1.5 MB). */
  maxImageBase64Chars: 2_000_000,
  maxImageBytesBeforeResize: 15 * 1024 * 1024,
  /** Voice agent clips: 16 kHz 16-bit mono WAV, at most 30 s (~1.3 MB of base64). */
  maxAgentAudioSeconds: 30,
  maxAgentAudioBase64Chars: 1_400_000,
  labelSectionChars: 6000,
} as const;
