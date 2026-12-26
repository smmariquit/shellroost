const { app, BrowserWindow, ipcMain, dialog } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const pty = require('node-pty')
const { profile, accounts, launch } = require('./profiles')
const home = app.getPath('home')
const projects = new Map()
const sessions = new Map()
let dashboard
function windowFor(file, title) {
  const win = new BrowserWindow({
    title,
    width: 1020,
    height: 700,
    minWidth: 760,
    minHeight: 540,
    backgroundColor: '#141918',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      sandbox: true,
      contextIsolation: true,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (e) => e.preventDefault())
  win.loadFile(path.join(__dirname, file))
  return win
}
function state() {
  return {
    projects: [...projects],
    codex: accounts(home, 'codex'),
    claude: accounts(home, 'claude'),
  }
}
app.whenReady().then(() => {
  const file = path.join(home, '.config', 'cs', 'projects.tsv')
  if (fs.existsSync(file))
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const [label, folder] = line.split('\t')
      if (folder && label && !label.startsWith('#'))
        projects.set(folder.startsWith('~/') ? path.join(home, folder.slice(2)) : folder, label)
    }
  const saved = path.join(app.getPath('userData'), 'folders.json')
  if (fs.existsSync(saved))
    for (const dir of JSON.parse(fs.readFileSync(saved, 'utf8')))
      if (!projects.has(dir)) projects.set(dir, path.basename(dir))
  ipcMain.handle('desk', async (e, action, data) => {
    if (e.sender !== dashboard.webContents) throw Error('Invalid window.')
    try {
      if (action === 'folder') {
        const {
          filePaths: [dir],
        } = await dialog.showOpenDialog(dashboard, { properties: ['openDirectory'] })
        if (dir) {
          if (!projects.has(dir)) projects.set(dir, path.basename(dir) || dir)
          const dirs = fs.existsSync(saved) ? JSON.parse(fs.readFileSync(saved, 'utf8')) : []
          fs.writeFileSync(saved, JSON.stringify([...new Set([...dirs, dir])]), { mode: 0o600 })
          return { ...state(), selected: dir }
        }
      }
      if (action === 'add') {
        const { agent, name } = data
        const dir = profile(home, agent, name)
        if (
          name === 'default' ||
          accounts(home, agent).some((n) => n.toLowerCase() === name.toLowerCase())
        )
          throw Error('That profile already exists.')
        fs.mkdirSync(path.dirname(dir), { recursive: true, mode: 0o700 })
        fs.mkdirSync(dir, { mode: 0o700 })
      }
      if (action === 'run') {
        const { agent, name, dir, login } = data
        if (!login && (!projects.has(dir) || !fs.statSync(dir).isDirectory()))
          throw Error('Choose a project folder.')
        const { env, args } = launch(home, agent, name, login, process.env)
        const key =
          process.platform === 'win32'
            ? Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'Path'
            : 'PATH'
        env[key] = [
          env[key],
          path.join(home, '.local', 'bin'),
          '/usr/local/bin',
          '/opt/homebrew/bin',
        ]
          .filter(Boolean)
          .join(path.delimiter)
        const windows = process.platform === 'win32'
        const ext = windows ? ['.exe', '.cmd'] : ['']
        const bin = env[key]
          .split(path.delimiter)
          .filter(path.isAbsolute)
          .flatMap((d) => ext.map((x) => path.join(d, agent + x)))
          .find((f) => {
            try {
              fs.accessSync(f, fs.constants.X_OK)
              return fs.statSync(f).isFile()
            } catch {
              return false
            }
          })
        if (!bin) throw Error('Install ' + agent + ' and make sure it’s on your PATH.')
        const cmd = bin.endsWith('.cmd')
        const proc = pty.spawn(
          cmd ? 'cmd.exe' : bin,
          cmd ? ['/d', '/s', '/c', '""' + bin + '" ' + args.join(' ') + '"'] : args,
          { cwd: login ? home : dir, env, cols: 90, rows: 25, name: 'xterm-256color' },
        )
        const win = windowFor(
          'terminal.html',
          agent + ' / ' + name + '  •  ' + (login ? 'Sign in' : projects.get(dir)),
        )
        const id = win.webContents.id
        sessions.set(id, proc)
        let ready = false,
          buffer = ''
        win.webContents.once('did-finish-load', () => {
          ready = true
          win.webContents.send('output', buffer)
          buffer = ''
        })
        const write = (s) => {
          if (!ready) buffer += s
          else if (!win.isDestroyed()) win.webContents.send('output', s)
        }
        proc.onData(write)
        proc.onExit(({ exitCode }) => {
          sessions.delete(id)
          write('\r\nProcess exited with code ' + exitCode + '.\r\n')
        })
        win.on('close', (event) => {
          if (
            sessions.has(id) &&
            dialog.showMessageBoxSync(win, {
              message: 'Stop this session?',
              buttons: ['Keep running', 'Stop'],
              cancelId: 0,
            }) !== 1
          )
            event.preventDefault()
        })
        win.on('closed', () => {
          if (sessions.delete(id)) proc.kill()
        })
      }
      return state()
    } catch (error) {
      return { error: error.message }
    }
  })
  ipcMain.on('input', (e, s) => {
    if (typeof s === 'string') sessions.get(e.sender.id)?.write(s)
  })
  ipcMain.on('size', (e, c, r) => {
    if ([c, r].every((x) => Number.isInteger(x) && x > 0 && x < 2000))
      sessions.get(e.sender.id)?.resize(c, r)
  })
  dashboard = windowFor('index.html', 'Shellroost')
  dashboard.on('close', (e) => {
    if (sessions.size) {
      e.preventDefault()
      dashboard.minimize()
    }
  })
})
app.on('window-all-closed', () => app.quit())
