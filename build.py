# Genera index.html a partir de src/
import pathlib
root = pathlib.Path(__file__).parent
src = root / 'src'
css = (src / 'style.css').read_text()
js = '\n'.join((src / f).read_text() for f in ['data.js', 'rules.js', 'mapgen.js', 'ai.js', 'art.js', 'render.js', 'audio.js', 'ui.js'])
html = (src / 'index.template.html').read_text().replace('/*CSS*/', css).replace('/*JS*/', js.replace('</script>', '<\\/script>'))
(root / 'index.html').write_text(html)
print('index.html', len(html) // 1024, 'KB')
