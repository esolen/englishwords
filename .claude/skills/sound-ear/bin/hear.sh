#!/usr/bin/env bash
# sound-ear: give Claude eyes+ears on audio.
# Trimmed for englishwords: only the local "see" command is kept (upstream bf644c3).
#   see <media> [outdir]   -> visuals + objective report (ffmpeg, onsets with numpy)
set -euo pipefail

cmd="${1:-}"; shift || true

die(){ echo "sound-ear: $*" >&2; exit 1; }
need(){ command -v "$1" >/dev/null 2>&1 || die "missing dependency: $1"; }

see() {
  local media="${1:-}"; [ -n "$media" ] || die "usage: hear.sh see <media> [outdir]"
  [ -f "$media" ] || die "no such file: $media"
  need ffmpeg; need ffprobe
  local base outdir
  base="$(basename "$media")"; base="${base%.*}"
  outdir="${2:-$(dirname "$media")/${base}.ear}"
  mkdir -p "$outdir"
  local wav="$outdir/audio.wav"

  # 1. Extract normalized mono audio for analysis
  ffmpeg -y -v error -i "$media" -vn -ac 1 -ar 48000 "$wav"

  # 2. Objective facts
  local dur
  dur="$(ffprobe -v error -show_entries format=duration -of default=nw=1:nk=1 "$wav" 2>/dev/null || echo '?')"

  # Loudness (integrated LUFS + true peak) via ebur128 summary
  local ebur
  ebur="$(ffmpeg -hide_banner -nostats -i "$wav" -af ebur128=peak=true -f null - 2>&1 | \
          awk '/Integrated loudness/{f=1} f' | grep -E 'I:|Threshold:|LRA:|Peak:' | sed 's/^ *//' || true)"

  # Silence gaps
  local silence
  silence="$(ffmpeg -hide_banner -nostats -i "$wav" -af silencedetect=n=-30dB:d=0.35 -f null - 2>&1 | \
             grep -E 'silence_(start|end)' | sed 's/.*\] //' || true)"

  # Scene cuts (only if the source carries video) -> timeline to align SFX against
  local scenes=""
  if ffprobe -v error -select_streams v:0 -show_entries stream=codec_type -of csv=p=0 "$media" 2>/dev/null | grep -q video; then
    scenes="$(ffmpeg -hide_banner -nostats -i "$media" -filter:v "select='gt(scene,0.4)',showinfo" -f null - 2>&1 | \
              grep -oE 'pts_time:[0-9.]+' | sed 's/pts_time:/cut @ /;s/$/s/' || true)"
  fi

  # 3. Visuals I can actually read
  ffmpeg -y -v error -i "$wav" \
    -filter_complex "showwavespic=s=1600x320:colors=0x38bdf8" -frames:v 1 "$outdir/waveform.png"
  ffmpeg -y -v error -i "$wav" \
    -lavfi "showspectrumpic=s=1400x700:mode=combined:color=intensity:scale=log:fscale=log:legend=1" \
    "$outdir/spectrogram.png"

  # 4. Report
  {
    echo "# sound-ear report: $base"
    echo
    echo "- source: $media"
    echo "- duration: ${dur}s"
    echo
    echo "## Loudness (EBU R128)"
    echo '```'; echo "${ebur:-(none)}"; echo '```'
    echo "## Silence (< -30dB for >=0.35s)"
    echo '```'; echo "${silence:-none detected}"; echo '```'
    if [ -n "$scenes" ]; then
      echo "## Scene cuts (align SFX to these)"
      echo '```'; echo "$scenes"; echo '```'
    fi
    echo "## Onsets (start-end, s)"
    echo '```'; python3 "$SKILL_DIR/onsets.py" "$wav" 2>/dev/null || echo "(numpy gerekli)"; echo '```'
    echo "## Visuals"
    echo "- waveform.png (amplitude over time)"
    echo "- spectrogram.png (log-frequency energy over time; read SFX shapes + timing here)"
  } > "$outdir/report.md"

  echo "$outdir"
}

SKILL_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

case "$cmd" in
  see) see "$@";;
  ""|-h|--help) echo "usage: hear.sh see <media> [outdir]";;
  *) die "unknown subcommand: $cmd";;
esac
