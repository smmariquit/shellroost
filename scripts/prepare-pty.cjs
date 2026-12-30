const fs = require('node:fs')
const path = require('node:path')

// The macOS node-pty prebuild can arrive without execute permission.
if (process.platform === 'darwin') {
  const helper = path.resolve(
    'node_modules/node-pty/prebuilds/darwin-' + process.arch,
    'spawn-helper',
  )
  if (fs.existsSync(helper)) fs.chmodSync(helper, 0o755)
}
