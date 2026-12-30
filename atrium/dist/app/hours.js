// Private devotional schedule, not an official calendar or breviary.
import {texts} from './liturgical-texts.js';
const glory='Glory be to the Father, and to the Son, and to the Holy Ghost. As it was in the beginning, is now, and ever shall be, world without end. Amen.';
const father='Our Father, who art in heaven, hallowed be thy name. Thy kingdom come. Thy will be done on earth as it is in heaven. Give us this day our daily bread, and forgive us our trespasses, as we forgive those who trespass against us. And lead us not into temptation, but deliver us from evil. Amen.';
const hours=[
 ['Matins',[94,1,8,18,26,33,41],'Awake, my soul, before the light. Give ear to him who calls thee in the night.','Speak, Lord, for thy servant heareth. Let the words I hear today bear fruit in the way I live.'],
 ['Lauds',[62,66,92,95,99,148,150],'The night is past. O Christ, true light, let all creation praise thee.','Lord, illuminate my mind and order my desires. Let the first fruits of my day be thanksgiving and mercy.'],
 ['Prime',[23,15,22,120,126,127,130],'Bless the work of our hands, O Lord.','Give me honesty in labor, patience with delay, and attention to those who need my help.'],
 ['Terce',[120,121,122,125,126,127,129],'Come, Holy Spirit, and kindle in us the fire of thy love.','Give wisdom to those who teach, courage to those who bear witness, and peace to the troubled.'],
 ['Sext',[121,122,125,126,127,129,130],'At the height of the day we seek thy shelter, O Lord.','Refresh the weary and feed the hungry. Help me make room at my table for those who have little.'],
 ['None',[122,125,126,127,129,130,133],'By thy holy Cross, O Christ, thou hast redeemed the world.','Jesus, remember the dying and console those who mourn. Teach us to forgive as thou hast forgiven us.'],
 ['Vespers',[109,110,111,112,113,116,137],'Let my prayer rise before thee as incense, O Lord.','Receive our thanksgiving for the gifts of this day. Gather those who are far from home and reconcile those divided by anger.'],
 ['Compline',[4,90,133,4,90,133,4],'Keep us, O Lord, as the apple of thine eye. Hide us beneath the shadow of thy wings.','Visit this dwelling, Lord, and drive all evil far from us. May thy angels guard us in peace through the night.']
];
const step=(title,text)=>({title,text});
export function office(day){
  return Object.fromEntries(hours.map(([name,cycle,antiphon,collect],i)=>{
    const ids=i===7?[4,90,133]:i===0?[94,cycle[(day+1)%7]||1]:[cycle[day]];
    if(ids[1]===94)ids[1]=83;
    const canticle={1:[231,'Benedictus'],6:[232,'Magnificat'],7:[233,'Nunc dimittis']}[i];
    const psalm=n=>texts.psalms[n]+'\n\n'+glory;
    return [name,[
      step('Opening', (i===7?'In silence, review the day. Lord, forgive the wrong I have done and the good I have left undone.\n\n':'')+'V. O God, come to my assistance.\nR. O Lord, make haste to help me.\n\n'+glory),
      step('Antiphon',antiphon),
      ...ids.map(n=>step('Psalm '+n,psalm(n))),
      step('Antiphon',antiphon),
      step('Short reading · Psalm '+[144,145,146,147,148,149,150][day],texts.psalms[144+day].split('\n').slice(0,3).join('\n')+'\n\nR. Thanks be to God.'),
      ...(canticle?[step(canticle[1],psalm(canticle[0]))]:[]),
      step('Intercessions','Remember before God the Church, those entrusted to your care, and the faithful departed.\n\n'+father),
      step('Collect',collect+' Through Christ our Lord. Amen.'),
      step('Conclusion','V. Let us bless the Lord.\nR. Thanks be to God.\n\n'+(i===7?'May the Lord almighty grant us a quiet night and a perfect end. Amen.':'May the souls of the faithful departed, through the mercy of God, rest in peace. Amen.'))
    ]];
  }));
}
export function mass(lang,name){
  const {ordinary:o,proper}=texts.missal[lang],p=proper[name];
  const join=(...lines)=>lines.filter(Boolean).join('\n\n');
  const la=lang==='Latin';
  return [
    step('At the foot of the altar',o[0]),step('Confiteor',o[1]),step('Introit',p.Introitus),step('Kyrie',o[2]),
    ...(/Advent|Lent/.test(name)?[]:[step('Gloria',o[3])]),
    step('Collect',join(o[20],p.Oratio)),step('Epistle',p.Lectio),step('Gradual',join(p.Graduale,p.Sequentia)),
    step('Gospel',join(o[4],p.Evangelium)),step('Creed',o[5]),
    step('Offertory',join(o[6],p.Offertorium,o[7])),step('Lavabo and Orate fratres',o[8]),step('Secret',p.Secreta),
    step('Preface and Sanctus',join(o[9],p.preface,o[10])),step('Roman Canon',join(o[11],p.communicantes,o[12],p.hanc,o[13])),
    step('Consecration',o[14]),step('Memorial and intercessions',o[15]),step('Pater noster',o[16]),
    step('Agnus Dei',o[17]),step('Communion of the priest',o[18]),
    step('Communion of the faithful',la?'Ecce Agnus Dei, ecce qui tollit peccáta mundi.\n\n'+('Dómine, non sum dignus, ut intres sub tectum meum, sed tantum dic verbo, et sanábitur ánima mea.\n').repeat(3):'Behold the Lamb of God, behold him who taketh away the sins of the world.\n\n'+('Lord, I am not worthy that thou shouldst enter under my roof, but only say the word and my soul shall be healed.\n').repeat(3)),
    step('Ablutions and Communion antiphon',join(o[19],p.Communio)),step('Postcommunion',join(o[20],p.Postcommunio)),
    step('Dismissal and blessing',o[21]),...(name==='Christmas Day'?[]:[step('Last Gospel',o[22])])
  ];
}
export function missal(){
  return Object.fromEntries(Object.keys(texts.missal.English.proper).map(name=>{
    const latin=mass('Latin',name);
    return [name,mass('English',name).map((step,i)=>({...step,latin:latin[i].text}))];
  }));
}
