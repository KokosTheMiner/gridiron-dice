/* Einsatzbesprechung und Einsatzkarte: Luftbild der echten Karte, darüber vermutete Stellungen, Wege und Vorschläge. Im Gefecht dieselbe Karte mit eigenen und entdeckten Einheiten. */
import {EINSAETZE} from './einsaetze.js';
import {zielText,bonusText,LOHNTEXT} from './stand.js';
import {luft} from './regeln.js';
const HX=125,HZ=80,BILD={flusstal:'flusstal',flugfeld:'flugfeld',flugfeld2:'flugfeld',waldgebirge:'waldgebirge',waldgebirge2:'waldgebirge2',stadt:'stadt',stadt2:'stadt2'};
/* Planquadrate: A bis D von Norden, 1 bis 5 von Westen */
export const quadrat=(x,z)=>'ABCD'[Math.min(3,Math.max(0,Math.floor((z+HZ)/40)))]+Math.min(5,Math.max(1,Math.floor((x+HX)/50)+1));
/* Je Einsatz: orte und kreise in Kartenmetern. Kreise liegen absichtlich nicht genau auf der Einheit. In den Texten heißt [flak|Flak], dass die Stelle auf der Karte aufleuchtet; das Planquadrat kommt von selbst dazu. */
/* Nach dem letzten Einsatz: Vorschau auf die nächste Season */
const WINTER={datei:'winter-vorschau',titel:'Fortsetzung folgt',funk:['Hier Agent Mühlbach. Ich weiß, ihr wolltet jetzt Urlaub machen.','Weit im Norden hat es zu schneien begonnen. Und da fahren Panzer, die keiner kennt.','Packt die langen Unterhosen ein. Fortsetzung folgt!']};
export const PLAENE={1:{
 orte:[['Westdorf',-50,36],['Brückstadt',0,0]],
 kreise:{
  panzer:{x:50,z:-7,r:14,name:'Panzerspitze',k:['panzer','panzer'],label:[0,-17]},
  tross:{x:46,z:14,r:13,name:'Infanterie, Panzerjäger',k:['infanterie','panzerjaeger'],label:[27,12]},
  spaeher:{x:27,z:29,r:8,name:'Aufklärer',k:['aufklaerer'],label:[9,14]}},
 eigene:{x:-52,z:33,r:19,name:'Unser Westdorf',label:[-8,24]},
 front:[[-64,6],[-48,9],[-35,17],[-27,29],[-26,42],[-31,56]],
 pfeile:[{feind:true,p:[[34,0],[14,-1],[-6,1],[-22,8]],b:5},{feind:true,p:[[24,38],[8,45],[-8,48],[-20,49]],b:3.4},{p:[[-52,24],[-46,14],[-36,8]],b:3.4,nr:1},{p:[[-46,42],[-38,48],[-29,50]],b:3.4,nr:2}],
 text:[
  ['Lage','Der Gegner steht östlich des Flusses und will [eigene|Westdorf]. Unsere Truppe ist schon im Dorf, die Leute dort zählen auf euch.'],
  ['Auftrag','Am Ende von Runde 8 muss Westdorf uns gehören. Der Stab hofft, dass ihr dabei höchstens eine Einheit verliert.'],
  ['Aufklärung','<ul><li>Hinter dem Fluss hat die Luftaufklärung eine [panzer|Panzerspitze] aus zwei Panzern gesehen. Sie kommt vermutlich über die mittlere Brücke und kann schon in Runde 2 vor dem Dorf stehen.</li><li>Dahinter folgen [tross|Infanterie und ein Panzerjäger].</li><li>Ein [spaeher|Aufklärer] tastet sich voraus. Bauern berichten außerdem von Kettenlärm auf dem Weg zur Südbrücke. Rechnet auch von dort mit Besuch.</li></ul>'],
  ['Unser Vorschlag','<ol><li>Panzer und Panzerjäger beobachten die Straße von der mittleren Brücke. Grabt euch ein und lasst den Gegner kommen.</li><li>Eine Gruppe sichert den Südostrand gegen die Südbrücke.</li><li>Infanterie bleibt in den Häusern. Dort ist sie gegen Panzer am stärksten.</li></ol>'],
  ['Wetter','Bis Runde 4 trocken, danach etwa drei Runden Regen. Abseits der Straße wird es dann mühsam.']],
 film:{datei:'grenzdorf',funk:['Hier Agent Mühlbach. Zwei Panzer stehen am Fluss, und sie wollen nach Westdorf.','Der Bauer hat sie zuerst gehört. Er sagt, seine Kühe geben heute sicher keine Milch mehr.','Grabt euch ein und lasst sie kommen. Viel Glück!']},
 siegfilm:{datei:'grenzdorf-sieg',titel:'Westdorf ist sicher',funk:['Hier Stab. Westdorf ist sicher, und der Bauer lacht wieder.','Seine Kühe haben sich auch beruhigt. Die erste Kanne Milch ist für euch.','Gute Arbeit. Trinkt aus, es geht gleich weiter!']}},
2:{
 orte:[['Westdorf',-50,36],['Brückstadt',0,0],['Ostdorf',50,-36]],
 kreise:{
  bruecke:{x:14,z:-4,r:13,name:'Stellung Brückstadt',k:['infanterie','panzerjaeger'],label:[-4,-16]},
  reserve:{x:28,z:15,r:17,name:'Panzer, Aufklärer, Flak',k:['panzer','aufklaerer','flak'],label:[2,23]},
  artillerie:{x:52,z:-9,r:11,name:'Artillerie',k:['artillerie'],label:[6,17]}},
 eigene:{x:-68,z:4,r:19,name:'Unsere Truppe',label:[-4,25]},
 pfeile:[{feind:true,p:[[12,9],[-6,5],[-22,8],[-36,14]],b:3.6},{p:[[-48,5],[-34,3],[-20,1],[-9,0]],b:5,nr:1},{p:[[-48,-14],[-34,-28],[-10,-44],[18,-49],[38,-40],[47,-24]],b:5,nr:2}],
 text:[
  ['Lage','Westdorf ist sicher, jetzt geht es über den Fluss. Der Gegner hat sich hinter der mittleren Brücke eingegraben. Im Norden und im Süden gibt es je eine weitere Brücke.'],
  ['Auftrag','Nehmt Brückstadt ein und haltet es zwei Runden lang, spätestens bis Runde 16. Wer den Ort schon bis Runde 8 einnimmt, bekommt erfahrene Pioniere als Verstärkung.'],
  ['Aufklärung','<ul><li>Bei [bruecke|Brückstadt] liegen Infanterie und ein Panzerjäger in Stellung. Der Panzerjäger dürfte dort bleiben und die Brücke im Visier haben.</li><li>Dahinter stehen ein [reserve|Panzer und ein Aufklärer], vermutlich auch Flak. Panzer und Aufklärer stoßen wahrscheinlich gleich zu Beginn über den Fluss vor.</li><li>Weiter östlich wird [artillerie|Artillerie] vermutet. Solange sie schießt, ist die mittlere Brücke ein ungemütlicher Ort.</li></ul>'],
  ['Unser Vorschlag','<ol><li>Die Hauptgruppe lässt den Panzer herankommen und schaltet ihn auf unserer Seite aus. Danach bindet sie die Stellung an der Brücke.</li><li>Eine schnelle Gruppe fährt über die Nordbrücke und fasst die Artillerie von hinten.</li><li>Erst wenn die Artillerie schweigt, geht es mit allen über die mittlere Brücke.</li></ol>'],
  ['Wetter','Die ersten fünf Runden Regen. Der Feldweg zur Nordbrücke ist dann schlammig, Räder kommen dort nur langsam voran.']],
 film:{datei:'bruecke',funk:['Hier Agent Mühlbach. Die Brücke ist gesperrt, davor steht ein Mann mit Regenschirm.','Mit dem Fernglas sucht er nach euch. Bei dem Wetter sieht er vor allem Regen.','Hinter der Brücke liegen noch mehr von ihnen. Passt auf euch auf!']},
 siegfilm:{datei:'bruecke-sieg',titel:'Die Brücke gehört uns',funk:['Hier Stab. Die Brücke gehört uns, und die Fahne weht.','An der Mauer lehnt noch ein Regenschirm. Der Besitzer kann ihn jederzeit bei uns abholen.','Gute Arbeit. Ab jetzt darf die Sonne scheinen.']}},
3:{
 orte:[['Mühlbach',-27,3],['Flugfeld',58,4],['Hochried',12,-43]],
 kreise:{
  hochried:{x:15,z:-34,r:10,name:'Posten Hochried',k:['infanterie'],label:[0,-13]},
  sperre:{x:31,z:11,r:13,name:'Straßensperre',k:['panzer','panzerjaeger'],label:[-4,18]},
  rand:{x:42,z:-9,r:8,name:'Infanterie',k:['infanterie'],label:[-6,-10]},
  halle:{x:62,z:-17,r:9,name:'Unsere Halle',k:[],label:[-6,-12],eigen:true},
  jet:{x:70,z:1,r:7,name:'Jet',k:['jet'],label:[-9,8]},
  reserve:{x:74,z:24,r:9,name:'Panzerreserve',k:['panzer'],label:[0,14]},
  flak:{x:91,z:9,r:8,name:'Flak',k:['flak'],label:[11,11]},
  donner:{x:84,z:-14,r:10,name:'★ General Donner',k:['general'],label:[16,-11]}},
 eigene:{x:-83,z:1,r:20,name:'Unsere Truppe',label:[0,26]},
 pfeile:[{feind:true,p:[[18,8],[4,4],[-12,2]],b:3.4},{p:[[-62,4],[-46,1],[-30,1],[-16,3]],b:5,nr:1},{p:[[-58,-12],[-44,-24],[-24,-37],[2,-43]],b:4.4,nr:2},{p:[[28,-43],[50,-42],[74,-36],[83,-26]],b:4.4,nr:3}],
 text:[
  ['Lage','Von diesem Flugfeld aus greift der Gegner an. In der [halle|großen Halle] steht noch eines unserer Luftkampfjets. Trefft sie nicht, dann gehört das Flugzeug samt Pilot wieder uns.'],
  ['Auftrag','Nehmt das Flugfeld ein und haltet es zwei Runden lang, spätestens bis Runde 16.'],
  ['Aufklärung','<ul><li>Hinter dem Flugfeld steht die Artillerie von [donner|General Donner]. Er trifft auf jede Entfernung voll. Aus der Nähe ist er fast wehrlos.</li><li>An der Straße wird eine [sperre|Sperre aus Panzer und Panzerjäger] vermutet, am Feldrand dazu [rand|Infanterie]. Der Panzer macht wahrscheinlich gleich zu Beginn einen Ausfall.</li><li>In [hochried|Hochried] liegt vermutlich nur ein kleiner Posten.</li><li>Südlich der Landebahn wartet eine [reserve|Panzerreserve]. Sie dürfte sich erst nach Runde 5 rühren.</li><li>Auf dem Platz steht ein [jet|Luftkampfjet], gedeckt von [flak|Flak].</li></ul>'],
  ['Unser Vorschlag','<ol><li>Die Hauptgruppe rückt entlang der Straße vor, fängt den Ausfall ab und bindet die Sperre.</li><li>Eine schnelle Gruppe nimmt den Nordweg und wirft den Posten in Hochried hinaus.</li><li>Von dort geht es im Bogen weiter zu Donner. Sobald er schweigt, ist der Weg zum Flugfeld viel leichter.</li></ol>'],
  ['Wetter','Drei Runden Sonne, dann etwa fünf Runden Nebel. Im Nebel sieht man weniger weit, wir genauso wie der Gegner. Gut für den Marsch auf dem Nordweg.']],
 film:{datei:'flugfeld',funk:['Hier Agent Mühlbach. General Donner steht am Flugfeld und dirigiert das Gewitter.','Nur das letzte Grollen, das war kein Gewitter. Das war seine Artillerie, und die trifft immer.','Fahrt schnell an ihn heran. Und bitte nicht auf unsere Halle schießen!']},
 siegfilm:{datei:'donner-gefangen',titel:'General Donner ist gefangen',gefangen:'donner',funk:['Hier Stab. Das Flugfeld ist befreit, und General Donner ist unser Gefangener.','Er möchte wissen, wer jetzt das Gewitter dirigiert. Wir haben ihm einen Wetterbericht gegeben.','Gute Arbeit. Und Daumen hoch vom ganzen Stab!'],sonst:{datei:'flugfeld-sieg',titel:'Das Flugfeld ist befreit',funk:['Hier Stab. Das Flugfeld ist befreit, das Gewitter hat sich verzogen.','Nach dem ganzen Gedonner hören wir hier zum ersten Mal wieder die Vögel.','Gute Arbeit. Und Daumen hoch vom ganzen Stab!']}}},
4:{
 orte:[['Talheim',-35,12],['Passhöhe',12,6],['Hinterberg',84,-4]],linie:48,
 kreise:{
  schakal:{x:23,z:-30,r:11,name:'★ General Schakal',k:['general'],label:[0,-14]},
  pass:{x:20,z:5,r:12,name:'Passhöhe',k:['infanterie','pionier'],label:[-2,-15]},
  panzer:{x:40,z:0,r:7,name:'Panzer',k:['panzer'],label:[0,-9]},
  sued:{x:20,z:48,r:10,name:'Posten Südweg',k:['infanterie'],label:[2,15]},
  artnord:{x:69,z:-17,r:9,name:'Artillerie Nord',k:['artillerie'],label:[4,-12]},
  artsued:{x:64,z:14,r:9,name:'Artillerie Süd',k:['artillerie'],label:[0,14]},
  flak:{x:58,z:-1,r:7,name:'Flak',k:['flak'],label:[13,3]},
  platz:{x:105,z:24,r:16,name:'Feindlicher Jet',k:['jet'],label:[0,22]}},
 eigene:{x:-42,z:5,r:18,name:'Unsere Stellung',label:[-20,-20]},
 front:[[-28,-38],[-27,-20],[-21,-4],[-18,10],[-21,24],[-28,38]],
 pfeile:[{feind:true,p:[[30,4],[14,7],[-2,9],[-14,11]],b:4.4},{p:[[-27,26],[-18,41],[4,50],[28,48],[44,38]],b:5,nr:1},{p:[[52,42],[60,38],[64,30]],b:3,nr:2}],
 text:[
  ['Lage','Der Gegner hat sich im Waldgebirge eingegraben. Durch die Felsen führen nur drei Wege: der Nordpfad, die Passstraße und der Südweg. Die gelbe Linie ist die Fahnenlinie.'],
  ['Auftrag','Bringt fünf Bodeneinheiten bis spätestens Runde 18 hinter die Fahnenlinie. Wer dabei beide Artillerien ausschaltet, bekommt einen General dazu.'],
  ['Aufklärung','<ul><li>An der [pass|Passhöhe] liegen Infanterie und Pioniere, dahinter ein [panzer|Panzer]. Das ist der direkte Weg, und genau dort erwartet man euch.</li><li>Am Nordpfad lauert vermutlich [schakal|General Schakal] mit seinem Trupp. Man sieht ihn erst aus der Nähe. Ab Runde 4 zieht er wahrscheinlich los.</li><li>Den [sued|Südweg] deckt nach allem, was wir wissen, nur ein einzelner Infanterieposten.</li><li>Hinter dem Pass vermuten wir Artillerie, eine [artnord|nördlich] und eine [artsued|südlich] der Straße, dazwischen [flak|Flak].</li><li>Vom [platz|Flugplatz im Osten] startet ein Luftkampfjet.</li></ul>'],
  ['Unser Vorschlag','<ol><li>Der Hauptstoß geht über den Südweg. Er ist weiter, aber am schwächsten besetzt.</li><li>Von dort ist es nicht mehr weit bis zur südlichen Artillerie, danach kommt die nördliche dran.</li><li>Der Rest hält Talheim. Etwa ab Runde 5 rechnen wir mit einem Gegenstoß über den Pass.</li><li>Rechnet auf der Passstraße und am Nordpfad mit Minen. Aufklärer und Pioniere fahren voraus.</li></ol>'],
  ['Wetter','Fünf Runden Sonne, dann drei Runden Nebel. Ab Runde 15 kommt Regen, bis dahin solltet ihr durch sein.']],
 film:{datei:'durchbruch',funk:['Hier Agent Mühlbach. Das ist General Schakal, und dieser Wald ist sein Wohnzimmer.','Wenn es am Nordpfad ganz still ist, dann ist er da.','Nehmt lieber einen anderen Weg. Und bitte leise!']},
 siegfilm:{datei:'schakal-gefangen',titel:'General Schakal ist gefangen',gefangen:'schakal',funk:['Hier Stab. Der Durchbruch ist geschafft, und General Schakal ist unser Gefangener.','Ihr habt ihn im eigenen Wald gefunden. Er nimmt es sportlich, nur das Laub geht nicht mehr aus den Haaren.','Gute Arbeit. Genießt die Aussicht, morgen geht es weiter.'],sonst:{datei:'durchbruch-sieg',titel:'Der Durchbruch ist geschafft',funk:['Hier Stab. Der Durchbruch ist geschafft, das Waldgebirge liegt hinter euch.','Ab hier geht es bergab. Das ist ausnahmsweise eine gute Nachricht.','Gute Arbeit. Genießt die Aussicht, morgen geht es weiter.']}}},
5:{
 film:{datei:'konvoi',funk:['Hier Agent Mühlbach. Die Kolonne ist beladen und abfahrbereit.','Generalin Grimm ist persönlich hier, sie begleitet den Ausbruch.','Es zieht Regen auf. Beeilt euch!']},
 siegfilm:{datei:'konvoi-sieg',titel:'Die Kolonne ist zerschlagen',gefangen:'grimm',funk:['Hier Stab. Die Kolonne ist zerschlagen, Generalin Grimm ist unsere Gefangene.','Sie hat nur eine einzige Bitte: Die Pfeife möchte sie behalten.','Gute Arbeit. Kommt gut nach Hause!']},
 orte:[['Mühlbach',-27,3],['Flugfeld',58,4],['Hochried',12,-43]],
 kreise:{
  hochried:{x:15,z:-37,r:16,name:'Sperre Hochried',k:['infanterie','panzerjaeger'],label:[13,-19]},
  flak:{x:-13,z:-40,r:9,name:'Flak',k:['flak'],label:[-1,-13]},
  artillerie:{x:-41,z:-29,r:13,name:'Artillerie',k:['artillerie'],label:[0,-16]},
  muehlbach:{x:-19,z:4,r:15,name:'Angriffsspitze Mühlbach',k:['panzer','infanterie'],label:[1,20]},
  grimm:{x:-39,z:-3,r:8,name:'★ Generalin Grimm',k:['general'],label:[-23,-3]},
  platz:{x:-105,z:-24,r:18,name:'Feindlicher Jet',k:['jet'],label:[4,23]}},
 eigene:{x:58,z:4,r:19,name:'Unser Flugfeld',label:[4,-20]},
 front:[[56,-40],[47,-31],[36,-21],[31,-6],[31,10],[31,27],[36,38]],
 konvoi:{weg:[[-98,9],[-62,3],[-50,-9],[-39,-22],[-24,-31],[-8,-39],[8,-41],[24,-41],[40,-39],[56,-35],[72,-33],[88,-25],[101,-14],[104,2],[101,18],[122,20]],zeit:[[-71,5,'Runde 3'],[1,-41,'um Runde 5'],[79,-30,'ab Runde 7']]},
 pfeile:[{feind:true,p:[[-4,1],[10,16],[25,22],[42,18]],b:5},{p:[[84,8],[86,-10],[74,-24],[56,-31]],b:5,nr:1},{p:[[74,34],[60,37],[46,33],[35,24]],b:5,nr:2},{p:[[41,-14],[26,-14],[8,-22],[-4,-34]],b:2.6,nr:3}],
 text:[
  ['Lage','Agenten in Mühlbach melden fünf beladene Lastwagen am Westrand des Ortes. Der Gegner braucht den Nachschub dringend, seit [eigene|unser Flugfeld] in seinem Rücken liegt. Vermutlich fährt die Kolonne in Runde 3 los und nimmt den Nordweg über Hochried.'],
  ['Auftrag','Haltet mindestens drei der fünf Lastwagen auf, bevor sie die Karte im Osten verlassen. Kommt keiner durch, gehört uns die ganze Ladung.'],
  ['Aufklärung','<ul><li>Bei [hochried|Hochried] hat sich nach den Luftbildern eine Sperre aus Infanterie und Panzerjägern eingegraben. Sie dürfte dort bleiben.</li><li>Westlich davon wird eine [flak|Flakstellung] vermutet, dahinter am Waldrand [artillerie|Artillerie].</li><li>In [muehlbach|Mühlbach] sammeln sich Panzer und Infanterie. Rechnet ab Runde 3 mit einem Gegenstoß entlang der Straße.</li><li>Funker haben die Stimme von [grimm|Generalin Grimm] erkannt. Sie führt einen der Panzer und schlägt hart zurück, wenn man auf sie schießt.</li><li>Auf dem [platz|Flugplatz im Westen] steht wahrscheinlich ein Luftkampfjet.</li></ul>'],
  ['Unser Vorschlag','<ol><li>Panzerjäger und Panzer sperren den Nordweg östlich von Hochried. Dort muss die Kolonne vorbei. Den Ort selbst braucht ihr dafür nicht zu stürmen.</li><li>Der Rest hält die Straße vor dem Flugfeld. Grabt euch ein und lasst Grimm kommen.</li><li>Wer Erdkampfjets oder Bomber mitnimmt, schaltet zuerst den Jet und die Flak aus, die Flak am besten mit Artillerie und einem Aufklärer. Danach gehört der Himmel uns.</li></ol>'],
  ['Wetter','Bis Runde 6 trocken, danach etwa drei Runden Regen. Auf den Feldwegen kommen Räder dann kaum voran, die Lastwagen des Gegners genauso wie unsere.']]},
6:{
 film:{datei:'lager',funk:['Hier Agent Mühlbach. Ich liege im Wald über dem Lager, unsere Leute halten durch.','General Riegel sperrt jeden Morgen persönlich ab. Den Schlüssel gibt er nie aus der Hand.','Noch ist es neblig, aber ab Mittag riecht es nach Regen. Beeilt euch!']},
 siegfilm:{datei:'lager-sieg',titel:'Das Lager ist frei',gefangen:'riegel',funk:['Hier Stab. Das Lager ist frei, und General Riegel ist unser Gefangener.','Er besteht auf einer Quittung für den Schlüsselbund.','Gute Arbeit. Bringt unsere Leute nach Hause!'],
  sonst:{datei:'lager-frei',titel:'Das Lager ist frei',funk:['Hier Stab. Das Lager ist frei, alle unsere Leute sind wohlauf.','Einen Schlüssel haben wir nicht gebraucht. Das Tor leider auch nicht mehr.','Gute Arbeit. Bringt sie nach Hause!']}},
 orte:[['Talheim',-35,12],['Passhöhe',12,6],['Lager',74,-43]],
 kreise:{
  sperre:{x:32,z:5,r:12,name:'Straßensperre',k:['infanterie','panzerjaeger'],label:[2,17]},
  panzer:{x:57,z:-6,r:12,name:'Zwei Panzer',k:['panzer','panzer'],label:[4,17]},
  posten:{x:27,z:-36,r:7,name:'Aufklärer',k:['aufklaerer'],label:[0,-10]},
  tor:{x:53,z:-38,r:12,name:'Lagertor',k:['panzerjaeger','infanterie'],label:[-2,-15]},
  riegel:{x:73,z:-45,r:9,name:'★ General Riegel',k:['general'],label:[4,-12]},
  osttor:{x:86,z:-31,r:7,name:'Panzerjäger',k:['panzerjaeger'],label:[19,-5]},
  hinten:{x:97,z:-17,r:11,name:'Artillerie, Flak',k:['artillerie','flak'],label:[4,16]},
  platz:{x:105,z:24,r:16,name:'Feindlicher Jet',k:['jet'],label:[0,22]}},
 eigene:{x:-6,z:4,r:17,name:'Unsere Stellung',label:[-10,23]},
 front:[[6,-42],[7,-28],[12,-12],[16,4],[14,18],[9,32]],
 pfeile:[{feind:true,p:[[46,-2],[34,-3],[20,1]],b:4},{p:[[-12,-25],[2,-28],[18,-31],[38,-37]],b:5,nr:1},{p:[[-2,14],[8,12],[19,8]],b:3.6,nr:2}],
 text:[
  ['Lage','Hinter dem Pass hält der Gegner unsere Leute gefangen, darunter zwei Generäle. [eigene|Talheim und die Passhöhe] sind in unserer Hand, von dort geht es los.'],
  ['Auftrag','Nehmt das Lager ein und haltet es zwei Runden lang, spätestens bis Runde 18. Wer vor dem Regen in Runde 11 fertig ist, darf sich einen General aussuchen.'],
  ['Aufklärung','<ul><li>Im Lager sitzt der Kommandant, [riegel|General Riegel]. Solange er in der Nähe ist, halten seine Wachen deutlich mehr aus.</li><li>Am [tor|Lagertor] werden Infanterie und ein Panzerjäger vermutet, auf dem Nordweg davor ein [posten|Aufklärer].</li><li>Die Passstraße versperrt eine [sperre|Sperre]. Dahinter stehen [panzer|zwei Panzer]. Mindestens einer davon greift wahrscheinlich sofort an.</li><li>An der Ostseite steht noch ein [osttor|Panzerjäger], daneben vermuten wir [hinten|Artillerie und Flak].</li><li>Vom [platz|Flugplatz im Südosten] startet ein Luftkampfjet.</li></ul>'],
  ['Unser Vorschlag','<ol><li>Der Hauptstoß geht über den Nordweg, das ist der kürzeste Weg zum Lager.</li><li>Eine zweite Gruppe hält die Passstraße und fängt die Panzer ab. Lasst sie kommen, statt ihnen nachzufahren.</li><li>Nehmt Riegel zuerst unter Feuer, am besten mit Artillerie. Fällt er, sind die Wachen viel leichter zu schlagen.</li><li>Auf beiden Wegen könnten Minen liegen. Pioniere oder Aufklärer gehören nach vorn.</li></ol>'],
  ['Wetter','Zwei Runden Nebel, dann acht Runden Sonne. Ab Runde 11 regnet es lange, und die Feldwege werden zu Schlamm.']]},
7:{
 film:{datei:'gegenangriff',funk:['Hier Agent Mühlbach. Ich sitze am Marktplatz, und sie kommen auf allen drei Straßen.','General Klopfer geht zu Fuß voraus. Der Panzer hat Mühe, mit ihm Schritt zu halten.','Schießt aus der Ferne und lasst ihn nicht heran. Viel Glück!']},
 siegfilm:{datei:'gegenangriff-sieg',titel:'Der Marktplatz hält',gefangen:'klopfer',funk:['Hier Stab. Der Gegenangriff ist gescheitert. General Klopfer hat ausgeklopft und ist unser Gefangener.','Die Handschuhe darf er behalten, den Panzer nicht.','Gute Arbeit. Und holt bitte den Kameraden aus dem Brunnen!'],
  sonst:{datei:'gegenangriff-halt',titel:'Der Marktplatz hält',funk:['Hier Stab. Der Marktplatz hält, der Gegenangriff ist gescheitert.','Von General Klopfer haben wir nur noch das Barett gefunden. Es riecht nach Sporthalle.','Gute Arbeit. Jetzt ist das Hauptquartier an der Reihe!']}},
 orte:[['Marktplatz',0,2],['Nordviertel',0,-37],['Südviertel',0,39]],
 kreise:{
  nord:{x:54,z:-36,r:13,name:'Nordgruppe',k:['panzer','panzerjaeger'],label:[2,-16]},
  klopfer:{x:54,z:3,r:13,name:'★ General Klopfer',k:['general','panzer'],label:[0,18]},
  sued:{x:55,z:38,r:13,name:'Südgruppe',k:['panzer','panzerjaeger'],label:[2,18]},
  artillerie:{x:81,z:-7,r:14,name:'Artillerie, Flak',k:['artillerie','flak'],label:[6,-17]},
  platz:{x:105,z:24,r:16,name:'Zwei Jets',k:['jet','jet'],label:[0,22]}},
 eigene:{x:0,z:2,r:13,name:'Marktplatz',label:[-8,-16]},
 front:[[19,-54],[19,-37],[20,-18],[20,2],[20,20],[19,39],[19,54]],
 pfeile:[{feind:true,p:[[42,-37],[33,-37],[23,-37]],b:4.6},{feind:true,p:[[41,1],[33,1],[23,1]],b:5.4},{feind:true,p:[[42,39],[33,39],[23,39]],b:4.6},{p:[[-42,-5],[-42,-22],[-36,-35],[-16,-37]],b:4,nr:2},{p:[[-42,9],[-42,26],[-36,38],[-16,39]],b:4,nr:3}],
 text:[
  ['Lage','Der Westen der Stadt ist in unserer Hand. Jetzt wirft der Gegner alles nach vorn, was er noch hat. Es gibt drei Straßen, und er kommt vermutlich auf allen dreien.'],
  ['Auftrag','Haltet den [eigene|Marktplatz] bis zum Ende von Runde 8. Wer auch das Nordviertel und das Südviertel nie verliert, bekommt einen Schweren Panzer.'],
  ['Aufklärung','<ul><li>In der Mitte stürmt [klopfer|General Klopfer] mit seinem Panzer voran, ein zweiter Panzer und Infanterie folgen. Er kann schon in Runde 1 vor eurer Linie stehen. Im Nahkampf ist er am gefährlichsten.</li><li>Auf der Nordstraße sammelt sich eine [nord|Gruppe aus Panzer, Panzerjäger und Infanterie], auf der Südstraße [sued|noch eine].</li><li>Am östlichen Stadtrand vermuten wir [artillerie|zwei Artillerien und Flak].</li><li>Auf dem [platz|Flugplatz im Osten] stehen ein Luftkampfjet und ein Erdkampfjet.</li></ul>'],
  ['Unser Vorschlag','<ol><li>Besetzt alle drei Straßen und grabt euch ein. Panzerjäger und Artillerie nehmen Klopfer aufs Korn, bevor er heran ist.</li><li>Haltet eine schnelle Reserve hinter dem Marktplatz bereit. Wird es im Norden eng, fährt sie dorthin.</li><li>Dasselbe gilt für den Süden. Fahrzeuge kommen nur über die Straßen durch, plant den Weg also ein.</li><li>Flak nahe am Marktplatz hält euch die Jets vom Leib.</li></ol>'],
  ['Wetter','Zwei Runden Nebel, drei Runden Sonne, dann Regen. Im Nebel seht ihr den Gegner erst spät.']]},
8:{
 film:{datei:'hq',funk:['Hier Agent Mühlbach. General Krall hält die Kirche. Er blinzelt nie, aber er hat ja auch nur ein Auge dafür.','General Voodoo raucht, und aus dem Rauch kommen Soldaten. Ich habe zweimal nachgezählt.','Das ist der letzte Einsatz. Bringt es zu Ende!']},
 siegfilm:{datei:'hq-sieg',titel:'Der Feldzug ist gewonnen',gefangen:'voodoo',funk:['Hier Stab. Das Hauptquartier ist gefallen, General Voodoo ist unser Gefangener.','Seine Zigarre ist ausgegangen. Feuer bekommt er von uns sicher keines.','Der Feldzug ist gewonnen. Danke, euch allen!'],danach:WINTER,
  sonst:{datei:'hq-frei',titel:'Der Feldzug ist gewonnen',funk:['Hier Stab. Das Hauptquartier ist gefallen, am Fenster hängt ein weißes Leintuch.','Von General Voodoo haben wir nur noch den Zigarrenrauch gefunden.','Der Feldzug ist gewonnen. Danke, euch allen!'],danach:WINTER}},
 orte:[['Marktplatz',0,2],['Kirchviertel',40,-36],['Hauptquartier',78,-1]],
 kreise:{
  krall:{x:41,z:-36,r:16,name:'★ General Krall',k:['infanterie','general','panzerjaeger'],label:[2,-19]},
  mitte:{x:44,z:4,r:11,name:'Straßensperre',k:['infanterie','panzerjaeger'],label:[-4,16]},
  reserve:{x:61,z:4,r:8,name:'Panzer',k:['panzer'],label:[2,13]},
  sued:{x:43,z:38,r:8,name:'Posten Südstraße',k:['infanterie'],label:[0,14]},
  hq:{x:75,z:-4,r:11,name:'★ General Voodoo',k:['general','bunker'],label:[-7,-15]},
  hinten:{x:99,z:-3,r:11,name:'Artillerie, Flak',k:['artillerie','flak'],label:[5,-13]},
  platz:{x:105,z:24,r:16,name:'Feindlicher Jet',k:['jet'],label:[0,22]}},
 eigene:{x:-4,z:2,r:17,name:'Unsere Stellung',label:[-16,-20]},
 front:[[11,-54],[11,-36],[12,-16],[13,2],[12,20],[11,38],[11,54]],
 pfeile:[{p:[[4,39],[20,39],[44,40],[70,38],[84,28],[82,13]],b:5,nr:1},{p:[[6,2],[18,2],[31,3]],b:4.4,nr:2},{p:[[2,-37],[12,-37],[23,-37]],b:3.4,nr:3}],
 text:[
  ['Lage','Der Gegenangriff ist gescheitert, der Gegner hat sich im Osten der Stadt verschanzt. Fällt sein Hauptquartier, ist der Feldzug gewonnen.'],
  ['Auftrag','Nehmt das Hauptquartier ein und haltet es zwei Runden lang, spätestens bis Runde 20. Wer General Krall besiegt oder fängt, bekommt das goldene Rangabzeichen.'],
  ['Aufklärung','<ul><li>Im Hauptquartier wartet [hq|General Voodoo], geschützt von einem Bunker. Man erzählt sich, dass in seiner Nähe selbst Vernichtete wieder aufstehen. Unsere Leute meinen, das gelingt ihm nur einmal.</li><li>[krall|General Krall] hält mit Panzer, Infanterie und Panzerjäger das Kirchviertel. Er dürfte dort bleiben, solange man ihn in Ruhe lässt.</li><li>Die Hauptstraße versperrt eine [mitte|Sperre], dahinter steht ein [reserve|Panzer]. Kleinere Trupps könnten von dort früh gegen eure Linie vorstoßen.</li><li>Auf der [sued|Südstraße] haben wir nur einen Infanterieposten gesehen.</li><li>Hinter dem Hauptquartier vermuten wir [hinten|Artillerie und Flak], auf dem [platz|Flugplatz] einen Luftkampfjet.</li></ul>'],
  ['Unser Vorschlag','<ol><li>Der Hauptstoß geht über die Südstraße und fasst das Hauptquartier von Süden.</li><li>Eine zweite Gruppe bindet die Sperre auf der Hauptstraße.</li><li>Krall könnt ihr stehen lassen oder als Zusatzziel angreifen. Dann aber mit genug Leuten und mit Artillerie.</li><li>Rechnet auf der Haupt- und der Südstraße mit Minen. Gegen den Bunker helfen Pioniere und Bomber am besten.</li></ol>'],
  ['Wetter','Sechs Runden Sonne, dann drei Runden Regen. Ab Runde 15 zieht Nebel auf.']]}};
