export const doctrines={
 predestination:['Predestination','predestin|praedestin|foreordain','reprobation|reprobatio|reprobat\\w*.{0,80}(?:elect|salvation|damnation|decree)|(?:elect|salvation|damnation|decree).{0,80}reprobat|praescienti|foreordain|unconditional election|decree of election|eternal election|election of grace|divine election|elected to salvation|chosen (?:us |them )?(?:in him )?before|electi(?:o|onem) gratiae|vessels of wrath|whom he foreknew|before the foundation of the world|(?:elect(?:ion)?|foreknow)\\w*.{0,85}(?:salvation|decree|eternal life|sovereign grace|divine will)|(?:divine decree|eternal life|grace of god|salvation).{0,85}elect(?:ion)?\\b'],
 grace:['Grace','grace\\b|gratia(?:m|e|rum|s)?\\b|gratiam|gratiae|gracia\\b','prevenient|supernatural aid|divine assistance|auxilium divinum'],
 justification:['Justification','justif|iustif','imputed righteousness|faith alone|sola fide|infused righteousness'],
 perseverance:['Perseverance','perseverance|perseverantia','fall from grace|endureth to the end|final apostasy|once saved'],
 freewill:['Free will','free[ -]?will|liberum arbitrium|liberi arbitrii|libero arbitrio','human freedom|freedom of (?:the )?will|bondage of the will|liberty of choice'],
 eucharist:['Eucharist','eucharist|transubstanti|sacrament of the altar|real presence|lord.s supper','body and blood|holy communion|bread of life|corpus christi'],
 primacy:['Papal primacy','papal primacy|primacy of (?:peter|rome|the roman|the pope)|primatus|papal supremacy','roman pontiff|chair of peter|see of peter|successor of (?:saint |st. )?peter|keys of the kingdom'],
 councils:['Conciliar authority','conciliar|general council|ecumenical council|oecumenical council|concilium generale','council of (?:constance|basel|trent|florence)|haec sancta|superior to the pope'],
 baptism:['Baptism','baptis|baptiz','washing of regeneration|born of water|sacrament of regeneration'],
 trinity:['Trinity','trinity|trinit|triune|tres personae','consubstantial|homoous|three persons|filioque'],
 sin:['Original sin','original sin|peccatum originale|peccati originalis','ancestral sin|fall of adam|inherited guilt|concupiscen'],
 atonement:['Atonement','atonement|propitiation|expiation','vicarious satisfaction|died for (?:our|the) sins|redemption of mankind|satisfaction for sin']
};
export function fold(s){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('æ','ae').replaceAll('œ','oe').replaceAll('ſ','s').replace(/[-\u00ad]\s*\n/g,'').replace(/\s+/g,' ').trim()}
export const paras=t=>t.replace(/\r\n?/g,'\n').split(/\n\s*\n/).map(p=>p.trim()).filter(Boolean);
export const rules=Object.entries(doctrines).map(([id,[,a,b]])=>[id,new RegExp('\\b(?:'+a+')'),new RegExp('\\b(?:'+b+')')]);
export function scan(p,record){
 const text=fold(p);
 for(const [id,a,b] of rules){const direct=a.exec(text),hit=direct||b.exec(text);if(hit)record(id,direct?1:2,hit[0],hit.index)}
}
