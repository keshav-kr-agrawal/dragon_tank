# Quality report

Measured on the finished files with `scripts/validate-video.py`, and looked at frame by frame. 31 December 2026.

## Files
| | 1080p film | Teaser |
|---|---|---|
| Picture | 1920 x 1080, 30 fps | 1920 x 1080, 30 fps |
| Length | 118.80 s, 3,564 frames | 30.00 s, 900 frames |
| Video | H.264 High, yuv420p, BT.709 | same |
| Sound | AAC 48 kHz stereo | same |
| Loudness | -14.0 LUFS | -14.0 LUFS |
| True peak | -1.4 dBTP | -1.4 dBTP |
| Black over 0.5 s, frozen picture over 2 s, silence over 1.5 s | none | none |
| Decoding errors | none | none |

| | 4K master | 4K copy for sending |
|---|---|---|
| Picture | 3840 x 2160, 30 fps, drawn at that size | 3840 x 2160, 30 fps, compressed from the master |
| Length | 118.80 s, 3,564 frames | 118.80 s, 3,564 frames |
| Video and sound | H.264 High, yuv420p, BT.709, AAC 48 kHz | same |
| Loudness, true peak | -14.0 LUFS, -1.4 dBTP | -14.0 LUFS, -1.4 dBTP |
| Size | 2.5 GB | 95 MB |
| Decoding errors | none, read in full while making the copy | none |
| Black over 0.5 s, silence over 1.5 s | silence none; black measured on the copy | none |
| Frozen picture over 2 s | measured on the copy | one, at 1:21: the chart stands still while the voice reads its number. Intended |

The 1080p film is scaled down from the 4K master, and the teaser is cut from it.

## What was checked
- **Picture.** Frames from every scene, at even steps, from the rendered film and not only from the preview.
- **Voice.** Each line was given to a speech recogniser that had not seen the script (Whisper base.en). All were understood. It differed only in words that sound alike ("meet", "meat") and in how it writes numbers.
- **Balance.** While someone speaks, the voice is about 14 dB above the score.
- **Numbers.** `scripts/check-numbers.py` asks the app's own calculator: ₹18 an order, 1,000 orders and +₹7,200 today; ₹6, 3,000 and -₹9,600 with ingredients up 20%; ₹16, 1,125 and +₹4,400 with the price at ₹130. The film shows the same.
- **Code.** `tsc --noEmit` is clean. The app's production build passes. The backend's own tests pass (186 passed, 10 skipped). No file of the app was changed.

## Rounds of correction
1. **Stills of each scene.** Text ran over the product window, subtitles covered the interface, heads were cropped, chart labels collided, speech bubbles were too small to read, and the vignette looked dirty on white pages.
2. **Story and sound.** The recogniser misheard "break-even", so that line was reworded. A smiling Profit Dragon stood beside his own "out" vote, so the Dragon who really praised the data took the place.
3. **The rendered film.** The votes went by unseen, so that part is slower now. A bubble was cut by the edge of the picture and a quote ran over a Dragon's ear. The bubble was moved and the quote made smaller. The quote still ends close to the ear.

## Limits
- The answers in the demo come from an open model on this computer (Gemma 4 12B), because no Gemini key was available. They passed through the app's own backend.
- The real verdict was 32 of 100, "Needs real validation", with three Dragons out. The film shows that.
- The Dragons are shown by role and not by the real investors' names used in the app.
- The app's voice call could not be confirmed to work, so the film does not show or mention it.
- The narration is a free local voice. A human reading would have more life. `src/data/narration.json` holds the lines and times.