const f1=n=>(+n).toFixed(1),esc=t=>String(t).replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
/* weiche Linie durch Punkte, als dichte Punktfolge */
function kurve(p,n=14){const o=[];for(let i=0;i<p.length-1;i++){const a=p[i-1]||p[i],b=p[i],c=p[i+1],d=p[i+2]||c;for(let k=0;k<n;k++){const t=k/n;o.push([0,1].map(j=>.5*(2*b[j]+(c[j]-a[j])*t+(2*a[j]-5*b[j]+4*c[j]-d[j])*t*t+(3*b[j]-a[j]-3*c[j]+d[j])*t*t*t)))}}o.push(p[p.length-1]);return o}
const weg=p=>'M'+p.map(q=>q.map(f1).join(' ')).join('L');
/* Taktikpfeil: hinten schmal und blass, vorne breit mit Spitze */
function pfeil({p,b,feind,nr},i){const l=kurve(p),laenge=[0];for(let k=1;k<l.length;k++)laenge.push(laenge[k-1]+Math.hypot(l[k][0]-l[k-1][0],l[k][1]-l[k-1][1]));const ganz=laenge.at(-1),kopf=b*1.7,li=[],re=[];let w=0,hals=null;
 for(let k=0;k<l.length;k++){const a=l[Math.max(0,k-1)],c=l[Math.min(l.length-1,k+1)];w=Math.atan2(c[1]-a[1],c[0]-a[0]);if(laenge[k]>ganz-kopf)break;const h=b*(.16+.34*laenge[k]/(ganz-kopf));hals=[l[k][0],l[k][1]];li.push([l[k][0]-Math.sin(w)*h,l[k][1]+Math.cos(w)*h]);re.unshift([l[k][0]+Math.sin(w)*h,l[k][1]-Math.cos(w)*h])}
 const z=l.at(-1),v=Math.atan2(z[1]-hals[1],z[0]-hals[0]),e=s=>[hals[0]-Math.sin(v)*s*b,hals[1]+Math.cos(v)*s*b],F=feind?'#2f74e0':'#d92a1c',R=feind?'#a9ccff':'#ff9c86';
 return`<linearGradient id="pg${i}" gradientUnits="userSpaceOnUse" x1="${f1(p[0][0])}" y1="${f1(p[0][1])}" x2="${f1(z[0])}" y2="${f1(z[1])}"><stop offset="0" stop-color="${F}" stop-opacity=".25"/><stop offset=".45" stop-color="${F}" stop-opacity=".95"/></linearGradient><path class="stoss" d="${weg([...li,e(1),z,e(-1),...re])}Z" fill="url(#pg${i})" stroke="${R}"/>`+(nr?`<g transform="translate(${p[0].map(f1).join(' ')})"><circle r="4" fill="#d92a1c" stroke="#fff" stroke-width=".7"/><text class="nr" y="1.9">${nr}</text></g>`:'')}
