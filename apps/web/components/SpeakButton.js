"use client";
import IconButton from "@mui/material/IconButton";
import { colors } from "@trailbuddies/tokens";
import { SoundIcon } from "@/components/art/UiIcon";
import { speak, speakLines } from "@/lib/speech";
import { useFamily } from "@/lib/store";

/**
 * Round "hear it again" button. Children's prompts are always available as speech.
 * @param {{ text?: string, size?: number, clip?: string, lines?: { text: string, clip?: string }[] }} props
 *   clip: a recorded clip's id (registerClip); the device voice is used when it can't play.
 *   lines: several lines said one after another, instead of text and clip.
 */
export default function SpeakButton({ text, size = 56, clip, lines }) {
  const voice = useFamily((s) => s.settings.voice);
  return (
    <IconButton
      onClick={() => (lines ? speakLines(lines, { enabled: voice }) : speak(text, { clip, enabled: voice }))}
      aria-label="Hear it"
      sx={{
        width: size,
        height: size,
        border: `3px solid ${colors.primary.deep}`,
        color: colors.primary.deep,
        bgcolor: "background.paper",
        flex: "none",
      }}
    >
      <SoundIcon size={size * 0.62} />
    </IconButton>
  );
}
