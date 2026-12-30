const { app, BrowserWindow, dialog, session } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const pty = require('node-pty')
const { profile, accounts, discover, launch } = require('./profiles')
const {
  loadProjects,
  saveFolder,
  checkProject,
  readLocks,
  setLock,
  checkLock,
} = require('./projects')
const { cliPath, command } = require('./cli')

const home = app.getPath('home')
const saved = path.join(app.getPath('userData'), 'folders.json')
const lockFile = path.join(app.getPath('userData'), 'profile-locks.json')
const sessions = new Map()
let dashboard
let library

function windowFor(file, title, preload) {
  const win = new BrowserWindow({
    title,
    icon: path.join(__dirname, 'icons', 'shellroost.png'),
    width: 1020,
    height: 700,
    minWidth: 760,
    minHeight: 540,
    backgroundColor: '#121212',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, preload),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
    },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-frame-navigate', (event) => event.preventDefault())
  win.webContents.on('will-attach-webview', (event) => event.preventDefault())
  win.webContents.on('page-title-updated', (event) => event.preventDefault())
  win.loadFile(path.join(__dirname, file))
  return win
}

function focus(win) {
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

function running() {
  return [...sessions].map(([id, win]) => ({ id, title: win.getTitle() }))
}

function notify() {
  if (!dashboard.isDestroyed()) dashboard.webContents.send('sessions', running())
}

function state() {
  const codex = discover(home, 'codex')
  const claude = discover(home, 'claude')
  let locks = []
  let lockError
  try {
    locks = [...readLocks(lockFile)]
  } catch (error) {
    lockError = error.message
  }
  return {
    projects: [...library.projects],
    locks,
    lockError,
    imported: [...library.imported],
    warning: [library.warning, lockError, codex.warning, claude.warning].filter(Boolean).join(' '),
    sessions: running(),
    codex: codex.names,
    claude: claude.names,
    binaries: {
      codex: cliPath(home, 'codex', { ...process.env }),
      claude: cliPath(home, 'claude', { ...process.env }),
    },
  }
}

function openTerminal({ agent, name, dir, login }) {
  if (login !== true) {
    checkProject(library.projects, dir)
    checkLock(lockFile, dir, { agent, name })
  }
  const { env, args } = launch(home, agent, name, login, process.env)
  const bin = cliPath(home, agent, env)
  if (!bin) throw Error('Install ' + agent + ' and make sure it’s on your PATH.')
  const cmd = command(bin, args, env)
  const title = agent + ' / ' + name + '  |  ' + (login ? 'Sign in' : library.projects.get(dir))
  const win = windowFor('terminal.html', title, 'terminal-preload.js')
  const contents = win.webContents
  const id = contents.id
  let proc
  try {
    proc = pty.spawn(cmd.file, cmd.args, {
      cwd: login ? home : dir,
      env,
      cols: 90,
      rows: 25,
      name: 'xterm-256color',
    })
  } catch (error) {
    win.destroy()
    throw error
  }
  sessions.set(id, win)
  notify()
  let ready = false
  let buffer = ''
  contents.once('did-finish-load', () => {
    ready = true
    contents.send('output', buffer)
    buffer = ''
  })
  const write = (s) => {
    if (!ready) buffer = (buffer + s).slice(-1024 * 1024)
    else if (!win.isDestroyed()) contents.send('output', s)
  }
  proc.onData(write)
  proc.onExit(({ exitCode }) => {
    sessions.delete(id)
    notify()
    write('\r\nProcess exited with code ' + exitCode + '.\r\n')
  })
  contents.ipc.on('input', (event, text) => {
    if (
      event.senderFrame === contents.mainFrame &&
      sessions.has(id) &&
      typeof text === 'string' &&
      text.length <= 65536
    )
      proc.write(text)
  })
  contents.ipc.on('size', (event, cols, rows) => {
    if (
      event.senderFrame === contents.mainFrame &&
      sessions.has(id) &&
      [cols, rows].every((n) => Number.isInteger(n) && n > 0 && n < 2000)
    )
      proc.resize(cols, rows)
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
    if (sessions.delete(id)) {
      proc.kill()
      notify()
    }
  })
}

async function desk(event, action, data) {
  if (event.senderFrame !== dashboard.webContents.mainFrame) throw Error('Invalid window.')
  try {
    switch (action) {
      case 'state':
        library = loadProjects(home, saved)
        return state()
      case 'folder': {
        const {
          filePaths: [dir],
        } = await dialog.showOpenDialog(dashboard, { properties: ['openDirectory'] })
        if (!dir) return { canceled: true }
        if (!library.projects.has(dir)) saveFolder(saved, dir, true)
        library = loadProjects(home, saved)
        return { ...state(), selected: dir }
      }
      case 'lock': {
        const { dir, agent, name } = data
        checkProject(library.projects, dir)
        if (!accounts(home, agent).includes(name)) throw Error('Select an existing profile.')
        setLock(lockFile, dir, { agent, name })
        return state()
      }
      case 'unlock':
        if (!library.projects.has(data)) throw Error('Choose a project folder.')
        setLock(lockFile, data, null)
        return state()
      case 'forget':
        if (!library.projects.has(data) || library.imported.has(data))
          throw Error('Only locally added projects can be removed.')
        if (readLocks(lockFile).has(data)) throw Error('Unlock the folder before forgetting it.')
        saveFolder(saved, data, false)
        library = loadProjects(home, saved)
        return state()
      case 'add': {
        const { agent, name } = data
        const dir = profile(home, agent, name)
        if (accounts(home, agent).some((n) => n.toLowerCase() === name.toLowerCase()))
          throw Error('That profile already exists.')
        fs.mkdirSync(path.dirname(dir), { recursive: true, mode: 0o700 })
        fs.mkdirSync(dir, { mode: 0o700 })
        return state()
      }
      case 'run':
        openTerminal(data)
        return {}
      case 'focus':
        if (!sessions.has(data)) throw Error('This session has ended.')
        focus(sessions.get(data))
        return {}
      default:
        throw Error('Unknown action.')
    }
  } catch (error) {
    return { error: error.message }
  }
}

if (!app.requestSingleInstanceLock()) app.quit()
else {
  app.on('second-instance', () => {
    if (dashboard) focus(dashboard)
  })
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, reply) =>
      reply(false),
    )
    session.defaultSession.setPermissionCheckHandler(() => false)
    dashboard = windowFor('index.html', 'Shellroost', 'preload.js')
    dashboard.webContents.ipc.handle('desk', desk)
    dashboard.on('close', (event) => {
      if (sessions.size) {
        event.preventDefault()
        dashboard.minimize()
      }
    })
    app.on('activate', () => {
      if (!dashboard.isDestroyed()) focus(dashboard)
    })
  })
}
app.on('window-all-closed', () => app.quit())
