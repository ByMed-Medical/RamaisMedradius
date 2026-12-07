const fs=require('fs');
const path=require('path');
const root=path.resolve(__dirname,'..');
const rows=JSON.parse(fs.readFileSync(path.join(root,'ramais.json'),'utf8').replace(/^\uFEFF/,''));
const quote = value => "'" + String(value || '').replace(/'/g,"''") + "'";
const values=rows.map(r=>'('+['local','setor','subsetor','ramal','colaborador'].map(k=>quote(r[k])).join(', ')+')').join(',\n');
fs.writeFileSync(path.join(root,'admin/carga-inicial.sql'), '-- Execute somente uma vez, após schema.sql. Não inclui workstations.\ninsert into public.ramais (local,setor,subsetor,ramal,colaborador) values\n'+values+';\n');
console.log(rows.length+' ramais preparados.');
