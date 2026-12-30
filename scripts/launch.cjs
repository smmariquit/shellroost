// Check the packaged executable itself, including its Electron fuses and native startup.
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const { setTimeout: wait } = require('node:timers/promises')

const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'shellroost-launch-'))
const binary = {
  linux: 'Shellroost',
  win32: 'Shellroost.exe',
  darwin: 'Shellroost.app/Contents/MacOS/Shellroost',
}[process.platform]
const file = path.resolve('dist', 'Shellroost-' + process.platform + '-' + process.arch, binary)
const child = spawn(
  file,
  ['--remote-debugging-pipe', '--user-data-dir=' + path.join(home, 'data')],
  {
    cwd: home,
    env: { ...process.env, HOME: home, USERPROFILE: home },
    stdio: ['ignore', 'ignore', 'inherit', 'pipe', 'pipe'],
  },
)

let id = 0
let buffer = ''
let reply
child.stdio[4].setEncoding('utf8').on('data', (chunk) => {
  buffer += chunk
  while (buffer.includes('\0')) {
    const end = buffer.indexOf('\0')
    const message = JSON.parse(buffer.slice(0, end))
    buffer = buffer.slice(end + 1)
    if (message.id === id) reply(message)
  }
})

// Use a private pipe instead of opening a debugging port on the runner.
function request(method, params = {}, sessionId) {
  return new Promise((resolve, reject) => {
    reply = ({ error, result }) => (error ? reject(Error(error.message)) : resolve(result))
    child.stdio[3].write(JSON.stringify({ id: ++id, method, params, sessionId }) + '\0')
  })
}

async function check() {
  let dashboard
  while (!dashboard) {
    await wait(200)
    const { targetInfos } = await request('Target.getTargets')
    dashboard = targetInfos.find((t) => t.type === 'page' && t.url.endsWith('/index.html'))
  }
  const { sessionId } = await request('Target.attachToTarget', {
    targetId: dashboard.targetId,
    flatten: true,
  })
  for (;;) {
    const { result } = await request(
      'Runtime.evaluate',
      {
        expression:
          "document.querySelectorAll('article').length >= 2 && typeof require === 'undefined'",
      },
      sessionId,
    )
    if (result.value === true) break
    await wait(200)
  }
  console.log('The packaged executable rendered the sandboxed dashboard.')
  process.exitCode = 0
}

process.exitCode = 1
const timeout = setTimeout(() => {
  console.error('Timed out waiting for the packaged dashboard.')
  child.kill()
}, 60000)
child.once('exit', () => {
  clearTimeout(timeout)
  fs.rmSync(home, { recursive: true, force: true, maxRetries: 5 })
})
check()
  .catch(console.error)
  .finally(() => child.kill())
