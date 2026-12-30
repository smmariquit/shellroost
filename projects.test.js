const test = require('node:test')
const assert = require('node:assert/strict')
const path = require('node:path')
const fs = require('node:fs')
const {
  loadProjects,
  saveFolder,
  checkProject,
  readLocks,
  setLock,
  checkLock,
} = require('./projects')

function setup(t) {
  const home = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'projects-'))
  t.after(() => fs.rmSync(home, { recursive: true, force: true }))
  return { home, file: path.join(home, 'folders.json') }
}

test('saving and forgetting a folder only affects the local list', (t) => {
  const { home, file } = setup(t)
  const dir = path.join(home, 'project with spaces')
  fs.mkdirSync(dir)
  assert.equal(loadProjects(home, file).projects.size, 0)
  saveFolder(file, dir, true)
  saveFolder(file, dir, true)
  assert.deepEqual(JSON.parse(fs.readFileSync(file)), [dir])
  if (process.platform !== 'win32') assert.equal(fs.statSync(file).mode & 0o777, 0o600)
  const { projects } = loadProjects(home, file)
  assert.equal(projects.get(dir), 'project with spaces')
  checkProject(projects, dir)
  assert.throws(() => checkProject(projects, home), /unavailable/)
  saveFolder(file, dir, false)
  assert.equal(loadProjects(home, file).projects.size, 0)
  assert.ok(fs.statSync(dir).isDirectory())
})

test('imported labels win and relative or commented entries are skipped', (t) => {
  const { home, file } = setup(t)
  const config = path.join(home, '.config', 'cs')
  fs.mkdirSync(config, { recursive: true })
  fs.writeFileSync(
    path.join(config, 'projects.tsv'),
    '#skip\t~/ignored\r\nbad\t./relative\r\napp\t~/src\t-\r\n',
  )
  const dir = path.join(home, 'src')
  saveFolder(file, dir, true)
  const { projects, imported } = loadProjects(home, file)
  assert.deepEqual([...projects], [[dir, 'app']])
  assert.ok(imported.has(dir))
  assert.throws(() => checkProject(projects, dir), /unavailable/)
})

test('invalid saved data cannot block startup or be overwritten', (t) => {
  const { home, file } = setup(t)
  for (const text of ['', '[', '{}', '[null]', '["../relative"]', '["/a\\u0000b"]']) {
    fs.writeFileSync(file, text)
    const { warning, projects } = loadProjects(home, file)
    assert.match(warning, /folders.json/)
    assert.equal(projects.size, 0)
    assert.throws(() => saveFolder(file, home, true), /Repair/)
    assert.equal(fs.readFileSync(file, 'utf8'), text)
  }
})

test('projects with matching names show their parent paths', (t) => {
  const { home, file } = setup(t)
  const dirs = ['a', 'b'].map((name) => path.join(home, name, 'app'))
  for (const dir of dirs) saveFolder(file, dir, true)
  const { projects } = loadProjects(home, file)
  for (const dir of dirs)
    assert.equal(projects.get(dir), 'app (' + path.basename(path.dirname(dir)) + ')')
})

test('matching parents fall back to distinct full folder paths', (t) => {
  const { home, file } = setup(t)
  const dirs = ['work', 'personal'].map((name) => path.join(home, name, 'dev', 'app'))
  for (const dir of dirs) saveFolder(file, dir, true)
  const { projects } = loadProjects(home, file)
  for (const dir of dirs) assert.equal(projects.get(dir), 'app (' + dir + ')')
})

test('a project lock requires the exact provider and profile until explicitly removed', (t) => {
  const { home, file } = setup(t)
  const work = { agent: 'codex', name: 'work' }
  const other = path.join(home, 'other')
  assert.equal(readLocks(file).size, 0)
  setLock(file, home, work)
  assert.deepEqual(readLocks(file).get(home), work)
  checkLock(file, home, work)
  checkLock(file, other, { agent: 'claude', name: 'work' })
  assert.throws(() => checkLock(file, home, { agent: 'claude', name: 'work' }), /locked/)
  assert.throws(() => checkLock(file, home, { agent: 'codex', name: 'default' }), /locked/)
  assert.throws(() => setLock(file, home, { agent: 'codex', name: 'personal' }), /locked/)
  setLock(file, home, null)
  assert.equal(readLocks(file).size, 0)
  checkLock(file, home, { agent: 'codex', name: 'default' })
})

test('invalid profile locks block project launches and keep the original data', (t) => {
  const { home, file } = setup(t)
  for (const text of [
    '{',
    'null',
    '{}',
    '[null]',
    JSON.stringify([[home, { agent: 'other', name: 'bad' }]]),
  ]) {
    fs.writeFileSync(file, text)
    assert.throws(() => checkLock(file, home, { agent: 'codex', name: 'work' }), /Repair/)
    assert.throws(() => setLock(file, home, null), /Repair/)
    assert.equal(fs.readFileSync(file, 'utf8'), text)
  }
})
