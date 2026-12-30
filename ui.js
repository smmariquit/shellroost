const $ = (selector) => document.querySelector(selector)
const labels = { codex: 'Codex', claude: 'Claude Code' }
let state, dir, choice
function button(text, fn) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = fn
  return b
}

function notice(text, error = false) {
  $('#notice').classList.toggle('error', error)
  $('#notice').textContent = text
}

function projects() {
  const nav = $('nav')
  const query = $('#search').value.trim().toLowerCase()
  nav.replaceChildren()
  for (const [key, label] of state.projects) {
    if (!label.toLowerCase().includes(query) && !key.toLowerCase().includes(query)) continue
    const b = button(label, () => {
      select(key)
      $('[aria-current=true]')?.focus()
    })
    b.title = key
    b.setAttribute('aria-label', label + ', ' + key)
    b.setAttribute('aria-current', key === dir)
    nav.append(b)
  }
  if (!nav.childElementCount && query) nav.textContent = 'No projects match your search.'
}

function sessions(running) {
  $('#running').hidden = running.length === 0
  $('#sessions').replaceChildren(
    ...running.map(({ id, title }) => {
      const b = button(title, async () => {
        const result = await cs.desk('focus', id)
        if (result.error) notice(result.error, true)
      })
      b.title = title
      return b
    }),
  )
}

function select(key) {
  dir = key
  $('h1').textContent = new Map(state.projects).get(dir) || 'Add your first project'
  $('#path').textContent =
    dir || 'Choose Add beside Projects, then select a folder on your computer.'
  $('#forget').hidden = !dir || state.imported.includes(dir)
  choice = null
  if (dir) {
    try {
      const stored = JSON.parse(localStorage.getItem(dir))
      if (
        stored &&
        Object.hasOwn(labels, stored.agent) &&
        state[stored.agent].includes(stored.name)
      )
        choice = { agent: stored.agent, name: stored.name }
    } catch {
      localStorage.removeItem(dir)
    }
  }
  projects()
  accounts()
}

function accounts() {
  const list = $('#list')
  list.replaceChildren()
  for (const agent of Object.keys(labels))
    for (const name of state[agent]) {
      const row = document.createElement('article')
      const active = agent === choice?.agent && name === choice.name
      const pick = button('', () => {
        choice = { agent, name }
        accounts()
        $('[aria-pressed=true]').focus()
      })
      const mark = document.createElement('span')
      mark.className = agent
      mark.setAttribute('aria-hidden', 'true')
      mark.textContent = agent === 'codex' ? '>_' : '✳'
      const title = document.createElement('div')
      title.textContent = name
      const sub = document.createElement('small')
      const bin = state.binaries[agent]
      sub.textContent = labels[agent] + (bin ? '' : ' (CLI missing)')
      pick.title = bin || 'Install ' + agent + ' and select Refresh.'
      title.append(sub)
      pick.append(mark, title)
      pick.setAttribute('aria-pressed', active)
      const login = button('Sign in', () => run({ agent, name }, true))
      login.setAttribute('aria-label', 'Sign in to ' + labels[agent] + ' ' + name)
      login.disabled = !bin
      row.append(pick, login)
      list.append(row)
    }
  $('#run').disabled = !dir || !choice || !state.binaries[choice.agent]
  if (choice && !state.binaries[choice.agent])
    notice('Install ' + labels[choice.agent] + ' on your PATH, then select Refresh.', true)
  else if (!dir) notice('Add a folder to open a terminal.')
  else notice(choice ? labels[choice.agent] + ' / ' + choice.name : 'Select an account to launch.')
}

async function run(account, login) {
  const project = dir
  const result = await cs.desk('run', { ...account, dir: project, login })
  if (result.error) notice(result.error, true)
  else if (!login) {
    localStorage.setItem(project, JSON.stringify(account))
    localStorage.setItem('lastProject', project)
  }
}

async function update(action, key) {
  const result = await cs.desk(action, key)
  if (result.canceled) return
  if (result.error) return notice(result.error, true)
  if (action === 'forget') {
    localStorage.removeItem(key)
    if (localStorage.getItem('lastProject') === key) localStorage.removeItem('lastProject')
  }
  state = result
  $('#warning').textContent = state.warning
  $('#warning').hidden = !state.warning
  $('#search').value = ''
  sessions(state.sessions)
  const preferred = dir || localStorage.getItem('lastProject')
  select(
    state.selected || (new Map(state.projects).has(preferred) ? preferred : state.projects[0]?.[0]),
  )
}

$('#run').onclick = () => run(choice, false)
$('#search').oninput = projects
$('#search').onkeydown = (event) => {
  if (event.key === 'Enter') $('nav button')?.click()
}
document.onkeydown = (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k' && !$('dialog').open) {
    event.preventDefault()
    $('#search').select()
  }
}
$('#folder').onclick = () => update('folder')
$('#refresh').onclick = () => update('state')
$('#forget').onclick = () => {
  if (
    confirm(
      'Remove this folder from Shellroost? Your files and running terminals will stay in place.',
    )
  )
    update('forget', dir)
}
$('#add').onclick = () => {
  $('#error').textContent = ''
  $('dialog').showModal()
}
$('#cancel').onclick = () => $('dialog').close()
$('form').onsubmit = async (e) => {
  e.preventDefault()
  const next = { agent: $('#agent').value, name: $('#name').value.trim() }
  const result = await cs.desk('add', next)
  if (result.error) {
    $('#error').textContent = result.error
    return
  }
  state = result
  choice = next
  $('dialog').close()
  $('#name').value = ''
  accounts()
  $('[aria-pressed=true]').focus()
  if (state.binaries[next.agent]) notice('Select Sign in to connect this profile.')
}
cs.sessions(sessions)
update('state')
