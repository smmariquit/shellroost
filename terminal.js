const term = new Terminal({
  fontSize: 15,
  theme: { background: '#121212', foreground: '#fafafa', cursor: '#c6f796' },
})
const fit = new FitAddon.FitAddon()
term.loadAddon(fit)
term.open(document.querySelector('main'))
term.onData(cs.input)
term.onResize(({ cols, rows }) => cs.size(cols, rows))
cs.output((s) => term.write(s))
window.onresize = () => fit.fit()
fit.fit()
term.focus()
