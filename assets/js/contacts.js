/* As posições dos campos representam pares subsetor/colaborador do mesmo ramal. */
window.RamaisContacts = Object.freeze({
  parse(subsetor, colaborador) {
    const split = value => String(value || '').split(/\s*[/|;]\s*/).map(part => part.trim());
    const sectors = split(subsetor), people = split(colaborador);
    return Array.from({ length: Math.max(sectors.length, people.length) }, (_, index) => ({ subsetor: sectors[index] || '', colaborador: people[index] || '' }));
  },
  serialize(pairs) {
    const trimmed = pairs.map(pair => ({ subsetor: pair.subsetor.trim(), colaborador: pair.colaborador.trim() }));
    while (trimmed.length > 1 && !trimmed[trimmed.length - 1].subsetor && !trimmed[trimmed.length - 1].colaborador) trimmed.pop();
    return { subsetor: trimmed.map(pair => pair.subsetor).join(' / '), colaborador: trimmed.map(pair => pair.colaborador).join(' / ') };
  }
});
