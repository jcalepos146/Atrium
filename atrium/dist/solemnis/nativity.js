// Christmas, third Mass. Ordo references are [section, item] in the bundled text.
export const order=[
 ['Entrance','Acolytes carry lighted candles ahead of the sacred ministers. Look down the aisle to follow the entrance.',null,16],
 ['At the foot of the altar','The deacon stands on the celebrant’s right and the subdeacon on his left. The ministers make their confession.','Confiteor',25],
 ['Incensation of the altar','The celebrant incenses the cross and altar with the sacred ministers assisting. The deacon then incenses the celebrant.',null,20],
 ['Introit · Puer natus est','The schola began the Introit at the entrance. The celebrant reads it at the Epistle side.','Introitus',20],
 ['Kyrie eleison','The invocations of mercy follow the Introit. Listen for the changes between Kyrie and Christe.',[4,0],121],
 ['Gloria in excelsis','The celebrant intones the Gloria. The ministers join him at the altar. The chant setting is Mass VIII.',[4,1],146],
 ['Collect','The ministers stand in line behind the celebrant on the Epistle side for the prayer of the day.','Oratio',22],
 ['Epistle · Hebrews 1:1 to 12','The subdeacon sings the Epistle facing the altar. He then returns for the celebrant’s blessing.','Lectio',55],
 ['Gradual · Viderunt omnes','The schola sings the Gradual. The subdeacon transfers the missal to the Gospel side before the Gospel.','Graduale',129],
 ['Alleluia · Dies sanctificatus','The Alleluia verse announces the holy day. The deacon prepares to proclaim the Gospel.','Graduale',82],
 ['Munda cor meum','The deacon kneels for the prayer of preparation and asks the celebrant’s blessing. The thurifer and acolytes precede the Gospel book.',[8,0],19],
 ['Gospel · John 1:1 to 14','The subdeacon holds the book between two candles. The deacon incenses the book and sings the Prologue. Try the Gospel view.','Evangelium',62],
 ['Credo in unum Deum','The ministers adore at the words of the Incarnation. At Christmas the celebrant and ministers kneel when the choir sings Et incarnatus est.',[11,0],225],
 ['Offertory · Tui sunt caeli','The subdeacon brings the chalice from the credence. The deacon presents the paten with the host to the celebrant.','Offertorium',23],
 ['Wine and water','The deacon pours the wine. The subdeacon adds a little water after the blessing. The deacon assists at the offering of the chalice.',[12,4],18],
 ['Incensation of the offerings','The celebrant incenses the gifts and altar. The subdeacon holds the paten covered with the humeral veil. Incensation of choir and people follows.',[13,0],25],
 ['Lavabo','At the Epistle end of the altar the celebrant washes his fingers while reciting verses of Psalm 25.',[13,1],16],
 ['Orate, fratres and Secret','After inviting the brethren to pray, the celebrant says the Secret quietly. Its conclusion leads into the Preface.','Secreta',20],
 ['Preface of the Nativity','The sacred ministers stand in line behind the celebrant, then approach the altar for the Sanctus.','Nat',32],
 ['Sanctus','The ministers join the celebrant on either side. The bell marks the Sanctus. The chant and quiet Canon can overlap in practice.','Sanctus',74],
 ['Te igitur · Roman Canon','The celebrant prays quietly. The deacon assists on his left at the book, then moves to his right at Quam oblationem. The subdeacon remains behind him.',[15,0],32],
 ['Elevation of the Host','The celebrant genuflects, raises the Host, replaces it, and genuflects again. The kneeling deacon assists with the chasuble. The thurifer incenses from the Epistle side.',[15,6],14],
 ['Elevation of the chalice','The celebrant adores and raises the chalice. Three strokes sound at the elevation. The deacon returns to the missal after the chalice is set down.',[15,8],14],
 ['Unde et memores','The Canon continues quietly with the memorial of the Passion, Resurrection, and Ascension.',[15,9],26],
 ['Pater noster','The subdeacon brings the covered paten back to the altar. The deacon passes it to the celebrant for the embolism.',[16,0],27],
 ['Fraction and commingling','The priest breaks the Host and places a small particle in the chalice.',[16,2],14],
 ['Agnus Dei','The ministers join the celebrant to ask the Lamb of God for mercy and peace.',[16,3],58],
 ['Pax tecum','The celebrant gives the kiss of peace to the deacon, who conveys it to the subdeacon. The peace then passes to the choir.',[16,6],15],
 ['Communion of the celebrant','The priest prepares to receive the Sacrament. Distribution to the faithful is outside this reconstruction.',[16,10],22],
 ['Communion · Viderunt omnes','The Communion antiphon returns to Psalm 97. The missal is brought back to the Epistle side.','Communio',32],
 ['Postcommunion','The celebrant sings the final prayer of thanksgiving.','Postcommunio',19],
 ['Ite, missa est','The deacon turns to the people and sings the dismissal. The choir responds Deo gratias.','IteMissa',31],
 ['Blessing','After the Placeat the celebrant blesses the people. The third Mass of Christmas omits the Last Gospel under rubric 510 b.',[19,3],14],
 ['Recessional','The ministers withdraw. In luce is an original organ voluntary composed for this simulation.',null,36]
];
export function selection(o,p,k){
 const key=order[k][2];
 if(!key)return '';
 let raw;
 if(Array.isArray(key)){
  raw=o.ordo[key[0]].items[key[1]];
  if(k===21||k===22)raw=raw.match(/^!!!(.+)$/m)?.[1];
 }else if(key==='Nat')raw=o.pref.Nat;
 else if(key==='Sanctus')raw=o.ordo[14].items[0].split('\n').at(-1);
 else if(key==='IteMissa')raw=o.prayers.IteMissa.split('\n').slice(0,2);
 else if(key==='Confiteor')raw=o.prayers.Confiteor;
 else raw=p.parts[key]?.[o.lang];
 return [raw].flat().filter(Boolean).join('\n').split('\n').filter(s=>!/^\s*([!&$@#_]|wait\d)/.test(s)).map(s=>s.replace(/~|\*|\{[^}]+\}/g,'').replace(/\+{1,3}/g,'✠').trim()).filter(Boolean).join('\n');
}
