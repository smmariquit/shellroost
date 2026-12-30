const fs = require('node:fs')
const path = require('node:path')

function validateProfile(agent, name) {
  if (
    !['codex', 'claude'].includes(agent) ||
    typeof name !== 'string' ||
    !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$/.test(name) ||
    /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name) ||
    (/^default$/i.test(name) && name !== 'default')
  )
    throw Error(
      'Use 1 to 32 letters, numbers, underscores or hyphens. Start with a letter or number.',
    )
}

function profile(home, agent, name) {
  validateProfile(agent, name)
  return name === 'default'
    ? path.join(home, '.' + agent)
    : path.join(home, '.' + agent + '-accounts', name)
}

function accounts(home, agent) {
  validateProfile(agent, 'default')
  const root = path.join(home, '.' + agent + '-accounts')
  const entries = fs.existsSync(root) ? fs.readdirSync(root, { withFileTypes: true }) : []
  return [
    'default',
    ...entries
      .filter((e) => {
        try {
          validateProfile(agent, e.name)
        } catch {
          return false
        }
        return e.isDirectory() && e.name !== 'default'
      })
      .map((e) => e.name)
      .sort(),
  ]
}

function discover(home, agent) {
  try {
    return { names: accounts(home, agent) }
  } catch (error) {
    return { names: ['default'], warning: 'Cannot list ' + agent + ' profiles. ' + error.message }
  }
}

function launch(home, agent, name, login, base) {
  if (typeof login !== 'boolean') throw Error('Invalid launch request.')
  const dir = profile(home, agent, name)
  if (name !== 'default' && !accounts(home, agent).includes(name))
    throw Error('Select an existing profile.')
  const env = { ...base }
  for (const key of Object.keys(env))
    if (
      /^(CODEX_|CLAUDE_|CLAUDECODE$|ANTHROPIC_|OPENAI_|ELECTRON_|NODE_OPTIONS$|NODE_PATH$|LD_PRELOAD$|DYLD_INSERT_LIBRARIES$)/i.test(
        key,
      )
    )
      delete env[key]
  env[agent === 'codex' ? 'CODEX_HOME' : 'CLAUDE_CONFIG_DIR'] = dir
  const args =
    agent === 'codex' && name !== 'default' ? ['-c', 'cli_auth_credentials_store="file"'] : []
  if (login) args.push(...(agent === 'codex' ? ['login'] : ['auth', 'login']))
  return { env, args }
}
module.exports = { validateProfile, profile, accounts, discover, launch }
