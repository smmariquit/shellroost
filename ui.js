const $ = (selector) => document.querySelector(selector)
const labels = { codex: 'Codex', claude: 'Claude Code' }
let state, dir, choice, lock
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
  nav.replaceChildren()
  for (const [key, label] of state.projects) {
    const b = button(label, () => {
      select(key)
      $('[aria-current=true]')?.focus()
    })
    b.title = key
    b.setAttribute('aria-label', label + ', ' + key)
    b.setAttribute('aria-current', key === dir)
    nav.append(b)
  }
  $('#find').disabled = !state.projects.length
  $('[aria-current=true]')?.scrollIntoView({ block: 'nearest' })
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
  $('h1').title = $('h1').textContent
  $('#path').title = dir || ''
  $('#forget').hidden = !dir || state.imported.includes(dir)
  lock = new Map(state.locks).get(dir)
  $('#forget').disabled = !!lock || !!state.lockError
  $('#forget').title = lock
    ? 'Unlock the profile before forgetting this folder.'
    : 'Remove this project from the list'
  choice = null
  if (dir) {
    try {
      const stored = lock || JSON.parse(localStorage.getItem(dir))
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
      pick.disabled = !!lock && !active
      pick.setAttribute('aria-pressed', active)
      const login = button('Sign in', () => run({ agent, name }, true))
      login.setAttribute('aria-label', 'Sign in to ' + labels[agent] + ' ' + name)
      login.disabled = !bin
      row.append(pick, login)
      list.append(row)
    }
  $('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest' })
  $('#lock').hidden = !!state.lockError || !dir || (!choice && !lock)
  $('#lock').textContent = lock ? 'Unlock profile' : 'Lock profile'
  $('#lock').title = lock
    ? 'Allow any profile for this folder'
    : 'Only launch this profile in this folder'
  $('#run').disabled = !!state.lockError || !dir || !choice || !state.binaries[choice.agent]
  if (state.lockError) notice('Repair the profile locks and select Refresh.', true)
  else if (lock && !choice)
    notice(
      'Locked to ' +
        labels[lock.agent] +
        ' / ' +
        lock.name +
        '. Restore that profile or unlock this folder.',
      true,
    )
  else if (choice && !state.binaries[choice.agent])
    notice('Install ' + labels[choice.agent] + ' on your PATH, then select Refresh.', true)
  else if (lock) notice('Locked to ' + labels[lock.agent] + ' / ' + lock.name)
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
  sessions(state.sessions)
  const preferred = dir || localStorage.getItem('lastProject')
  select(
    state.selected || (new Map(state.projects).has(preferred) ? preferred : state.projects[0]?.[0]),
  )
}

$('#run').onclick = () => run(choice, false)
const finder = $('#finder')
const search = $('#search')
const results = $('#results')
let active = 0

function highlight(index) {
  if (!results.childElementCount) return
  results.children[active]?.setAttribute('aria-selected', 'false')
  active = (index + results.childElementCount) % results.childElementCount
  const item = results.children[active]
  item.setAttribute('aria-selected', 'true')
  search.setAttribute('aria-activedescendant', item.id)
  item.scrollIntoView({ block: 'nearest' })
}

function matches() {
  const query = search.value.trim().toLowerCase()
  results.replaceChildren()
  search.removeAttribute('aria-activedescendant')
  for (const [key, label] of state.projects) {
    if (!label.toLowerCase().includes(query) && !key.toLowerCase().includes(query)) continue
    const item = document.createElement('div')
    const index = results.childElementCount
    item.id = 'project-' + index
    item.setAttribute('role', 'option')
    item.setAttribute('aria-selected', 'false')
    item.title = key
    item.textContent = label
    const detail = document.createElement('small')
    detail.textContent = key
    item.append(detail)
    item.onpointermove = () => {
      if (index !== active) highlight(index)
    }
    item.onclick = () => {
      finder.close()
      select(key)
      $('[aria-current=true]')?.focus()
    }
    results.append(item)
  }
  const n = results.childElementCount
  $('#count').textContent = n
    ? n + (n === 1 ? ' project' : ' projects')
    : 'No projects match your search.'
  highlight(0)
}

$('#find').onclick = () => {
  search.value = ''
  $('#find').focus()
  finder.showModal()
  matches()
}
$('#dismiss').onclick = () => finder.close()
search.oninput = matches
search.onkeydown = (event) => {
  if (event.isComposing) return
  if (event.key === 'Enter') results.children[active]?.click()
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    highlight(active + (event.key === 'ArrowDown' ? 1 : -1))
  }
}
document.onkeydown = (event) => {
  if (event.isComposing || event.defaultPrevented || $('dialog[open]')) return
  if (event.key === '/' || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k')) {
    event.preventDefault()
    $('#find').click()
  }
}
$('#folder').onclick = () => update('folder')
$('#refresh').onclick = () => update('state')
$('#lock').onclick = async () => {
  $('#lock').disabled = true
  try {
    if (lock) await update('unlock', dir)
    else await update('lock', { dir, ...choice })
  } finally {
    $('#lock').disabled = false
    if ($('#lock').hidden) $('#add').focus()
  }
}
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
  $('#name').removeAttribute('aria-invalid')
  $('#account').showModal()
  $('#name').focus()
}
$('#cancel').onclick = () => $('#account').close()
$('form').onsubmit = async (e) => {
  e.preventDefault()
  const next = { agent: $('#agent').value, name: $('#name').value.trim() }
  const submit = $('form .primary')
  if (submit.disabled) return
  submit.disabled = true
  const result = await cs.desk('add', next)
  submit.disabled = false
  if (result.error) {
    $('#error').textContent = result.error
    $('#name').setAttribute('aria-invalid', 'true')
    $('#name').focus()
    return
  }
  state = result
  if (!lock) choice = next
  $('#account').close()
  $('#name').value = ''
  if (lock) {
    select(dir)
    notice('Profile created. Unlock this folder to select another profile.')
    $('#lock').focus()
    return
  }
  accounts()
  $('[aria-pressed=true]').focus()
  if (state.binaries[next.agent]) notice('Select Sign in to connect this profile.')
}
cs.sessions(sessions)
update('state')
