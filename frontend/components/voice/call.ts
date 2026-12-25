/**
 * One voice call: microphone, connection to Voqalize, captions and Mira's screen actions.
 *
 * Loaded only when somebody starts a call, so typing never downloads any of this. It knows nothing about React and
 * nothing about the pitch: what is said and what the numbers are always comes from our own server.
 */
import { LogLevel, PipecatClient, RTVIEvent } from '@pipecat-ai/client-js'
import { createVoqalizeTransport, VoqalizeMediaManager, type CallHealth } from '@voqalize/client-transport'
import { Moves, Spotlight, stagePage } from '@voqalize/stage'
import { performers, type Screen } from './performers'
import { scene } from './scene.gen'

export type CallState = 'connecting' | 'listening' | 'thinking' | 'speaking' | 'reconnecting'

/** The body of Voqalize's sessions.connect, passed on by our server */
export interface ConnectAnswer {
  webrtc_request_params: { endpoint: string; headers: Record<string, string> }
  session_id: string
  ice_config?: unknown
}

export interface CallEvents {
  state: (state: CallState) => void
  /** Words as they are heard or spoken. Only for the eye: they are never sent anywhere. */
  caption: (who: 'you' | 'mira', text: string) => void
  /** Something the founder can fix while the call goes on. Empty when it is fixed. */
  hint: (text: string) => void
  /** The browser refuses to play sound until the page is touched */
  blocked: (yes: boolean) => void
  /** The pitch changed on our server */
  updated: () => void
  /** The call is over without the founder pressing End. `problem` is empty if Mira said goodbye. */
  over: (problem: string) => void
}

const JOIN_SECONDS = 30
const THINK_SECONDS = 45

export class CallError extends Error {}

export function micHelp(mic: CallHealth['mic']): string {
  if (mic.state !== 'failed' && mic.state !== 'degraded') return ''
  switch (mic.problem.code) {
    case 'blocked':
      return mic.problem.by === 'in-app-browser'
        ? 'This app does not allow the microphone. Open the page in Chrome or Safari.'
        : 'The microphone is blocked. Allow it in your browser’s site settings, then try again.'
    case 'prompt-dismissed':
      return 'The call needs your microphone. Press Try again and choose Allow.'
    case 'already-in-use':
    case 'interrupted':
      return 'Another app is using your microphone. Close it, then try again.'
    case 'not-found':
      return 'No microphone was found. Connect one, or keep typing.'
    case 'no-signal':
      return 'We cannot hear you. Is your microphone muted?'
    case 'not-supported':
      return 'This browser cannot make voice calls. Open the page in Chrome, Safari, Edge or Firefox.'
    default:
      return 'The microphone stopped working. Check it, then try again.'
  }
}

export class Call {
  private closed = false
  private joined = false
  private media = new VoqalizeMediaManager()
  private audio = new Audio()
  private client: PipecatClient
  private stage: ReturnType<typeof stagePage>
  private spotlight = new Spotlight({ color: '#B77900' })
  private thinking?: ReturnType<typeof setTimeout>
  private cleanup: (() => void)[] = []
  private said = ''
  /** Mira has given the sums and is still thinking about the rest */
  private more = false

  constructor(private on: CallEvents, screen: Screen) {
    this.audio.autoplay = true
    this.cleanup.push(this.media.bindOutputElement(this.audio))
    this.client = new PipecatClient({ transport: createVoqalizeTransport({ mediaManager: this.media }), enableMic: true, enableCam: false })
    this.client.setLogLevel(LogLevel.WARN) // the library would write the whole conversation to the console

    const moves = new Moves(this.spotlight)
    scene.registerAll(moves, performers(screen))
    this.stage = stagePage(this.client, moves, {
      lang: 'en',
      onSiteCommand: (command, payload) => {
        if (command !== 'pitch_updated') return
        this.more = Boolean((payload as { thinking?: boolean } | undefined)?.thinking)
        this.live(() => this.on.updated())
      }
    })
    this.cleanup.push(() => this.stage.detach(), this.media.onCallHealthChanged((health) => this.live(() => this.watch(health))))
    this.listen()
  }

