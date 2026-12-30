import { packager } from '@electron/packager'
import { chmodSync, existsSync } from 'node:fs'
import path from 'node:path'

const target = process.platform + '-' + process.arch
const files = new Set([
  '',
  'package.json',
  'LICENSE',
  'main.js',
  'profiles.js',
  'projects.js',
  'cli.js',
  'preload.js',
  'terminal-preload.js',
  'index.html',
  'ui.js',
  'style.css',
  'shellroost.svg',
  'terminal.html',
  'terminal.js',
  'icons',
  'node_modules',
])

if (process.platform === 'darwin') {
  const helper = path.join('node_modules/node-pty/prebuilds', target, 'spawn-helper')
  if (existsSync(helper)) chmodSync(helper, 0o755)
}

await packager({
  dir: '.',
  name: 'Shellroost',
  appBundleId: 'com.github.smmariquit.shellroost',
  out: 'dist',
  overwrite: true,
  icon: 'icons/shellroost',
  asar: { unpack: '**/*.{node,dll,exe}', unpackDir: '**/node-pty/{build/Release,prebuilds}/**' },
  ignore(file) {
    const name = file.slice(1)
    if (files.has(name)) return false
    if (name.startsWith('icons/')) return !/\.(png|svg)$|\/LICENSE$/.test(name)
    if (!name.startsWith('node_modules/')) return true
    if (name.startsWith('node_modules/node-pty/prebuilds/'))
      return name.split('/')[3] !== target || name.endsWith('.pdb')
    return (
      /^node_modules\/(\.bin|node-pty\/(src|deps|third_party|scripts))\//.test(name + '/') ||
      /\.(pdb|o|obj)$|\/node_gyp_bins$/.test(name)
    )
  },
})
