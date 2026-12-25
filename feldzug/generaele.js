/* Generäle: Namen, Porträts und die Anführer des Gegners. Kein Spielablauf. */
const BILD=['falk','brandt','steiner','adler','winter','hagen','rabe','krall','grimm','schakal','sturm','jim','blaulicht','berger','havanna','busch','hammer','zora','billanzia','rot','klopfer','riegel','voodoo','methusalem','granata','stahl','donner'],FRAU=['Steiner','Winter','Rabe','Grimm','Havanna','Zora','Billanzia','Granata'];
const kern=name=>name.replace(/^General und Generalin /,'General ').split(' ')[1]||'';
const TITEL={Stahl:'General und Generalin ',Rot:'Baron ','Jim Blond':'Agent ',Blaulicht:'Kommissar '};
export const titel=nachname=>(TITEL[nachname]?TITEL[nachname]:FRAU.includes(nachname.split(' ')[0])?'Generalin ':'General ')+nachname;
/* alte Spielstände kennen nur „General“ und noch die Söldner Wolf, Keller und Eisen */
const ERSATZ={Wolf:'Jim Blond',Keller:'Blaulicht',Eisen:'Havanna'};
export const richtig=g=>{const n=g?.soeldner&&(ERSATZ[g.soeldner]||g.soeldner);if(SOELDNER[n])Object.assign(g,{name:n,soeldner:n,koennen:SOELDNER[n]});if(g?.name)g.name=titel(g.name.replace(/^(General und Generalin|General(in)?|Agent|Kommissar|Baron) /,''));return g};
export const istFrau=g=>FRAU.includes(kern(g.name));
/* Porträt nach Name, ohne Bild ein Schild mit Anfangsbuchstaben */
export const portraet=(g,art='')=>{const n=kern(g.name),b=n.toLowerCase();return`<span class="portraet ${art}" title="${g.name}">${BILD.includes(b)?`<img src="bilder/general/${b}${g.feind&&b==='schakal'?'_dienst':art==='rund'&&['berger','havanna'].includes(b)?'_rund':''}.jpg?v=1" alt="${g.name}" draggable="false">`:`<i>${n[0]||'★'}</i>`}</span>`};
/* Anführer des Gegners: können gefangen werden und die Seite wechseln. art: Einheit, die er führt (sonst ein Panzer) */
export const FEINDE={krall:{name:titel('Krall'),koennen:'bollwerk',staerke:3},grimm:{name:titel('Grimm'),koennen:'kalt',staerke:3},schakal:{name:titel('Schakal'),koennen:'schatten',staerke:3,art:'infanterie'},klopfer:{name:titel('Klopfer'),koennen:'ko',staerke:3},riegel:{name:titel('Riegel'),koennen:'zucht',staerke:3,art:'infanterie'},voodoo:{name:titel('Voodoo'),koennen:'wecken',staerke:3,art:'infanterie'},donner:{name:titel('Donner'),koennen:'trommel',staerke:3,art:'artillerie'}};
export const feindVon=g=>{const k=g?kern(g.name).toLowerCase():'';return FEINDE[k]?k:null};
/* Söldner: gegen Geld, je Name eine feste Fähigkeit */
export const SOELDNER={Sturm:'sturm',Blaulicht:'haft','Jim Blond':'spion',Havanna:'landung',Rot:'ass',Berger:'berg',Busch:'tarn',Hammer:'werk',Zora:'zaeh'};
/* Im Büro: keiner Einheit zugeteilt, können nicht fallen, zählen nicht als Söldner */
export const BUERO=[['Billanzia','finanz'],['Methusalem','schule'],['Granata','granat'],['Stahl','stahl']].map(([n,koennen])=>({name:titel(n),koennen,staerke:0,buero:true}));
/* drei Herzen; beim letzten wirkt die Fähigkeit nicht mehr */
export const HERZEN=3,SOLD=60;
export const treue=g=>g.sold?`<span class="treue" role="img" aria-label="Loyalität ${g.herz} von ${HERZEN}">${Array.from({length:HERZEN},(_,i)=>`<i class="${i<g.herz?'voll':''}">♥</i>`).join('')}</span>`:'';
/* Alle Porträts gleich beim Start laden und behalten: Der lokale Server schläft manchmal ein, während das Spiel noch offen ist */
export const vorrat=[...BILD,'schakal_dienst','berger_rund','havanna_rund'].map(b=>{const i=new Image();i.src=`bilder/general/${b}.jpg?v=1`;return i});
