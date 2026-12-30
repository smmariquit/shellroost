import { packager } from '@electron/packager'
import {
  FuseVersion,
  FuseV1Options,
  FuseState,
  flipFuses,
  getCurrentFuseWire,
} from '@electron/fuses'
import assert from 'node:assert/strict'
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

const [output] = await packager({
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
    if (!name.startsWith('node_modules/') || name === 'node_modules/.package-lock.json') return true
    if (name.startsWith('node_modules/node-pty/prebuilds/'))
      return name.split('/')[3] !== target || name.endsWith('.pdb')
    return (
      /^node_modules\/(\.bin|node-pty\/(src|deps|third_party|scripts))\//.test(name + '/') ||
      /\.(pdb|o|obj)$|\/node_gyp_bins$/.test(name)
    )
  },
})

const extension = { darwin: '.app', win32: '.exe', linux: '' }[process.platform]
const binary = path.join(output, 'Shellroost' + extension)
const settings = {
  [FuseV1Options.RunAsNode]: false,
  [FuseV1Options.EnableNodeOptionsEnvironmentVariable]: false,
  [FuseV1Options.EnableNodeCliInspectArguments]: false,
  [FuseV1Options.OnlyLoadAppFromAsar]: true,
  [FuseV1Options.EnableEmbeddedAsarIntegrityValidation]: process.platform !== 'linux',
}
await flipFuses(binary, {
  version: FuseVersion.V1,
  resetAdHocDarwinSignature: process.platform === 'darwin',
  ...settings,
})
const actual = await getCurrentFuseWire(binary)
for (const [key, enabled] of Object.entries(settings))
  assert.equal(actual[key], enabled ? FuseState.ENABLE : FuseState.DISABLE, FuseV1Options[key])
