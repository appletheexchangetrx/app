import { readFile } from 'node:fs/promises'

const app = JSON.parse(await readFile(new URL('../App.json', import.meta.url), 'utf8'))
const prompt = await readFile(new URL('../master-prompt.md', import.meta.url), 'utf8')
const appVersion = app?.app?.version
const promptVersion = prompt.match(/^## Google AI Studio \| Version ([0-9]+\.[0-9]+\.[0-9]+)/m)?.[1]

if (!appVersion || !promptVersion) {
  throw new Error('App.json app.version or Master Prompt version heading is missing.')
}
if (appVersion !== promptVersion) {
  throw new Error(`Version mismatch: App.json=${appVersion}, master-prompt.md=${promptVersion}`)
}

console.log(`Configuration valid: TRX App v${appVersion}`)
