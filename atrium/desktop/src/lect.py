from pathlib import Path
root=Path('projects/LECTIONARIUM-main')
out=Path('client/cantus')
old=(root/'src/music.js').read_text().strip()
engine=old[:old.index('function voice(')]+(out/'sound.js').read_text()+old[old.index('function alertNoAudio'):]
engine=engine.replace('window.LectMusic={','window.LectMusic={mix,configure,playEvents,renderChant,')
(out/'music.js').write_text(engine)
service=(root/'service.js').read_text()
assert old in service
(out/'service.js').write_text(service.replace(old,engine))
app=(root/'index.html').read_text()
key='<header class="san-toolbar">'
assert key in app
app=app.replace(key,key+'<a href="/cantus/" style="color:inherit">Cantus</a>')
(out/'classic.html').write_text(app)
