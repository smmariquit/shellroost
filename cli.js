const fs = require('node:fs')
const path = require('node:path')

function cliPath(home, agent, env) {
  if (!['codex', 'claude'].includes(agent)) throw Error('Unknown agent.')
  const windows = process.platform === 'win32'
  const key = windows ? Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'Path' : 'PATH'
  const dirs = (env[key] || '').split(path.delimiter).filter(path.isAbsolute)
  dirs.push(path.join(home, '.local', 'bin'))
  if (!windows) dirs.push('/usr/local/bin', '/opt/homebrew/bin')
  env[key] = [...new Set(dirs)].join(path.delimiter)
  for (const dir of dirs) {
    for (const ext of windows ? ['.exe', '.cmd'] : ['']) {
      const bin = path.join(dir, agent + ext)
      try {
        fs.accessSync(bin, fs.constants.X_OK)
        if (fs.statSync(bin).isFile()) return bin
      } catch {
        continue
      }
    }
  }
}

function command(bin, args, env) {
  if (!bin.endsWith('.cmd')) return { file: bin, args }
  const root = env.SystemRoot || env.SYSTEMROOT
  if (!root || !path.win32.isAbsolute(root) || /["%\r\n]/.test(bin))
    throw Error('Cannot safely launch this Windows command. Use a native CLI executable.')
  // node-pty passes a string verbatim to cmd.exe. Only fixed CLI flags belong here.
  return {
    file: path.win32.join(root, 'System32', 'cmd.exe'),
    args: '/d /v:off /s /c ""' + bin + '" ' + args.join(' ') + '"',
  }
}

module.exports = { cliPath, command }
