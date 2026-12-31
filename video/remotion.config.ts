import path from 'node:path'
import { Config } from '@remotion/cli/config'

// JPEG frames of the highest quality: the film has no transparency, and PNG would double the time of a 4K render
Config.setVideoImageFormat('jpeg')
Config.setJpegQuality(96)
Config.setChromiumOpenGlRenderer('swangle') // the boardroom needs WebGL, also on computers without a graphics card
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    // The Dragon drawings come straight from ../frontend, which must share this project's React
    modules: [path.resolve('node_modules'), 'node_modules']
  }
}))
