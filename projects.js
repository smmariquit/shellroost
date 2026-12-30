const fs = require('node:fs')
const path = require('node:path')
const { validateProfile } = require('./profiles')
const { randomUUID } = require('node:crypto')

function read(file) {
  try {
    return fs.readFileSync(file, 'utf8')
  } catch (error) {
    if (error.code === 'ENOENT') return
    throw error
  }
}

function validFolder(dir) {
  return typeof dir === 'string' && path.isAbsolute(dir) && !dir.includes('\0')
}

function savedFolders(file) {
  const text = read(file)
  if (text === undefined) return []
  try {
    const dirs = JSON.parse(text)
    if (Array.isArray(dirs) && dirs.every(validFolder)) return dirs
  } catch {}
  throw Error('Repair or move ' + file + ' before saving project changes.')
}

function loadProjects(home, file) {
  const projects = new Map()
  const warnings = []
  try {
    const source = read(path.join(home, '.config', 'cs', 'projects.tsv')) || ''
    for (const line of source.split(/\r?\n/)) {
      const [label, folder] = line.split('\t')
      if (!folder || !label || label.startsWith('#')) continue
      const dir = folder.startsWith('~/') ? path.join(home, folder.slice(2)) : folder
      if (validFolder(dir)) projects.set(dir, label)
    }
  } catch (error) {
    warnings.push(error.message)
  }
  const imported = new Set(projects.keys())
  try {
    for (const dir of savedFolders(file))
      if (!projects.has(dir)) projects.set(dir, path.basename(dir) || dir)
  } catch (error) {
    warnings.push(error.message)
  }
  for (const [label, entries] of Map.groupBy(projects, ([, name]) => name)) {
    if (entries.length < 2) continue
    const parents = entries.map(([dir]) => path.basename(path.dirname(dir)))
    const distinct = new Set(parents).size === entries.length && !parents.includes('')
    entries.forEach(([dir], i) =>
      projects.set(dir, label + ' (' + (distinct ? parents[i] : dir) + ')'),
    )
  }
  return { projects, imported, warning: warnings.join(' ') }
}

function saveFolder(file, dir, include) {
  if (!validFolder(dir)) throw Error('Choose an absolute folder path.')
  const dirs = new Set(savedFolders(file))
  if (include) dirs.add(dir)
  else dirs.delete(dir)
  writeList(file, dirs)
}

function writeList(file, entries) {
  const temp = file + '.' + randomUUID()
  try {
    fs.writeFileSync(temp, JSON.stringify([...entries]), { mode: 0o600, flag: 'wx' })
    fs.renameSync(temp, file)
  } finally {
    fs.rmSync(temp, { force: true })
  }
}

function checkProject(projects, dir) {
  if (!projects.has(dir) || !fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory())
    throw Error('This folder is unavailable. Choose another project or add its new location.')
}

function readLocks(file) {
  const text = read(file)
  if (text === undefined) return new Map()
  try {
    const entries = JSON.parse(text)
    if (Array.isArray(entries)) {
      const locks = new Map()
      for (const entry of entries) {
        if (!Array.isArray(entry) || entry.length !== 2) throw Error()
        const [dir, { agent, name }] = entry
        if (!validFolder(dir) || locks.has(dir)) throw Error()
        validateProfile(agent, name)
        locks.set(dir, { agent, name })
      }
      return locks
    }
  } catch {}
  throw Error('Repair ' + file + ' before launching projects or changing profile locks.')
}

function setLock(file, dir, account) {
  if (!validFolder(dir)) throw Error('Choose an absolute folder path.')
  const locks = readLocks(file)
  if (account === null) locks.delete(dir)
  else {
    if (locks.has(dir)) throw Error('This folder is already locked. Unlock it first.')
    const { agent, name } = account
    validateProfile(agent, name)
    locks.set(dir, { agent, name })
  }
  writeList(file, locks)
}

function checkLock(file, dir, { agent, name }) {
  const lock = readLocks(file).get(dir)
  if (lock && (lock.agent !== agent || lock.name !== name))
    throw Error('This folder is locked to ' + lock.agent + ' / ' + lock.name + '.')
}

module.exports = { loadProjects, saveFolder, checkProject, readLocks, setLock, checkLock }