  /** `connect` asks our server for the call. It runs after the microphone works, so a blocked one costs nothing. */
  async start(connect: () => Promise<ConnectAnswer>) {
    this.on.state('connecting')
    let mic: CallHealth['mic'] | undefined
    this.cleanup.push(this.media.onCallHealthChanged((health) => (mic = health.mic)))
    try {
      await this.client.initDevices()
    } catch {
      if (!mic || mic.state !== 'failed') throw new CallError('The microphone could not be opened. Check it, then try again.')
    }
    if (this.closed) return
    if (mic?.state === 'failed') throw new CallError(micHelp(mic))

    const answer = await connect()
    if (this.closed) return
    const { headers, ...request } = answer.webrtc_request_params
    // The SDK needs real Headers. Plain JSON makes it fail.
    const join = this.client.connect({ ...answer, webrtc_request_params: { ...request, headers: new Headers(headers) } })
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      await Promise.race([
        join,
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new CallError('Mira did not join. Please try again in a moment, or keep typing.')), JOIN_SECONDS * 1000)
        })
      ])
    } catch (e) {
      join.catch(() => {}) // it fails once more when we hang up
      throw e instanceof CallError ? e : new CallError('The voice connection could not be made. Try again, use another network, or keep typing.')
    } finally {
      clearTimeout(timer)
    }
    this.joined = true
    if (!this.closed) this.stage.hello() // without it Mira only speaks and moves nothing on the screen
    if (!this.closed && !this.said) this.on.state('listening')
  }

  mute(off: boolean) {
    this.client.enableMic(!off)
  }

  /** Typed words during a call. Voqalize treats them like spoken ones, so there is still one answer for each turn. */
  async send(text: string) {
    await this.client.sendText(text)
    this.think()
  }

  /** A press on the button is all the browser needs to allow the sound */
  hear() {
    void this.audio.play().then(() => this.on.blocked(false), () => {})
  }

  /** Lets go of everything: the call, the microphone, the sound and the rings on the screen. Safe to call twice. */
  async close() {
    if (this.closed) return
    this.closed = true
    clearTimeout(this.thinking)
    this.spotlight.destroy()
    this.cleanup.forEach((undo) => undo())
    try {
      if (this.joined) this.client.disconnectBot()
    } catch {
      // the connection is already gone
    }
    await this.client.disconnect().catch(() => {})
    // Before the call is connected, disconnect() leaves the microphone open. This closes it in every case.
    await this.media.disconnect().catch(() => {})
    this.audio.pause()
    this.audio.srcObject = null
    this.client.removeAllListeners()
  }

  private live(then: () => void) {
    if (!this.closed) then()
  }

  private think() {
    clearTimeout(this.thinking)
    this.on.state('thinking')
    // A cough is heard as speech but gets no answer
    this.thinking = setTimeout(() => this.live(() => this.on.state('listening')), THINK_SECONDS * 1000)
  }

  private listen() {
    const on = (event: RTVIEvent, then: (...args: any[]) => void) =>
      this.client.on(event, (...args: any[]) => this.live(() => then(...args)))

    on(RTVIEvent.TrackStarted, (track: MediaStreamTrack, from?: { local: boolean }) => {
      if (track.kind !== 'audio' || from?.local) return
      this.audio.srcObject = new MediaStream([track])
      void this.audio.play().catch(() => {}) // the media manager reports it, and plays at the next touch
    })
    on(RTVIEvent.BotStartedSpeaking, () => {
      clearTimeout(this.thinking)
      this.said = ''
      this.on.state('speaking')
    })
    on(RTVIEvent.BotStoppedSpeaking, () => {
      if (this.more) this.think()
      else this.on.state('listening')
      this.on.updated() // what was heard is saved by now
    })
    on(RTVIEvent.BotOutput, (data: { text?: string; will_be_spoken?: boolean; spoken?: boolean; output_type?: string }) => {
      if (!data?.text || data.will_be_spoken === false || data.spoken === false || data.output_type === 'backchannel') return
      // One sentence at a time, so the newest words are always the ones in view
      this.said = /[.!?।]$/.test(this.said) ? data.text.trim() : `${this.said} ${data.text}`.replace(/\s+/g, ' ').trim()
      this.on.caption('mira', this.said)
    })
    on(RTVIEvent.UserStartedSpeaking, () => {
      this.more = false
      clearTimeout(this.thinking)
      this.on.state('listening')
    })
    on(RTVIEvent.UserStoppedSpeaking, () => this.think())
    on(RTVIEvent.UserTranscript, (data: { text?: string }) => data?.text && this.on.caption('you', data.text))
    on(RTVIEvent.Disconnected, () => this.joined && this.on.over(''))
    on(RTVIEvent.Error, (message: { data?: { fatal?: boolean } }) => {
      if (message?.data?.fatal) this.on.over('The voice call had a problem and stopped. Try again, or keep typing.')
    })
  }

  private watch({ mic, speaker, connection }: CallHealth) {
    this.on.blocked(speaker.state === 'blocked')
    if (!this.joined) return
    this.on.hint(micHelp(mic) || (connection.uplink === 'poor' || connection.uplink === 'bad' ? 'Your connection is weak. Mira may miss some words.' : ''))
    if (connection.state === 'reconnecting') this.on.state('reconnecting')
    else if (connection.state === 'connected' && this.lost) this.on.state('listening')
    this.lost = connection.state === 'reconnecting'
    // Voqalize no longer knows the call: it ended while the line was down
    if (connection.state === 'disconnected' && connection.reason === 'refused') this.on.over('')
    if (connection.state === 'disconnected' && connection.reason === 'unreachable') {
      this.on.over('The connection was lost. Everything up to here is saved. Try again, or keep typing.')
    }
  }
  private lost = false
}