/* Truppenkästchen wie auf echten Stabskarten */
const ZEICHEN={infanterie:'<path d="M-4.500-3l9 6M-4.500 3l9-6"/>',pionier:'<path d="M-2.500 1.500v-3h5v3M0-1.500v3"/>',panzer:'<rect x="-3" y="-1.600" width="6" height="3.200" rx="1.600"/>',panzerjaeger:'<path d="M-4.500 3 0-3l4.500 6"/>',aufklaerer:'<path d="M-4.500 3l9-6"/>',artillerie:'<circle r="1.200" fill="#fff"/>',flak:'<path d="M-4.500 3C-3-2.500 3-2.500 4.500 3"/>',laster:'<path d="M-4.500 0h9"/><circle cx="-2" cy="1.700" r=".6"/><circle cx="2" cy="1.700" r=".6"/>',bunker:'<path d="M-3 2v-4h6v4z"/>',jet:'<path d="M0-2.400v4.800M-3 .600 0-1l3 1.600M-1.200 2.200h2.400"/>',general:'<path fill="#f2cf62" stroke="none" d="M0-2.600.8-.8l1.900.2L1.300.7l.4 1.900L0 1.600l-1.700 1 .4-1.900L-2.700-.6l1.900-.2z"/>'};
const zeichen=u=>luft(u)?'jet':ZEICHEN[u.art]?u.art:'infanterie';
const kasten=(art,x,z,f,s=1)=>`<g class="kasten" transform="translate(${f1(x)} ${f1(z)}) scale(${s})"><rect x="-4.500" y="-3" width="9" height="6" fill="${f}"/>${ZEICHEN[art]}</g>`;
const ROT='#b8301b',BLAU='#2459b8',schild=(x,z,t,c='')=>`<text class="schrift ${c}" x="${f1(x)}" y="${f1(z)}">${t}</text>`;
function zeichne(E,P,jetzt){let s='';for(let i=1;i<5;i++)s+=`<path class="netz" d="M${i*50-HX}-80V80"/>`;for(let i=1;i<4;i++)s+=`<path class="netz" d="M-125 ${i*40-HZ}H125"/>`;for(let i=0;i<4;i++)for(let k=0;k<5;k++)s+=`<text class="feldname" x="${k*50-HX+1.5}" y="${i*40-HZ+5.5}">${'ABCD'[i]}${k+1}</text>`;
 const orte=jetzt?.orte||(P?P.orte.map(([name,x,z])=>({name,x,z,besitzer:E.besitz?.[name]})):[]);
 for(const o of orte)s+=(jetzt||!P?`<circle class="ort" cx="${o.x}" cy="${o.z}" r="13" stroke="${o.besitzer==='ich'?'#ff6a48':o.besitzer==='feind'?'#6fa8ff':'#eee'}"/>`:'');
 if(P?.front){const l=kurve(P.front);s+=`<path class="front" d="${weg(l)}"/>`;for(let i=5;i<l.length-1;i+=8){const[a,b]=[l[i],l[i+1]],w=Math.atan2(b[1]-a[1],b[0]-a[0]);s+=`<path class="zahn" transform="translate(${a.map(f1).join(' ')}) rotate(${f1(w*57.3)})" d="M-1.800 0 0-2.800 1.800 0z"/>`}}
 const route=jetzt?.route||P?.konvoi?.weg;if(route)s+=`<path class="route dunkel" d="${weg(jetzt?.route?route:kurve(route))}"/><path class="route" d="${weg(jetzt?.route?route:kurve(route))}"/>`;
 /* Pfeile zuerst, damit Kästchen und Namen lesbar bleiben */if(P){s+=`<g opacity="${jetzt?.5:1}">${P.pfeile.map(pfeil).join('')}</g>`;for(const[k,c]of Object.entries(P.kreise))s+=`<g class="stelle${c.eigen?' eigen':''}" data-stelle="${k}"><circle class="ring" cx="${c.x}" cy="${c.z}" r="${c.r}"/>${jetzt?'':c.k.map((a,i)=>kasten(a,c.x+(i-(c.k.length-1)/2)*10.5,c.z,BLAU)).join('')}${schild(c.x+c.label[0],c.z+c.label[1],c.name)}</g>`;
  const e=P.eigene;s+=`<g class="stelle eigen" data-stelle="eigene"><circle class="ring" cx="${e.x}" cy="${e.z}" r="${e.r}"/>${jetzt?'':schild(e.x+e.label[0],e.z+e.label[1],e.name)}</g>`;}
 if(!P)for(const o of orte)s+=schild(o.x,o.z-15,o.name,'ortsname');
 if(P?.konvoi)for(const[x,z,t]of P.konvoi.zeit)s+=`<g transform="translate(${x} ${z})"><circle r="1.800" fill="#ffd45e" stroke="#2b2114" stroke-width=".6"/><text class="schrift zeit" y="-4">${t}</text></g>`;
 const ziel=jetzt?.linie||P?.linie;if(ziel)s+=`<path class="route" d="M${ziel} -80V80"/>`;
 if(jetzt){for(const m of jetzt.minen)s+=`<path class="mine" d="M${f1(m.x-2)} ${f1(m.z-2)}l4 4m0-4l-4 4"/>`;for(const q of jetzt.fragen)s+=`<text class="frag" x="${f1(q.x)}" y="${f1(q.z+2.500)}">?</text>`;for(const u of jetzt.einheiten)s+=kasten(zeichen(u),u.x,u.z,u.seite==='ich'?ROT:BLAU,.85)+(u.general?`<text class="stern" x="${f1(u.x+5)}" y="${f1(u.z-2)}">★</text>`:'')}
 return`<svg viewBox="-125 -80 250 160" role="img" aria-label="Luftbild des Einsatzgebiets"><image href="bilder/karten/${BILD[E?.karte||'flusstal']}.jpg" x="-125" y="-80" width="250" height="160" preserveAspectRatio="none"/>${s}</svg>`}
