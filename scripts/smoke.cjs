const { app, BrowserWindow } = require('electron')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'shellroost-'))
app.setPath('home', tmp)
app.setPath('userData', tmp)
fs.mkdirSync(path.join(tmp, '.config/cs'), { recursive: true })
fs.writeFileSync(path.join(tmp, '.config/cs/projects.tsv'), 'sample\t' + tmp + '\t-\n')
fs.writeFileSync(
  path.join(tmp, 'codex'),
  '#!/bin/sh\necho "$CODEX_HOME" >> "$PWD/log"\necho READY\nsleep 8\n',
  { mode: 0o700 },
)
process.env.PATH = tmp + ':' + process.env.PATH
require('../main')
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(fn) {
  for (let i = 0; i < 100; i++) {
    if (await fn()) return
    await wait(100)
  }
  throw Error('Timed out waiting for ' + fn)
}
app
  .whenReady()
  .then(async () => {
    const w = BrowserWindow.getAllWindows()[0].webContents
    const js = (s) => w.executeJavaScript(s)
    await until(() => js("!!document.querySelector('article')"))
    for (const name of ['work', 'personal']) {
      await js(
        "document.querySelector('#add').click();document.querySelector('#name').value='" +
          name +
          "';document.querySelector('form').requestSubmit()",
      )
      await until(() =>
        js("document.querySelector('[aria-pressed=true]')?.innerText.includes('" + name + "')"),
      )
      await js("document.querySelector('#run').click()")
      await until(
        () =>
          fs.existsSync(path.join(tmp, 'log')) &&
          fs.readFileSync(path.join(tmp, 'log'), 'utf8').includes(name),
      )
    }
    const terminals = BrowserWindow.getAllWindows().filter((win) => win.webContents !== w)
    assert.equal(terminals.length, 2)
    for (const win of terminals)
      await until(() =>
        win.webContents.executeJavaScript(
          "typeof term !== 'undefined' && term.buffer.active.getLine(0)?.translateToString(true) === 'READY'",
        ),
      )
    assert.deepEqual(
      fs.readFileSync(path.join(tmp, 'log'), 'utf8').trim().split('\n'),
      ['work', 'personal'].map((name) => path.join(tmp, '.codex-accounts', name)),
    )
    console.log('Both terminal windows displayed output from distinct profiles.')
    app.exit(0)
  })
  .catch((e) => {
    console.error(e)
    app.exit(1)
  })
