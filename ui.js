const $ = (selector) => document.querySelector(selector)
const labels = { codex: 'Codex', claude: 'Claude Code' }
let state, dir, choice
function button(text, fn) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = fn
  return b
}
function projects() {
  const nav = $('nav')
  nav.replaceChildren()
  for (const [key, label] of state.projects) {
    if (!label.toLowerCase().includes($('#search').value.toLowerCase())) continue
    const b = button(label, () => select(key))
    b.title = key
    b.setAttribute('aria-current', key === dir)
    nav.append(b)
  }
  if (!nav.childElementCount) nav.textContent = 'No projects found.'
}
function select(key) {
  dir = key
  $('h1').textContent = new Map(state.projects).get(dir) || 'Choose a folder'
  $('#path').textContent = dir || 'Use the + button beside Projects to get started.'
  choice = JSON.parse(localStorage.getItem(dir) || 'null')
  if (!choice || !state[choice.agent]?.includes(choice.name)) choice = null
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
      mark.textContent = agent === 'codex' ? '>_' : '✳'
      const title = document.createElement('div')
      title.textContent = name
      const sub = document.createElement('small')
      sub.textContent = labels[agent]
      title.append(sub)
      pick.append(mark, title)
      pick.setAttribute('aria-pressed', active)
      const login = button('Sign in', () => run({ agent, name }, true))
      login.setAttribute('aria-label', 'Sign in to ' + labels[agent] + ' ' + name)
      row.append(pick, login)
      list.append(row)
    }
  $('#run').disabled = !dir || !choice
  $('#notice').className = ''
  $('#notice').textContent = choice
    ? labels[choice.agent] + ' / ' + choice.name
    : 'Select an account to launch.'
}
async function run(account, login) {
  const result = await cs.desk('run', { ...account, dir, login })
  if (result.error) {
    $('#notice').className = 'error'
    $('#notice').textContent = result.error
  } else if (!login) localStorage.setItem(dir, JSON.stringify(account))
}
$('#run').onclick = () => run(choice, false)
$('#search').oninput = projects
$('#folder').onclick = async () => {
  const result = await cs.desk('folder')
  if (result.error) {
    $('#notice').textContent = result.error
    return
  }
  state = result
  $('#search').value = ''
  select(state.selected || dir)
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
  $('#notice').textContent = 'Select Sign in to connect this profile.'
}
cs.desk('state').then((result) => {
  if (result.error) {
    $('#notice').textContent = result.error
    return
  }
  state = result
  select(state.projects[0]?.[0])
})