const LEGENDE=(P,jetzt)=>[P&&['l-ring','vermutete Stellung'],P?.konvoi&&['l-route','erwarteter Weg der Kolonne'],P?.linie&&['l-route','Fahnenlinie'],P?.pfeile.some(p=>!p.feind)&&['l-rot','unser Vorschlag'],P?.pfeile.some(p=>p.feind)&&['l-blau','erwarteter Angriff'],P?.front&&['l-front','Hauptkampflinie'],jetzt&&['l-ich','deine Einheiten'],jetzt&&['l-feind','entdeckte Gegner'],jetzt&&['l-frage','zuletzt gesehen']].filter(Boolean).map(([k,t])=>`<span><i class="${k}">${k==='l-frage'?'?':''}</i>${t}</span>`).join('');
export const filmFuer=st=>hatPlan(st)?PLAENE[st.nr].film||null:null;
/* Siegesfilm nur, wenn der Anführer aus dem Film in diesem Gefecht wirklich gefangen wurde; sonst: Film ohne ihn, falls es einen gibt; ohne gefangen: bei jedem Sieg */
export const siegFilm=(st,S)=>{const f=hatPlan(st)&&S.sieg&&!S.zurueck&&PLAENE[st.nr].siegfilm;return!f||S.ziel?.art==='kolonne'&&S.abgefangen<S.ziel.brauchst?null:!f.gefangen||S.gefangen?.includes(f.gefangen)?f:f.sonst||null};
export const hatPlan=st=>!!(st.kampagne&&PLAENE[st.nr]);
export function neueBesprechung(){const w=document.getElementById('plan'),B={offen:false,auf,zu};let danach=null,nochmal=null;
 /* knoepfe: [[Aufschrift, was danach geschieht, wichtig, gesperrt]]; jetzt: Lage im laufenden Gefecht oder null */
 function auf(st,{knoepfe,jetzt=null,film=null}){const E=st.kampagne?EINSAETZE[st.nr-1]:null,P=hatPlan(st)?PLAENE[st.nr]:null;danach=knoepfe.map(k=>k[1]);nochmal=film;
  const stelle=(k,t)=>{const c=k==='eigene'?P.eigene:P.kreise[k];return`<button class="hin" data-hin="${k}">${t} <small>(${quadrat(c.x,c.z)})</small></button>`},text=t=>t.replace(/\[(\w+)\|([^\]]+)\]/g,(_,k,x)=>stelle(k,x));
  const teile=P?P.text.map(([h,t])=>`<h3>${h}</h3>${t[0]==='<'?text(t):`<p>${text(t)}</p>`}`).join(''):E?`<p>${E.text}</p>`:'<p>Freies Spiel ohne Auftrag vom Stab: Besiege alle Gegner oder halte fünf Runden lang zwei der drei Orte.</p>';
  const lohn=E?`<h3>Ziel</h3><p>${zielText(E.ziel)}</p><h3>Zusatzziel</h3><p>${bonusText(E.bonus)}. Belohnung: ${LOHNTEXT[E.bonus.lohn]}.</p>`:'';
  w.innerHTML=`<div class="luftbild"><div class="blattrand">${zeichne(E,P,jetzt)}</div><div class="legende">${LEGENDE(P,jetzt)}</div></div><section><div class="stempel">Streng geheim</div><p class="stand">${P?'Einsatzbesprechung':'Einsatzkarte'}${jetzt?', Runde '+jetzt.runde:''}</p><h2>${E?`Einsatz ${st.nr}: ${E.name}`:'Gefecht '+st.nr}</h2>${film&&P?.film?'<button data-film>▶ Film ansehen</button>':''}${teile}${lohn}${P?'<p class="stand">Alle blauen Kreise sind Vermutungen. Genau weiß man es erst vor Ort.</p>':''}<div class="unten">${knoepfe.map(([t,,s,aus],i)=>`<button data-weiter="${i}" class="${s?'stark':''}" ${aus?'disabled title="Nimm zuerst im Depot Bodentruppen in den Einsatz"':''}>${t}</button>`).join('')}</div></section>`;
  w.hidden=false;B.offen=true;document.body.classList.add('implan');w.querySelector('section').scrollTop=0;w.querySelector('.stark')?.focus({preventScroll:true});
  /* am Handy ist die Karte breiter als der Schirm: dort anfangen, wo es losgeht */const r=w.querySelector('.blattrand');r.scrollLeft=(r.scrollWidth-r.clientWidth)*(P?.eigene?(P.eigene.x+HX)/250:.5)}
 function zu(){if(!B.offen)return;B.offen=false;w.hidden=true;w.innerHTML='';document.body.classList.remove('implan')}
 function leuchte(k,vonKarte){w.querySelectorAll('.leuchtet').forEach(e=>e.classList.remove('leuchtet'));const g=w.querySelector(`[data-stelle="${k}"]`),b=w.querySelector(`[data-hin="${k}"]`);g?.classList.add('leuchtet');b?.classList.add('leuchtet');
  if(vonKarte)b?.scrollIntoView({block:'center',behavior:'smooth'});else if(g){const r=w.querySelector('.blattrand'),a=r.getBoundingClientRect(),q=g.querySelector('.ring').getBoundingClientRect();r.scrollBy({left:q.left+q.width/2-a.left-a.width/2,behavior:'smooth'})}}
 w.addEventListener('click',e=>{if(e.target.closest('[data-film]')){nochmal?.();return}const k=e.target.closest('[data-weiter]');if(k){const f=danach[+k.dataset.weiter];zu();f?.();return}const h=e.target.closest('[data-hin]');if(h)return leuchte(h.dataset.hin,false);const s=e.target.closest('[data-stelle]');if(s)leuchte(s.dataset.stelle,true)});
 return B}
