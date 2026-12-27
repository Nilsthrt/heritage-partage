/* HÉRITAGE — Mes programmes : coller ou choisir un fichier, vérifier, enregistrer, modifier. */
(() => {
  const KEY = 'partage-custom-v1';
  const read = () => { let d; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {} return { sessions: {}, exercises: [], folders: [], programs: {}, ...d }; };
  const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const btn = (cls, text, fn, label) => { const b = h('button', cls, text); b.type = 'button'; b.onclick = fn; if (label) b.setAttribute('aria-label', label); return b; };
  // « · » et « - » séparent déjà le nom du programme dans l'historique : retirés des noms.
  const label = s => String(s || '').replace(/[*_`#|·–—]/g, ' ').replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
  const PROMPT = 'Mets mon programme de musculation au format exact ci-dessous, sans autre texte.\nProgramme: nom du programme\nSemaines: nombre de semaines\n\nSéance: nom de la séance\nNom de l’exercice | séries | répétitions | repos en secondes | tempo | note\n\nExemple :\nProgramme: Prise de masse\nSemaines: 6\n\nSéance: Haut du corps\nDéveloppé couché barre | 4 | 6-8 | 180 | 3-0-1 | \nTractions | 4 | 8 | 120 | | \n\nSéance: Jambes\nSquat | 4 | 6 | 180 | | \n\nMon programme : ';

  function parse(text) {
    const source = String(text || '').replace(/^\s*```\w*|```\s*$/g, '').trim();
    const out = { name: '', weeks: 0, sessions: [], ignored: 0 };
    try {
      const d = JSON.parse(source), list = d.sessions || d.seances || d['séances'];
      if (Array.isArray(list)) {
        out.name = label(d.name || d.nom); out.weeks = parseInt(d.weeks ?? d.semaines, 10) || 0;
        list.forEach(s => { const r = window.heritageParseSession(JSON.stringify(s)); out.sessions.push({ name: label(r.name), exercises: r.exercises }); });
        return finish(out);
      }
    } catch (e) {}
    let name = '', lines = [];
    const flush = () => {
      if (lines.length) { const r = window.heritageParseSession(lines.join('\n')); out.ignored += r.ignored; if (r.exercises.length) out.sessions.push({ name: label(name), exercises: r.exercises }); }
      lines = [];
    };
    source.split(/\r?\n/).forEach(raw => {
      const line = raw.replace(/[*_`]/g, '').trim(); let m;
      if ((m = line.match(/^#*\s*programme\s*:\s*(.+)$/i))) out.name = label(m[1]);
      else if ((m = line.match(/^#*\s*(?:semaines?|durée)\s*:\s*(\d+)/i))) out.weeks = Number(m[1]);
      else if ((m = line.match(/^#*\s*(?:titre|séance|seance|jour(?:\s*\d+)?)\s*:\s*(.+)$/i) || line.match(/^#+\s*(.+)$/))) { flush(); name = m[1]; }
      else lines.push(line);
    });
    flush();
    return finish(out);
  }
  // Deux séances du même nom se confondraient dans l'avancement.
  function finish(out) {
    out.sessions = out.sessions.filter(s => s.exercises.length).slice(0, 14);
    const seen = new Set();
    out.sessions.forEach((s, i) => {
      const base = s.name || 'Séance ' + (i + 1); let n = base;
      for (let k = 2; seen.has(n.toUpperCase()); k++) n = base + ' ' + k;
      seen.add(n.toUpperCase()); s.name = n;
    });
    out.weeks = Math.max(1, Math.min(52, out.weeks || 4));
    return out;
  }
  const cell = v => String(v || '').replace(/\|/g, '/');
  const toText = p => 'Programme: ' + p.name + '\nSemaines: ' + p.weeks + '\n' + p.sessions.map(s => '\nSéance: ' + s.name + '\n' + s.exercises.map(e => [e.name, e.sets, e.reps, e.rest + ' s', e.tempo, e.note].map(cell).join(' | ')).join('\n')).join('\n');

  let root;
  const close = () => { root?.remove(); root = null; };
  function screen(title, back) {
    close();
    root = h('section', 'body-screen custom-screen'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', title);
    const head = h('div', 'body-head'), body = h('div', 'body-content');
    head.append(btn('body-back', '‹', back, 'Retour'), h('h2', '', title), h('span'));
    root.append(head, body); document.body.append(root); return body;
  }
  function save(data) {
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { alert('Enregistrement impossible sur cet appareil.'); return false; }
    window.heritageCustom.inject(); window.dispatchEvent(new Event('heritage-saved')); return true;
  }

  function open(id, text) {
    const old = id && read().programs[id];
    const body = screen(old ? 'MODIFIER' : 'PROGRAMME', close);
    const area = h('textarea', 'custom-paste'); area.setAttribute('aria-label', 'Programme'); area.spellcheck = false;
    area.placeholder = 'Colle ton programme ici\n\nProgramme: Prise de masse\nSemaines: 6\n\nSéance: Haut du corps\nDéveloppé couché | 4 | 6-8 | 180\nTractions 4x8 repos 2 min\n\nSéance: Jambes\nSquat 4x6 repos 3 min';
    area.value = text ?? (old ? toText(old) : '');
    const note = h('p', 'custom-empty custom-import-note');
    const file = h('input'); file.type = 'file'; file.accept = '.txt,.json,.csv,.md,text/plain,application/json,text/csv'; file.hidden = true;
    file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f) return; if (f.size > 200000) { note.textContent = 'Fichier trop volumineux.'; return; } area.value = await f.text(); };
    const paste = btn('custom-import-open', 'COLLER', async () => { try { area.value = await navigator.clipboard.readText(); note.textContent = ''; } catch (e) { note.textContent = 'Appuie longuement dans la case, puis « Coller ».'; area.focus(); } });
    const tools = h('div', 'custom-two'); tools.append(paste, btn('custom-import-open', 'CHOISIR UN FICHIER', () => file.click()));
    const next = btn('body-primary custom-main', 'VÉRIFIER', () => {
      const p = parse(area.value);
      if (!p.sessions.length) { note.textContent = 'Aucun exercice reconnu. Chaque ligne doit indiquer les séries et les répétitions (ex. 4x8).'; return; }
      p.name = p.name || old?.name || 'Mon programme';
      check(id, p, area.value);
    });
    body.append(area, tools, note, file, next);
    if (old) body.append(btn('custom-later', 'SUPPRIMER CE PROGRAMME', () => {
      if (!confirm('Supprimer « ' + old.name + ' » ? L’historique des séances est conservé.')) return;
      const d = read(); d.programs[id].deleted = true; if (save(d)) close();
    }));
    else {
      const copy = btn('custom-later', 'COPIER LA CONSIGNE POUR UNE IA', async () => { try { await navigator.clipboard.writeText(PROMPT); copy.textContent = 'CONSIGNE COPIÉE ✓'; } catch (e) { note.textContent = 'Copie impossible sur cet appareil.'; } });
      body.append(copy);
    }
  }

  // Ce qui a été compris, avant d'enregistrer.
  function check(id, p, text) {
    const body = screen('VÉRIFIER', () => open(id, text));
    const list = h('div', 'custom-list prog-check');
    p.sessions.forEach(s => {
      const row = h('div', 'custom-saved'), go = h('div', 'custom-go');
      go.append(h('b', '', s.name), h('small', '', s.exercises.map(e => e.name + ' ' + e.sets + '×' + e.reps).join(' · '))); row.append(go); list.append(row);
    });
    body.append(h('h3', 'prog-name', p.name), h('p', 'custom-empty', p.weeks + (p.weeks > 1 ? ' semaines · ' : ' semaine · ') + p.sessions.length + (p.sessions.length > 1 ? ' séances' : ' séance') + (p.ignored ? ' · ' + p.ignored + ' ligne(s) non reconnue(s)' : '')), list,
      btn('body-primary custom-main', 'ENREGISTRER LE PROGRAMME', () => {
        const d = read(), key = id || 'prog:' + Date.now().toString(36);
        const taken = Object.entries(d.programs).filter(([k, x]) => k !== key && !x.deleted).map(([, x]) => x.name.toUpperCase());
        const base = p.name; for (let n = 2; taken.includes(p.name.toUpperCase()); n++) p.name = base + ' ' + n;
        d.programs[key] = { name: p.name, weeks: p.weeks, sessions: p.sessions, updated: Date.now() };
        if (save(d)) close();
      }), btn('custom-later', 'CORRIGER', () => open(id, text)));
  }
  window.heritagePrograms = { open, parse };
  document.addEventListener('click', e => { if (e.target.closest('.nav-item')) close(); });
})();
