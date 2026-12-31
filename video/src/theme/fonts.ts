import { loadFont } from '@remotion/fonts'
import { staticFile } from 'remotion'

const LATIN = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD'
// ₹ lives in the extended file
const REST = 'U+0100-0130,U+0132-0151,U+0154-02BA,U+02BD-02C5,U+1E00-1E9F,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F'

export const fontsReady = Promise.all(
  ([['Anek Latin', 'anek-latin', '100 800'], ['Plus Jakarta Sans', 'plus-jakarta-sans', '200 800']] as const).flatMap(([family, file, weight]) => [
    loadFont({ family, url: staticFile(`fonts/${file}-latin-wght-normal.woff2`), weight, unicodeRange: LATIN }),
    loadFont({ family, url: staticFile(`fonts/${file}-latin-ext-wght-normal.woff2`), weight, unicodeRange: REST })
  ])
)
